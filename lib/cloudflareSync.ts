import { createBackupData, restoreBackupData, LOCAL_CHANGE_TIMESTAMP_KEY } from './storage';

const CF_CONFIG_KEY = 'soalgenius_cf_sync_config';
const CF_STATE_KEY = 'soalgenius_cf_sync_state';
const CF_DEVICE_ID_KEY = 'soalgenius_cf_device_id';

export interface CloudflareSyncConfig {
    workerUrl: string;
    authToken: string;
    workspaceId: string;
    deviceName: string;
    realtimeEnabled: boolean;
    pollIntervalSec: number;
}

export interface CloudflareSyncState {
    lastRevision: number;
    lastSyncAt: string | null;
    lastUpdatedBy: string | null;
    lastChecksum: string | null;
    examCount?: number;
    bankCount?: number;
}

export interface CloudflareRemoteStatus {
    exists: boolean;
    workspaceId: string;
    revision: number;
    updatedAt: string | null;
    updatedBy: string | null;
    updatedByName: string | null;
    checksum: string | null;
    examCount: number;
    bankCount: number;
    sizeBytes: number;
}

const DEFAULT_CF_CONFIG: CloudflareSyncConfig = {
    workerUrl: '',
    authToken: '',
    workspaceId: 'default',
    deviceName: 'Perangkat Guru',
    realtimeEnabled: true,
    pollIntervalSec: 15,
};

const DEFAULT_CF_STATE: CloudflareSyncState = {
    lastRevision: 0,
    lastSyncAt: null,
    lastUpdatedBy: null,
    lastChecksum: null,
};

export const getCloudflareDeviceId = (): string => {
    let id = localStorage.getItem(CF_DEVICE_ID_KEY);
    if (!id) {
        id = typeof crypto !== 'undefined' && crypto.randomUUID
            ? crypto.randomUUID()
            : `dev-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        localStorage.setItem(CF_DEVICE_ID_KEY, id);
    }
    return id;
};

export const getCloudflareConfig = (): CloudflareSyncConfig => {
    try {
        const raw = localStorage.getItem(CF_CONFIG_KEY);
        if (!raw) return { ...DEFAULT_CF_CONFIG };
        return { ...DEFAULT_CF_CONFIG, ...JSON.parse(raw) };
    } catch {
        return { ...DEFAULT_CF_CONFIG };
    }
};

export const saveCloudflareConfig = (config: Partial<CloudflareSyncConfig>): CloudflareSyncConfig => {
    const current = getCloudflareConfig();
    const next: CloudflareSyncConfig = {
        ...current,
        ...config,
        workerUrl: (config.workerUrl ?? current.workerUrl).trim().replace(/\/+$/, ''),
        authToken: (config.authToken ?? current.authToken).trim(),
        workspaceId: ((config.workspaceId ?? current.workspaceId).trim() || 'default').replace(/[^a-zA-Z0-9_-]/g, '-'),
        deviceName: (config.deviceName ?? current.deviceName).trim() || 'Perangkat Guru',
        pollIntervalSec: Math.max(5, Number(config.pollIntervalSec ?? current.pollIntervalSec) || 15),
    };
    localStorage.setItem(CF_CONFIG_KEY, JSON.stringify(next));
    return next;
};

export const clearCloudflareConfig = () => {
    localStorage.removeItem(CF_CONFIG_KEY);
    localStorage.removeItem(CF_STATE_KEY);
};

export const isCloudflareConnected = (): boolean => {
    const cfg = getCloudflareConfig();
    return Boolean(cfg.workerUrl && cfg.authToken);
};

export const getCloudflareSyncState = (): CloudflareSyncState => {
    try {
        const raw = localStorage.getItem(CF_STATE_KEY);
        if (!raw) return { ...DEFAULT_CF_STATE };
        return { ...DEFAULT_CF_STATE, ...JSON.parse(raw) };
    } catch {
        return { ...DEFAULT_CF_STATE };
    }
};

export const saveCloudflareSyncState = (state: Partial<CloudflareSyncState>): CloudflareSyncState => {
    const next = { ...getCloudflareSyncState(), ...state };
    localStorage.setItem(CF_STATE_KEY, JSON.stringify(next));
    return next;
};

export const hasUnsavedCloudflareChanges = (): boolean => {
    if (!isCloudflareConnected()) return false;
    const lastLocal = localStorage.getItem(LOCAL_CHANGE_TIMESTAMP_KEY);
    const { lastSyncAt } = getCloudflareSyncState();
    if (!lastLocal) return false;
    if (!lastSyncAt) return true;
    return new Date(lastLocal).getTime() > new Date(lastSyncAt).getTime() + 1500;
};

const computeLightweightChecksum = (input: string): string => {
    let hash = 2166136261;
    for (let i = 0; i < input.length; i++) {
        hash ^= input.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }
    return `${(hash >>> 0).toString(16)}-${input.length}`;
};

const cfFetch = async (
    cfg: CloudflareSyncConfig,
    path: string,
    options: RequestInit = {}
): Promise<Response> => {
    if (!cfg.workerUrl) {
        throw new Error('URL Cloudflare Worker belum diatur.');
    }

    const headers = new Headers(options.headers || {});
    if (cfg.authToken) {
        headers.set('Authorization', `Bearer ${cfg.authToken}`);
    }

    const res = await fetch(`${cfg.workerUrl}${path}`, {
        ...options,
        headers,
        cache: 'no-store',
    });

    if (res.status === 401 || res.status === 403) {
        throw new Error('Token sinkronisasi Cloudflare ditolak (401/403). Periksa SYNC_SECRET Anda.');
    }

    return res;
};

export const testCloudflareConnection = async (
    overrideConfig?: CloudflareSyncConfig
): Promise<{ ok: boolean; message: string; remoteStatus?: CloudflareRemoteStatus }> => {
    const cfg = overrideConfig || getCloudflareConfig();

    const healthRes = await cfFetch(cfg, '/sync/health', { method: 'GET' });
    if (!healthRes.ok) {
        const text = await healthRes.text().catch(() => '');
        throw new Error(`Health check Cloudflare gagal (${healthRes.status}): ${text || healthRes.statusText}`);
    }

    const healthData = await healthRes.json().catch(() => ({}));
    if (!healthData.d1 || !healthData.r2) {
        throw new Error('Worker terhubung, namun binding D1 (DB) atau R2 (BUCKET) belum aktif.');
    }

    const statusRes = await cfFetch(
        cfg,
        `/sync/status?workspace=${encodeURIComponent(cfg.workspaceId || 'default')}`,
        { method: 'GET' }
    );
    const remoteStatus = statusRes.ok ? ((await statusRes.json()) as CloudflareRemoteStatus) : undefined;

    return {
        ok: true,
        message: remoteStatus?.exists
            ? `Terhubung ke Cloudflare R2 + D1! Revisi cloud saat ini: v${remoteStatus.revision}.`
            : 'Terhubung ke Cloudflare R2 + D1! Workspace siap menerima sinkronisasi pertama.',
        remoteStatus,
    };
};

export const getCloudflareRemoteStatus = async (): Promise<CloudflareRemoteStatus | null> => {
    if (!isCloudflareConnected()) return null;
    const cfg = getCloudflareConfig();
    try {
        const res = await cfFetch(
            cfg,
            `/sync/status?workspace=${encodeURIComponent(cfg.workspaceId)}`,
            { method: 'GET' }
        );
        if (!res.ok) return null;
        return (await res.json()) as CloudflareRemoteStatus;
    } catch {
        return null;
    }
};

export const pushToCloudflare = async (force = false): Promise<{
    pushed: boolean;
    revision: number;
    syncedAt: string;
}> => {
    const cfg = getCloudflareConfig();
    if (!isCloudflareConnected()) {
        throw new Error('Konfigurasi Cloudflare R2 + D1 belum lengkap.');
    }

    const backupJson = await createBackupData();
    const checksum = computeLightweightChecksum(backupJson);
    const currentState = getCloudflareSyncState();

    if (!force && currentState.lastChecksum === checksum && currentState.lastRevision > 0) {
        const syncedAt = new Date().toISOString();
        saveCloudflareSyncState({ lastSyncAt: syncedAt });
        return { pushed: false, revision: currentState.lastRevision, syncedAt };
    }

    let parsedPayload: any;
    try {
        parsedPayload = JSON.parse(backupJson);
    } catch {
        parsedPayload = backupJson;
    }

    const examCount = Array.isArray(parsedPayload?.data?.exams) ? parsedPayload.data.exams.length : 0;
    const bankCount = Array.isArray(parsedPayload?.data?.bankQuestions) ? parsedPayload.data.bankQuestions.length : 0;
    const deviceId = getCloudflareDeviceId();

    const res = await cfFetch(cfg, '/sync/push', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            workspaceId: cfg.workspaceId,
            deviceId,
            deviceName: cfg.deviceName,
            baseRevision: currentState.lastRevision,
            force: Boolean(force),
            checksum,
            examCount,
            bankCount,
            payload: parsedPayload,
        }),
    });

    if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Gagal push ke Cloudflare R2 + D1 (HTTP ${res.status}).`);
    }

    const result = await res.json();
    const syncedAt = result.updatedAt || new Date().toISOString();
    const revision = Number(result.revision || currentState.lastRevision + 1);

    saveCloudflareSyncState({
        lastRevision: revision,
        lastSyncAt: syncedAt,
        lastUpdatedBy: deviceId,
        lastChecksum: checksum,
        examCount,
        bankCount,
    });

    return { pushed: true, revision, syncedAt };
};

export const pullFromCloudflare = async (): Promise<{
    revision: number;
    syncedAt: string;
    updatedByName?: string | null;
}> => {
    const cfg = getCloudflareConfig();
    if (!isCloudflareConnected()) {
        throw new Error('Konfigurasi Cloudflare R2 + D1 belum lengkap.');
    }

    const res = await cfFetch(
        cfg,
        `/sync/pull?workspace=${encodeURIComponent(cfg.workspaceId)}`,
        { method: 'GET' }
    );

    if (res.status === 404) {
        throw new Error('Belum ada data tersimpan di Cloudflare R2 untuk workspace ini. Lakukan Push pertama kali terlebih dahulu.');
    }
    if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Gagal mengambil data dari Cloudflare R2 + D1 (HTTP ${res.status}).`);
    }

    const data = await res.json();
    if (!data?.payload) {
        throw new Error('Respons Cloudflare R2 tidak mengandung payload backup.');
    }

    const jsonString = typeof data.payload === 'string' ? data.payload : JSON.stringify(data.payload);
    await restoreBackupData(jsonString, { fromCloudSync: true });

    const syncedAt = data.updatedAt || new Date().toISOString();
    const revision = Number(data.revision || 1);
    const checksum = data.checksum || computeLightweightChecksum(jsonString);

    saveCloudflareSyncState({
        lastRevision: revision,
        lastSyncAt: syncedAt,
        lastUpdatedBy: data.updatedBy || null,
        lastChecksum: checksum,
        examCount: data.examCount,
        bankCount: data.bankCount,
    });
    localStorage.setItem(LOCAL_CHANGE_TIMESTAMP_KEY, syncedAt);

    return {
        revision,
        syncedAt,
        updatedByName: data.updatedByName || null,
    };
};

export const checkForCloudflareUpdates = async (): Promise<{
    hasUpdate: boolean;
    remoteStatus: CloudflareRemoteStatus | null;
}> => {
    if (!isCloudflareConnected()) return { hasUpdate: false, remoteStatus: null };
    const remote = await getCloudflareRemoteStatus();
    if (!remote || !remote.exists) return { hasUpdate: false, remoteStatus: remote };

    const state = getCloudflareSyncState();
    const myDeviceId = getCloudflareDeviceId();

    const isNewerRevision = remote.revision > (state.lastRevision || 0);
    const isDifferentDevice = !remote.updatedBy || remote.updatedBy !== myDeviceId;
    const isDifferentChecksum = !state.lastChecksum || (remote.checksum && remote.checksum !== state.lastChecksum);

    return {
        hasUpdate: Boolean(isNewerRevision && (isDifferentDevice || isDifferentChecksum)),
        remoteStatus: remote,
    };
};

export const CLOUDFLARE_D1_SCHEMA = `-- Jalankan di Cloudflare D1 (wrangler d1 execute soalgenius-db --file=schema.sql)
CREATE TABLE IF NOT EXISTS sync_state (
  workspace_id TEXT PRIMARY KEY,
  revision INTEGER NOT NULL DEFAULT 0,
  r2_key TEXT NOT NULL,
  checksum TEXT,
  exam_count INTEGER NOT NULL DEFAULT 0,
  bank_count INTEGER NOT NULL DEFAULT 0,
  size_bytes INTEGER NOT NULL DEFAULT 0,
  updated_by TEXT,
  updated_by_name TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sync_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_id TEXT NOT NULL,
  revision INTEGER NOT NULL,
  device_id TEXT,
  device_name TEXT,
  checksum TEXT,
  size_bytes INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sync_history_workspace ON sync_history(workspace_id, revision DESC);`;

export const CLOUDFLARE_WORKER_SCRIPT = `// Cloudflare Worker untuk Realtime Sync SoalGenius (D1 + R2)
// Bindings wajib di wrangler.toml / Dashboard Workers:
// - D1 Database binding: DB
// - R2 Bucket binding: BUCKET
// - Secret / Environment Variable: SYNC_SECRET

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...corsHeaders,
    },
  });
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    const authHeader = request.headers.get("Authorization") || "";
    const token = authHeader.replace(/^Bearer\\s+/i, "").trim();
    if (!env.SYNC_SECRET || token !== env.SYNC_SECRET) {
      return json({ error: "Unauthorized" }, 401);
    }

    const url = new URL(request.url);
    const workspace = (url.searchParams.get("workspace") || "default").replace(/[^a-zA-Z0-9_-]/g, "-");

    try {
      if (url.pathname === "/sync/health" && request.method === "GET") {
        await env.DB.prepare("SELECT 1").first();
        await env.BUCKET.head("__healthcheck__");
        return json({ ok: true, d1: true, r2: true, version: "1.0" });
      }

      if (url.pathname === "/sync/status" && request.method === "GET") {
        const row = await env.DB.prepare(
          "SELECT workspace_id, revision, r2_key, checksum, exam_count, bank_count, size_bytes, updated_by, updated_by_name, updated_at FROM sync_state WHERE workspace_id = ?"
        ).bind(workspace).first();

        if (!row) {
          return json({ exists: false, workspaceId: workspace, revision: 0 });
        }

        return json({
          exists: true,
          workspaceId: row.workspace_id,
          revision: row.revision,
          updatedAt: row.updated_at,
          updatedBy: row.updated_by,
          updatedByName: row.updated_by_name,
          checksum: row.checksum,
          examCount: row.exam_count,
          bankCount: row.bank_count,
          sizeBytes: row.size_bytes,
        });
      }

      if (url.pathname === "/sync/push" && request.method === "POST") {
        const body = await request.json();
        const ws = (body.workspaceId || workspace || "default").replace(/[^a-zA-Z0-9_-]/g, "-");
        const r2Key = \`workspaces/\${ws}/snapshot.json\`;
        const payloadText = typeof body.payload === "string" ? body.payload : JSON.stringify(body.payload);
        const sizeBytes = new TextEncoder().encode(payloadText).byteLength;
        const now = new Date().toISOString();

        const existing = await env.DB.prepare(
          "SELECT revision, updated_by FROM sync_state WHERE workspace_id = ?"
        ).bind(ws).first();

        if (
          existing &&
          !body.force &&
          body.baseRevision !== undefined &&
          body.baseRevision !== null &&
          Number(existing.revision) > Number(body.baseRevision) &&
          existing.updated_by &&
          existing.updated_by !== body.deviceId
        ) {
          return json(
            {
              error: "Konflik revisi: server sudah memiliki versi lebih baru (v" + existing.revision + "). Tarik pembaruan terlebih dahulu.",
              serverRevision: existing.revision,
            },
            409
          );
        }

        await env.BUCKET.put(r2Key, payloadText, {
          httpMetadata: { contentType: "application/json; charset=utf-8" },
        });

        const nextRevision = (existing?.revision || 0) + 1;

        await env.DB.prepare(
          \`INSERT INTO sync_state (workspace_id, revision, r2_key, checksum, exam_count, bank_count, size_bytes, updated_by, updated_by_name, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(workspace_id) DO UPDATE SET
             revision = excluded.revision,
             r2_key = excluded.r2_key,
             checksum = excluded.checksum,
             exam_count = excluded.exam_count,
             bank_count = excluded.bank_count,
             size_bytes = excluded.size_bytes,
             updated_by = excluded.updated_by,
             updated_by_name = excluded.updated_by_name,
             updated_at = excluded.updated_at\`
        ).bind(
          ws,
          nextRevision,
          r2Key,
          body.checksum || "",
          Number(body.examCount || 0),
          Number(body.bankCount || 0),
          sizeBytes,
          body.deviceId || "",
          body.deviceName || "Perangkat Guru",
          now
        ).run();

        await env.DB.prepare(
          "INSERT INTO sync_history (workspace_id, revision, device_id, device_name, checksum, size_bytes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
        ).bind(ws, nextRevision, body.deviceId || "", body.deviceName || "Perangkat Guru", body.checksum || "", sizeBytes, now).run();

        return json({ ok: true, workspaceId: ws, revision: nextRevision, updatedAt: now, r2Key, sizeBytes });
      }

      if (url.pathname === "/sync/pull" && request.method === "GET") {
        const row = await env.DB.prepare(
          "SELECT workspace_id, revision, r2_key, checksum, exam_count, bank_count, size_bytes, updated_by, updated_by_name, updated_at FROM sync_state WHERE workspace_id = ?"
        ).bind(workspace).first();

        if (!row) {
          return json({ error: "Belum ada data pada workspace ini" }, 404);
        }

        const obj = await env.BUCKET.get(row.r2_key);
        if (!obj) {
          return json({ error: "Objek snapshot di R2 tidak ditemukan" }, 404);
        }

        const payload = await obj.json();
        return json({
          exists: true,
          workspaceId: row.workspace_id,
          revision: row.revision,
          updatedAt: row.updated_at,
          updatedBy: row.updated_by,
          updatedByName: row.updated_by_name,
          checksum: row.checksum,
          examCount: row.exam_count,
          bankCount: row.bank_count,
          payload,
        });
      }

      return json({ error: "Endpoint tidak ditemukan" }, 404);
    } catch (err) {
      return json({ error: err?.message || "Internal Worker Error" }, 500);
    }
  },
};`;
