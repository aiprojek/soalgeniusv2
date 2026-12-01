import { createBackupData, restoreBackupData, LOCAL_CHANGE_TIMESTAMP_KEY } from './storage';

const WEBDAV_CONFIG_KEY = 'soalgenius_webdav_config';
const WEBDAV_LAST_SYNC_KEY = 'soalgenius_webdav_last_sync';
const WEBDAV_LAST_CHECKSUM_KEY = 'soalgenius_webdav_last_checksum';

const computeWebDavChecksum = (input: string): string => {
    let hash = 2166136261;
    for (let i = 0; i < input.length; i++) {
        hash ^= input.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }
    return `${(hash >>> 0).toString(16)}-${input.length}`;
};

export interface WebDavConfig {
    serverUrl: string;
    username: string;
    password: string;
    remoteFileName: string;
    autoSync: boolean;
    useProxy: boolean;
}

const DEFAULT_WEBDAV_CONFIG: WebDavConfig = {
    serverUrl: '',
    username: '',
    password: '',
    remoteFileName: 'soalgenius_backup.json',
    autoSync: true,
    useProxy: false,
};

export const getWebDavConfig = (): WebDavConfig => {
    try {
        const raw = localStorage.getItem(WEBDAV_CONFIG_KEY);
        if (!raw) return { ...DEFAULT_WEBDAV_CONFIG };
        return { ...DEFAULT_WEBDAV_CONFIG, ...JSON.parse(raw) };
    } catch {
        return { ...DEFAULT_WEBDAV_CONFIG };
    }
};

export const saveWebDavConfig = (config: Partial<WebDavConfig>): WebDavConfig => {
    const current = getWebDavConfig();
    const next: WebDavConfig = {
        ...current,
        ...config,
        serverUrl: (config.serverUrl ?? current.serverUrl).trim(),
        username: (config.username ?? current.username).trim(),
        remoteFileName: (config.remoteFileName ?? current.remoteFileName).trim() || 'soalgenius_backup.json',
    };
    localStorage.setItem(WEBDAV_CONFIG_KEY, JSON.stringify(next));
    return next;
};

export const clearWebDavConfig = () => {
    localStorage.removeItem(WEBDAV_CONFIG_KEY);
    localStorage.removeItem(WEBDAV_LAST_SYNC_KEY);
    localStorage.removeItem(WEBDAV_LAST_CHECKSUM_KEY);
};

export const isWebDavConnected = (): boolean => {
    const cfg = getWebDavConfig();
    return Boolean(cfg.serverUrl && cfg.username);
};

export const getLastWebDavSync = (): string | null => {
    return localStorage.getItem(WEBDAV_LAST_SYNC_KEY);
};

export const setLastWebDavSync = (isoDate: string) => {
    localStorage.setItem(WEBDAV_LAST_SYNC_KEY, isoDate);
};

export const hasUnsavedWebDavChanges = (): boolean => {
    if (!isWebDavConnected()) return false;
    const lastLocal = localStorage.getItem(LOCAL_CHANGE_TIMESTAMP_KEY);
    const lastSync = getLastWebDavSync();
    if (!lastLocal) return false;
    if (!lastSync) return true;
    return new Date(lastLocal).getTime() > new Date(lastSync).getTime() + 1000;
};

const encodeBasicAuth = (username: string, password: string): string => {
    const raw = `${username}:${password}`;
    const bytes = new TextEncoder().encode(raw);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return `Basic ${btoa(binary)}`;
};

export const resolveWebDavUrls = (cfg: WebDavConfig) => {
    const base = cfg.serverUrl.replace(/\/+$/, '');
    const cleanFile = (cfg.remoteFileName || 'soalgenius_backup.json').replace(/^\/+/, '');

    // If user pasted a direct .json URL into serverUrl, use it as fileUrl
    if (base.toLowerCase().endsWith('.json')) {
        const lastSlash = base.lastIndexOf('/');
        return {
            folderUrl: lastSlash > 8 ? base.slice(0, lastSlash) : base,
            fileUrl: base,
        };
    }

    const encodedSegments = cleanFile
        .split('/')
        .filter(Boolean)
        .map((seg) => encodeURIComponent(seg))
        .join('/');

    return {
        folderUrl: base,
        fileUrl: `${base}/${encodedSegments}`,
    };
};

interface WebDavHttpResponse {
    ok: boolean;
    status: number;
    statusText: string;
    body: string;
    lastModified?: string | null;
    etag?: string | null;
}

const sendViaServerProxy = async (
    url: string,
    method: string,
    headers: Record<string, string>,
    body?: string
): Promise<WebDavHttpResponse> => {
    const res = await fetch('/api/sync/webdav', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({ url, method, headers, body }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok && !data.proxiedStatus) {
        throw new Error(data.error || `Proxy WebDAV gagal (${res.status})`);
    }

    const status = Number(data.proxiedStatus ?? res.status);
    return {
        ok: status >= 200 && status < 300,
        status,
        statusText: data.statusText || '',
        body: typeof data.body === 'string' ? data.body : '',
        lastModified: data.lastModified || null,
        etag: data.etag || null,
    };
};

const webdavRequest = async (
    cfg: WebDavConfig,
    method: 'GET' | 'PUT' | 'HEAD' | 'PROPFIND' | 'MKCOL' | 'OPTIONS',
    targetUrl: string,
    extraHeaders: Record<string, string> = {},
    body?: string
): Promise<WebDavHttpResponse> => {
    if (!cfg.serverUrl) {
        throw new Error('URL Server WebDAV belum diisi.');
    }

    const headers: Record<string, string> = {
        ...extraHeaders,
    };
    if (cfg.username || cfg.password) {
        headers['Authorization'] = encodeBasicAuth(cfg.username, cfg.password);
    }

    if (cfg.useProxy) {
        return sendViaServerProxy(targetUrl, method, headers, body);
    }

    try {
        const res = await fetch(targetUrl, {
            method,
            headers,
            body,
            cache: 'no-store',
        });
        const text = method === 'HEAD' ? '' : await res.text().catch(() => '');
        return {
            ok: res.ok,
            status: res.status,
            statusText: res.statusText,
            body: text,
            lastModified: res.headers.get('last-modified'),
            etag: res.headers.get('etag'),
        };
    } catch (directError: any) {
        // Automatic fallback to server proxy when direct browser CORS fails
        try {
            return await sendViaServerProxy(targetUrl, method, headers, body);
        } catch {
            throw new Error(
                directError?.message?.includes('Failed to fetch')
                    ? 'Gagal menghubungi server WebDAV (kemungkinan diblokir CORS atau URL tidak terjangkau). Aktifkan opsi Proxy Server atau izinkan CORS di server WebDAV Anda.'
                    : directError?.message || 'Gagal menghubungi server WebDAV.'
            );
        }
    }
};

const parsePropfindLastModified = (xmlText: string): string | null => {
    if (!xmlText) return null;
    const match = xmlText.match(/<(?:[a-zA-Z0-9_-]+:)?getlastmodified[^>]*>([^<]+)<\/(?:[a-zA-Z0-9_-]+:)?getlastmodified>/i);
    if (!match?.[1]) return null;
    const parsed = new Date(match[1].trim());
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
};

export const testWebDavConnection = async (
    overrideConfig?: WebDavConfig
): Promise<{ ok: boolean; message: string; remoteExists?: boolean; lastModified?: string | null }> => {
    const cfg = overrideConfig || getWebDavConfig();
    const { folderUrl, fileUrl } = resolveWebDavUrls(cfg);

    // 1. Probe target file with HEAD
    let res = await webdavRequest(cfg, 'HEAD', fileUrl);
    if (res.ok) {
        const lastMod = res.lastModified ? new Date(res.lastModified).toISOString() : null;
        return {
            ok: true,
            message: 'Koneksi WebDAV berhasil! Berkas backup ditemukan di server.',
            remoteExists: true,
            lastModified: lastMod,
        };
    }

    if (res.status === 401 || res.status === 403) {
        throw new Error('Autentikasi WebDAV ditolak (401/403). Periksa Username atau App Password Anda.');
    }

    // 2. If file not created yet (404), probe folder with PROPFIND or OPTIONS
    if (res.status === 404 || res.status === 405) {
        const folderRes = await webdavRequest(cfg, 'PROPFIND', folderUrl, {
            Depth: '0',
        });
        if (folderRes.ok || folderRes.status === 207) {
            return {
                ok: true,
                message: 'Koneksi WebDAV berhasil! Folder siap menerima unggahan backup pertama.',
                remoteExists: false,
            };
        }
        if (folderRes.status === 401 || folderRes.status === 403) {
            throw new Error('Autentikasi WebDAV ditolak (401/403). Periksa kredensial Anda.');
        }
        if (folderRes.status === 405) {
            const optRes = await webdavRequest(cfg, 'OPTIONS', folderUrl);
            if (optRes.ok) {
                return {
                    ok: true,
                    message: 'Koneksi server WebDAV berhasil!',
                    remoteExists: false,
                };
            }
        }
    }

    throw new Error(`Server WebDAV merespons status ${res.status} (${res.statusText || 'Error'}). Pastikan URL folder WebDAV benar.`);
};

export const uploadToWebDav = async (force: boolean = true): Promise<{ syncedAt: string; uploaded?: boolean }> => {
    const cfg = getWebDavConfig();
    if (!isWebDavConnected()) {
        throw new Error('Konfigurasi WebDAV belum lengkap.');
    }

    const { folderUrl, fileUrl } = resolveWebDavUrls(cfg);
    const payload = await createBackupData();
    const checksum = computeWebDavChecksum(payload);
    const lastChecksum = localStorage.getItem(WEBDAV_LAST_CHECKSUM_KEY);

    if (!force && lastChecksum && lastChecksum === checksum) {
        const syncedAt = getLastWebDavSync() || new Date().toISOString();
        return { syncedAt, uploaded: false };
    }

    let res = await webdavRequest(
        cfg,
        'PUT',
        fileUrl,
        { 'Content-Type': 'application/json; charset=utf-8' },
        payload
    );

    // If parent folder doesn't exist yet, try MKCOL then retry PUT
    if (res.status === 409 || res.status === 404) {
        await webdavRequest(cfg, 'MKCOL', folderUrl).catch(() => {});
        res = await webdavRequest(
            cfg,
            'PUT',
            fileUrl,
            { 'Content-Type': 'application/json; charset=utf-8' },
            payload
        );
    }

    if (!res.ok && res.status !== 201 && res.status !== 204) {
        throw new Error(`Gagal upload ke WebDAV (HTTP ${res.status}).`);
    }

    const syncedAt = res.lastModified && !Number.isNaN(new Date(res.lastModified).getTime())
        ? new Date(res.lastModified).toISOString()
        : new Date().toISOString();

    setLastWebDavSync(syncedAt);
    localStorage.setItem(WEBDAV_LAST_CHECKSUM_KEY, checksum);
    return { syncedAt, uploaded: true };
};

export const downloadFromWebDav = async (): Promise<{ syncedAt: string }> => {
    const cfg = getWebDavConfig();
    if (!isWebDavConnected()) {
        throw new Error('Konfigurasi WebDAV belum lengkap.');
    }

    const { fileUrl } = resolveWebDavUrls(cfg);
    const res = await webdavRequest(cfg, 'GET', fileUrl);

    if (res.status === 404) {
        throw new Error('Berkas backup belum ditemukan di server WebDAV. Unggah data terlebih dahulu.');
    }
    if (!res.ok) {
        throw new Error(`Gagal mengunduh dari WebDAV (HTTP ${res.status}).`);
    }

    await restoreBackupData(res.body, { fromCloudSync: true });

    const syncedAt = res.lastModified && !Number.isNaN(new Date(res.lastModified).getTime())
        ? new Date(res.lastModified).toISOString()
        : new Date().toISOString();

    setLastWebDavSync(syncedAt);
    localStorage.setItem(WEBDAV_LAST_CHECKSUM_KEY, computeWebDavChecksum(await createBackupData()));
    localStorage.setItem(LOCAL_CHANGE_TIMESTAMP_KEY, syncedAt);
    return { syncedAt };
};

export const checkForWebDavUpdates = async (): Promise<{ hasUpdate: boolean; remoteModified?: string }> => {
    if (!isWebDavConnected()) return { hasUpdate: false };
    const cfg = getWebDavConfig();
    const { fileUrl } = resolveWebDavUrls(cfg);

    try {
        let remoteIso: string | null = null;
        const headRes = await webdavRequest(cfg, 'HEAD', fileUrl);
        if (headRes.ok && headRes.lastModified) {
            const d = new Date(headRes.lastModified);
            if (!Number.isNaN(d.getTime())) remoteIso = d.toISOString();
        } else if (headRes.status === 405 || !headRes.lastModified) {
            const propRes = await webdavRequest(cfg, 'PROPFIND', fileUrl, { Depth: '0' });
            if (propRes.ok || propRes.status === 207) {
                remoteIso = parsePropfindLastModified(propRes.body);
            }
        }

        if (!remoteIso) return { hasUpdate: false };

        const lastLocalStr = localStorage.getItem(LOCAL_CHANGE_TIMESTAMP_KEY);
        if (!lastLocalStr) {
            return { hasUpdate: true, remoteModified: remoteIso };
        }

        const remoteTime = new Date(remoteIso).getTime();
        const localTime = new Date(lastLocalStr).getTime();
        return {
            hasUpdate: remoteTime > localTime + 2000,
            remoteModified: remoteIso,
        };
    } catch {
        return { hasUpdate: false };
    }
};
