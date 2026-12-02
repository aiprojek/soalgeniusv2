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
  const raw = String(env.ALLOWED_ORIGINS || '').trim();
  if (!raw) return new Set();
  return new Set(
    raw
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean)
  );
}

function resolveCorsOrigin(request, env, requireWorkerSecret) {
  const origin = request.headers.get('Origin');
  if (!origin) {
    return { allowed: true, headerOrigin: null };
  }
  if (requireWorkerSecret) {
    // Mode A expects server-to-server calls from Pages Function; allowlisted origins optional
    const allowedSet = parseAllowedOrigins(env);
    const allowed = NATIVE_ALLOWED_ORIGINS.has(origin) || allowedSet.has(origin);
    return { allowed, headerOrigin: allowed ? origin : null };
  }
  const allowedSet = parseAllowedOrigins(env);
  const allowed = NATIVE_ALLOWED_ORIGINS.has(origin) || allowedSet.has(origin);
  return { allowed, headerOrigin: allowed ? origin : null };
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
    headers['Access-Control-Allow-Headers'] = 'Content-Type, X-Worker-Secret, X-Requested-With';
  }
  return headers;
}

function jsonOut(body, status, originHeader) {
  return new Response(JSON.stringify(body), {
    status,
    headers: buildHeaders(originHeader),
  });
}

function sanitizeText(val, maxLen) {
  return String(val == null ? '' : val).trim().slice(0, maxLen);
}

export default {
  async fetch(request, env) {
    const requireWorkerSecret = String(env.REQUIRE_WORKER_SECRET || 'true').toLowerCase() !== 'false';
    const cors = resolveCorsOrigin(request, env, requireWorkerSecret);

    if (request.method === 'OPTIONS') {
      if (!cors.allowed) {
        return jsonOut({ status: 'error', message: 'origin_not_allowed' }, 403, null);
      }
      return new Response(null, { status: 204, headers: buildHeaders(cors.headerOrigin) });
    }

    if (requireWorkerSecret) {
      const expectedWorkerSecret = String(env.WORKER_SHARED_SECRET || '').trim();
      const callerSecret = String(request.headers.get('X-Worker-Secret') || '').trim();
      if (!expectedWorkerSecret || callerSecret !== expectedWorkerSecret) {
        return jsonOut({ status: 'error', message: 'unauthorized_worker_caller' }, 403, cors.headerOrigin);
      }
    } else if (!cors.allowed) {
      return jsonOut({ status: 'error', message: 'origin_not_allowed' }, 403, null);
    }

    const gasUrl = String(env.GAS_WEBHOOK_URL || '').trim();
    const gasSecret = String(env.GAS_SHARED_SECRET || '').trim();

    if (request.method === 'GET') {
      return jsonOut(
        {
          ok: Boolean(gasUrl),
          workerConfigured: Boolean(gasUrl),
          workerRequireSecret: requireWorkerSecret,
          workerHasSecret: Boolean(String(env.WORKER_SHARED_SECRET || '').trim()),
          workerHasGasSecret: Boolean(gasSecret),
        },
        200,
        cors.headerOrigin
      );
    }

    if (request.method !== 'POST') {
      return jsonOut({ status: 'error', message: 'method_not_allowed' }, 405, cors.headerOrigin);
    }

    if (!gasUrl) {
      return jsonOut({ status: 'error', message: 'gas_webhook_not_configured' }, 503, cors.headerOrigin);
    }

    const rawBody = await request.text();
    if (new TextEncoder().encode(rawBody).length > MAX_PAYLOAD_BYTES) {
      return jsonOut({ status: 'error', message: 'payload_too_large' }, 413, cors.headerOrigin);
    }

    let data;
    try {
      data = rawBody ? JSON.parse(rawBody) : null;
    } catch {
      return jsonOut({ status: 'error', message: 'invalid_json' }, 400, cors.headerOrigin);
    }

    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return jsonOut({ status: 'error', message: 'invalid_payload' }, 400, cors.headerOrigin);
    }

    const action = String(data.action || '').toLowerCase().trim();
    if (action !== 'ping' && action !== 'feedback') {
      return jsonOut({ status: 'error', message: 'invalid_action' }, 400, cors.headerOrigin);
    }

    const forwardBody = {
      action,
      secret: gasSecret,
      device_id: sanitizeText(data.device_id, 100),
      device_type: sanitizeText(data.device_type, 160),
      app_version: sanitizeText(data.app_version, 32),
      local_date: sanitizeText(data.local_date, 20),
      institution_name: sanitizeText(data.institution_name, 180),
      institution_address: sanitizeText(data.institution_address, 240),
      institution_contact: sanitizeText(data.institution_contact, 200),
      category: sanitizeText(data.category, 32),
      message: sanitizeText(data.message, 2000),
      contact: sanitizeText(data.contact, 200),
    };

    try {
      const gasResponse = await fetch(gasUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(forwardBody),
        redirect: 'follow',
      });

      const responseText = await gasResponse.text();
      let parsed;
      try {
        parsed = JSON.parse(responseText);
      } catch {
        const isHtml = /<!doctype|<html/i.test(responseText);
        return jsonOut(
          {
            status: 'error',
            message: isHtml ? 'gas_auth_required_or_html_response' : 'invalid_gas_json_response',
          },
          502,
          cors.headerOrigin
        );
      }

      if (parsed?.status === 'error' && parsed?.message === 'unauthorized') {
        return jsonOut(parsed, 502, cors.headerOrigin);
      }

      return jsonOut(parsed, gasResponse.ok ? 200 : 502, cors.headerOrigin);
    } catch (err) {
      return jsonOut(
        { status: 'error', message: 'gas_request_failed', detail: err?.message },
        502,
        cors.headerOrigin
      );
    }
  },
};
