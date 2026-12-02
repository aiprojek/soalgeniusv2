const MAX_PAYLOAD_BYTES = 16 * 1024;

const NATIVE_ALLOWED_ORIGINS = new Set([
  'https://localhost',
  'http://localhost',
  'capacitor://localhost',
  'tauri://localhost',
  'http://tauri.localhost',
  'https://tauri.localhost',
  'app://-',
  'file://',
  'null',
]);

function parseAllowedOrigins(env) {
  const raw = String(env.TELEMETRY_ALLOWED_ORIGIN || '').trim();
  if (!raw) return new Set();
  return new Set(
    raw
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean)
  );
}

function resolveOriginPolicy(request, env) {
  const requestOrigin = request.headers.get('Origin');
  if (!requestOrigin) {
    return { allowed: true, headerOrigin: null };
  }

  let sameOrigin = false;
  try {
    const reqUrl = new URL(request.url);
    sameOrigin = requestOrigin === reqUrl.origin;
  } catch {
    sameOrigin = false;
  }

  const customAllowed = parseAllowedOrigins(env);
  const allowed =
    sameOrigin ||
    NATIVE_ALLOWED_ORIGINS.has(requestOrigin) ||
    customAllowed.has(requestOrigin);

  return {
    allowed,
    headerOrigin: allowed ? requestOrigin : null,
  };
}

function buildHeaders(originHeader) {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  };
  if (originHeader) {
    headers['Access-Control-Allow-Origin'] = originHeader;
    headers['Vary'] = 'Origin';
    headers['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS';
    headers['Access-Control-Allow-Headers'] = 'Content-Type, X-Requested-With';
  }
  return headers;
}

function jsonResponse(body, status, originHeader) {
  return new Response(JSON.stringify(body), {
    status,
    headers: buildHeaders(originHeader),
  });
}

function sanitizeText(val, maxLen) {
  return String(val == null ? '' : val).trim().slice(0, maxLen);
}

export async function onRequestOptions({ request, env }) {
  const policy = resolveOriginPolicy(request, env);
  if (!policy.allowed) {
    return jsonResponse({ status: 'error', message: 'origin_not_allowed' }, 403, null);
  }
  return new Response(null, {
    status: 204,
    headers: buildHeaders(policy.headerOrigin),
  });
}

export async function onRequestGet({ request, env }) {
  const policy = resolveOriginPolicy(request, env);
  if (!policy.allowed) {
    return jsonResponse({ status: 'error', message: 'origin_not_allowed' }, 403, null);
  }

  const url = new URL(request.url);
  const isDeep = url.searchParams.get('deep') === '1';
  const workerUrl = String(env.TELEMETRY_WORKER_URL || '').trim();
  const workerSecret = String(env.TELEMETRY_WORKER_SECRET || '').trim();
  const gasUrl = String(env.GAS_WEBHOOK_URL || '').trim();

  const via = workerUrl ? 'worker' : gasUrl ? 'gas' : 'none';
  const baseInfo = {
    ok: via !== 'none',
    configured: via !== 'none',
    via,
    hasPagesWorkerSecret: Boolean(workerSecret),
  };

  if (!isDeep || !workerUrl) {
    return jsonResponse(baseInfo, 200, policy.headerOrigin);
  }

  try {
    const res = await fetch(workerUrl, {
      method: 'GET',
      headers: workerSecret ? { 'X-Worker-Secret': workerSecret } : {},
    });
    const workerJson = await res.json().catch(() => ({}));
    return jsonResponse(
      {
        ...baseInfo,
        ok: Boolean(baseInfo.ok && res.ok && workerJson?.workerConfigured !== false),
        workerStatus: res.status,
        workerConfigured: Boolean(workerJson?.workerConfigured),
        workerRequireSecret: Boolean(workerJson?.workerRequireSecret),
        workerHasSecret: Boolean(workerJson?.workerHasSecret),
        workerHasGasSecret: Boolean(workerJson?.workerHasGasSecret),
      },
      200,
      policy.headerOrigin
    );
  } catch (err) {
    return jsonResponse(
      {
        ...baseInfo,
        ok: false,
        workerStatus: 502,
        workerError: err?.message || 'worker_unreachable',
      },
      200,
      policy.headerOrigin
    );
  }
}

export async function onRequestPost({ request, env }) {
  const policy = resolveOriginPolicy(request, env);
  if (!policy.allowed) {
    return jsonResponse({ status: 'error', message: 'origin_not_allowed' }, 403, null);
  }

  const contentLength = Number(request.headers.get('content-length') || '0');
  if (contentLength > MAX_PAYLOAD_BYTES) {
    return jsonResponse({ status: 'error', message: 'payload_too_large' }, 413, policy.headerOrigin);
  }

  const rawBody = await request.text();
  if (new TextEncoder().encode(rawBody).length > MAX_PAYLOAD_BYTES) {
    return jsonResponse({ status: 'error', message: 'payload_too_large' }, 413, policy.headerOrigin);
  }

  let data;
  try {
    data = rawBody ? JSON.parse(rawBody) : null;
  } catch {
    return jsonResponse({ status: 'error', message: 'invalid_json' }, 400, policy.headerOrigin);
  }

  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return jsonResponse({ status: 'error', message: 'invalid_payload' }, 400, policy.headerOrigin);
  }

  const action = String(data.action || '').toLowerCase().trim();
  if (action !== 'ping' && action !== 'feedback') {
    return jsonResponse({ status: 'error', message: 'invalid_action' }, 400, policy.headerOrigin);
  }

  const sanitized = {
    action,
    device_id: sanitizeText(data.device_id, 100),
    device_type: sanitizeText(data.device_type, 160),
    app_version: sanitizeText(data.app_version, 32),
    local_date: sanitizeText(data.local_date, 20),
    institution_name: sanitizeText(data.institution_name, 180),
    institution_address: sanitizeText(data.institution_address, 240),
    institution_contact: sanitizeText(data.institution_contact, 200),
  };

  if (action === 'feedback') {
    const categoryRaw = sanitizeText(data.category, 32);
    const allowedCategories = ['Bugs', 'Saran', 'Pesan'];
    sanitized.category = allowedCategories.includes(categoryRaw) ? categoryRaw : 'Pesan';
    sanitized.message = sanitizeText(data.message, 1800);
    sanitized.contact = sanitizeText(data.contact, 200);
    if (!sanitized.message) {
      return jsonResponse({ status: 'error', message: 'empty_message' }, 400, policy.headerOrigin);
    }
  }

  const workerUrl = String(env.TELEMETRY_WORKER_URL || '').trim();
  const workerSecret = String(env.TELEMETRY_WORKER_SECRET || '').trim();
  const gasUrl = String(env.GAS_WEBHOOK_URL || '').trim();
  const gasSecret = String(env.GAS_SHARED_SECRET || '').trim();

  if (!workerUrl && !gasUrl) {
    return jsonResponse(
      { status: 'error', message: 'telemetry_not_configured' },
      503,
      policy.headerOrigin
    );
  }

  try {
    let upstreamRes;
    if (workerUrl) {
      const headers = { 'Content-Type': 'application/json' };
      if (workerSecret) {
        headers['X-Worker-Secret'] = workerSecret;
      }
      upstreamRes = await fetch(workerUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify(sanitized),
      });
    } else {
      upstreamRes = await fetch(gasUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...sanitized,
          secret: gasSecret,
        }),
        redirect: 'follow',
      });
    }

    const text = await upstreamRes.text();
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      const isHtml = /<!doctype|<html/i.test(text);
      return jsonResponse(
        {
          status: 'error',
          message: isHtml ? 'gas_auth_required_or_html_response' : 'invalid_upstream_json',
        },
        502,
        policy.headerOrigin
      );
    }

    const outStatus = upstreamRes.ok ? 200 : upstreamRes.status;
    return jsonResponse(parsed, outStatus, policy.headerOrigin);
  } catch (err) {
    return jsonResponse(
      { status: 'error', message: 'upstream_unreachable', detail: err?.message },
      502,
      policy.headerOrigin
    );
  }
}
