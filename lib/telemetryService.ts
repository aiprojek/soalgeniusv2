import type { Settings } from '../types';
import { BUILD_VERSION, isDevOrPreviewHost } from './pwaUpdater';
import { getSettings } from './storage';

const DEVICE_ID_STORAGE_KEY = 'soalgenius_device_id';
const LAST_PING_AT_KEY = 'soalgenius_telemetry_last_ping_at';
const LAST_INSTITUTION_SIG_KEY = 'soalgenius_telemetry_last_inst_sig';
const ENDPOINT_OVERRIDE_KEY = 'soalgenius_cf_endpoint';
const RESUME_PING_COOLDOWN_MS = 5 * 60 * 1000;

let hasPingedCurrentLoad = false;
let lastPingTimestampMs = 0;
let inFlightPingPromise: Promise<TelemetryResult> | null = null;

export type FeedbackCategory = 'Bugs' | 'Saran' | 'Pesan';

export interface InstitutionMetadata {
    institution_name: string;
    institution_address: string;
    institution_contact: string;
}

export interface FeedbackInput {
    category: FeedbackCategory;
    subject?: string;
    message: string;
    contact?: string;
}

export interface TelemetryResult {
    ok: boolean;
    skipped?: boolean;
    errorCode?: string;
    message?: string;
}

const DEFAULT_DEMO_HEADER_PHRASES = [
    'pemerintah kota contoh',
    'dinas pendidikan dan kebudayaan',
    'sekolah menengah pertama harapan bangsa',
    'pemerintah provinsi / kabupaten',
    'pemerintah kabupaten / kota',
    'kantor kementerian agama kabupaten/kota',
    'madrasah tsanawiyah / aliyah negeri',
    'sekolah menengah pertama / atas',
    'international bilingual assessment',
    'cambridge curriculum examination',
    'paper 1: theory & objective questions',
    'session examination',
];

const EXAM_TITLE_NOISE_REGEX =
    /^(?:asesmen|penilaian|ujian|ulangan|tryout|try\s*out|latihan|evaluasi|sumatif|kurikulum|tahun\s+(?:ajaran|pelajaran)|semester)\b/i;

const SCHOOL_ENTITY_REGEX =
    /\b(?:sd|sdn|sdit|sdis|sds|sdk|mi|min|mis|mit|smp|smpn|smpit|smps|smpk|mts|mtsn|mtss|sma|sman|smait|smas|smak|smk|smkn|smks|smkit|ma|man|mas|mak|slb|slbn|paud|tk|tkit|tkn|ra|kb|sps|tpa|tpq|mdt|mdta|pkbm|skb|sekolah|madrasah|pondok|pesantren|ponpes|pp\.|dayah|universitas|institut|politeknik|akademi|stai|stain|iain|uin|kampus|bilingual\s+school)\b/i;

const ORG_ENTITY_REGEX =
    /\b(?:yayasan|perkumpulan|perguruan|lembaga|majelis|pimpinan\s+(?:cabang|wilayah|daerah)|korwil|dikdasmen|lp\s+ma'?arif|muhammadiyah|persis|al-?irsyad|hidayatullah)\b/i;

const GOV_ENTITY_REGEX =
    /\b(?:dinas\s+pendidikan|kementerian|kemenag|pemerintah|pemda|pemprov|pemkab|pemkot)\b/i;

const ADDRESS_LINE_REGEX =
    /(?:^|\b)(?:jl\.?|jln\.?|jalan|kp\.?|kampung|ds\.?|desa|kel\.?|kelurahan|kec\.?|kecamatan|kab\.?|kabupaten|kota|prov\.?|provinsi|komp\.?|komplek|perum\.?|perumahan|blok|kav\.?|km\.?\s*\d|rt\.?\s*\d|rw\.?\s*\d|kode\s*pos)\b/i;

const CONTACT_TOKEN_REGEX =
    /(?:(?:telp|tlp|tel|telepon|hp|wa|whatsapp|fax|faksimile|kontak|hub)\.?\s*[:\-]?\s*[+\d(][\d\s().+\-\/]{4,}|(?:email|e-mail|surel|surat\s*elektronik)\s*[:\-]?\s*[^\s,;]+@[^\s,;]+|(?:web|website|laman|situs)\s*[:\-]?\s*(?:https?:\/\/|www\.)?[^\s,;]+|[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}|(?:https?:\/\/|www\.)[^\s,;]+|\b[a-z0-9.-]+\.(?:sch\.id|ac\.id|or\.id|go\.id|ponpes\.id|web\.id)\b|(?:\+62|08)\d[\d\-\s]{6,}|\(0\d{2,4}\)\s*\d[\d\-\s]{4,})/gi;

const generateFallbackUuid = (): string => {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = Math.floor(Math.random() * 16);
        const v = c === 'x' ? r : (r & 0x3) | 0x8;
        return v.toString(16);
    });
};

export const getDeviceId = (): string => {
    if (typeof window === 'undefined') return 'server';
    try {
        const existing = localStorage.getItem(DEVICE_ID_STORAGE_KEY)?.trim();
        if (existing) return existing;

        const created =
            typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
                ? crypto.randomUUID()
                : generateFallbackUuid();
        localStorage.setItem(DEVICE_ID_STORAGE_KEY, created);
        return created;
    } catch {
        return generateFallbackUuid();
    }
};

const getCapacitorGlobal = (): any => {
    if (typeof window === 'undefined') return null;
    return (window as any).Capacitor || null;
};

export const isNativeRuntime = (): boolean => {
    if (typeof window === 'undefined') return false;

    const cap = getCapacitorGlobal();
    if (cap) {
        if (typeof cap.isNativePlatform === 'function' && cap.isNativePlatform()) {
            return true;
        }
        const platform = typeof cap.getPlatform === 'function' ? String(cap.getPlatform()) : '';
        if (platform === 'android' || platform === 'ios') {
            return true;
        }
    }

    const win = window as any;
    if (Boolean(win.process?.versions?.electron) || /Electron/i.test(navigator.userAgent)) {
        return true;
    }
    if (Boolean(win.__TAURI__ || win.__TAURI_INTERNALS__)) {
        return true;
    }

    const protocol = window.location.protocol;
    const origin = window.location.origin;
    if (
        protocol === 'capacitor:' ||
        protocol === 'tauri:' ||
        protocol === 'file:' ||
        origin === 'app://-' ||
        origin === 'http://tauri.localhost' ||
        origin === 'https://tauri.localhost'
    ) {
        return true;
    }

    return false;
};

const isPwaStandalone = (): boolean => {
    if (typeof window === 'undefined') return false;
    try {
        if (window.matchMedia?.('(display-mode: standalone)').matches) return true;
        if (window.matchMedia?.('(display-mode: window-controls-overlay)').matches) return true;
        if ((navigator as any).standalone === true) return true;
        if (document.referrer?.startsWith('android-app://')) return true;
    } catch {
        // Ignore matchMedia error
    }
    return false;
};

const detectOsOrHardwareLabel = (): string => {
    if (typeof navigator === 'undefined') return 'Unknown Device';
    const ua = navigator.userAgent || '';
    const platformHint = (navigator as any).userAgentData?.platform || navigator.platform || '';

    const androidMatch = ua.match(/Android\s*([\d.]+)/i);
    if (androidMatch) {
        const modelMatch = ua.match(/;\s*([^;)]+?)\s*(?:Build\/|\))/i);
        const model = modelMatch?.[1]?.trim();
        const osLabel = `Android ${androidMatch[1]}`;
        return model && !/^wv$/i.test(model) && !/^Linux/i.test(model) ? `${model} (${osLabel})` : osLabel;
    }

    if (/iPad/i.test(ua) || (platformHint === 'MacIntel' && navigator.maxTouchPoints > 1)) {
        const iosMatch = ua.match(/OS\s*([\d_]+)/i);
        return iosMatch ? `iPad (iPadOS ${iosMatch[1].replace(/_/g, '.')})` : 'iPad';
    }

    if (/iPhone/i.test(ua)) {
        const iosMatch = ua.match(/OS\s*([\d_]+)/i);
        return iosMatch ? `iPhone (iOS ${iosMatch[1].replace(/_/g, '.')})` : 'iPhone';
    }

    if (/CrOS/i.test(ua)) return 'ChromeOS';
    if (/Windows/i.test(ua) || /Win/i.test(platformHint)) return 'Windows';
    if (/Macintosh|Mac OS X/i.test(ua) || /Mac/i.test(platformHint)) return 'macOS';
    if (/Linux/i.test(ua) || /Linux/i.test(platformHint)) return 'Linux';

    return 'Unknown Device';
};

export const detectDeviceType = (): string => {
    if (typeof window === 'undefined') return 'Server';
    const baseLabel = detectOsOrHardwareLabel();
    const cap = getCapacitorGlobal();
    const capPlatform = typeof cap?.getPlatform === 'function' ? String(cap.getPlatform()) : '';
    const win = window as any;

    if (
        capPlatform === 'android' ||
        (Boolean(cap?.isNativePlatform?.()) && /Android/i.test(navigator.userAgent))
    ) {
        return `${baseLabel} · Android App (APK)`;
    }
    if (
        capPlatform === 'ios' ||
        (Boolean(cap?.isNativePlatform?.()) && /iPhone|iPad|iPod/i.test(navigator.userAgent))
    ) {
        return `${baseLabel} · iOS App`;
    }
    if (Boolean(win.process?.versions?.electron) || /Electron/i.test(navigator.userAgent)) {
        return `${baseLabel} · Desktop (Electron)`;
    }
    if (
        Boolean(win.__TAURI__ || win.__TAURI_INTERNALS__) ||
        window.location.protocol === 'tauri:' ||
        window.location.origin.includes('tauri.localhost')
    ) {
        return `${baseLabel} · Desktop (Tauri)`;
    }
    if (isPwaStandalone()) {
        return `${baseLabel} · PWA`;
    }
    return `${baseLabel} · Browser`;
};

export const getAppVersionTag = (): string => {
    const raw = (BUILD_VERSION || '').trim();
    // Convert DDMMYYYY.NN -> YYYYMMDD
    const match = raw.match(/^(\d{2})(\d{2})(\d{4})(?:\.\d+)?$/);
    if (match) {
        const [, dd, mm, yyyy] = match;
        return `${yyyy}${mm}${dd}`;
    }
    const now = new Date();
    const yyyy = String(now.getFullYear());
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    return `${yyyy}${mm}${dd}`;
};

export const getLocalDateYmd = (date: Date = new Date()): string => {
    const yyyy = date.getFullYear();
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
};

const normalizeHeaderLineText = (line: string): string => {
    return line
        .replace(/<[^>]*>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
};

const isDefaultOrPlaceholderHeader = (text: string): boolean => {
    const lower = text.toLowerCase().trim();
    if (!lower) return true;
    if (DEFAULT_DEMO_HEADER_PHRASES.includes(lower)) return true;
    if (lower.includes('kota contoh') || lower.includes('harapan bangsa')) return true;
    return false;
};

const stripContactsFromAddressLine = (line: string): string => {
    return line
        .replace(CONTACT_TOKEN_REGEX, '')
        .replace(/(?:Telp|Tlp|Tel|Telepon|Hp|WA|WhatsApp|Fax|Faksimile|Email|E-mail|Web|Website|Laman|Situs)\.?\s*[:\-]?\s*$/gi, '')
        .replace(/[|,;:\-–\s]+$/g, '')
        .replace(/\s{2,}/g, ' ')
        .trim();
};

/**
 * Mengekstrak identitas lembaga dari baris Kop Surat (`examHeaderLines`):
 * - `institution_name`: 1 nama lembaga saja, memprioritaskan satuan pendidikan (SD/MI/SMP/MTs/SMA/SMK/MA/Madrasah/Pesantren/Universitas) dibanding Yayasan/Dinas.
 * - `institution_address`: alamat kop jika tersedia.
 * - `institution_contact`: nomor telepon/HP/WA/fax, email, atau website kop jika tersedia.
 */
export const extractInstitutionFromHeaders = (headerLines?: Settings['examHeaderLines']): InstitutionMetadata => {
    if (!Array.isArray(headerLines) || headerLines.length === 0) {
        return { institution_name: '', institution_address: '', institution_contact: '' };
    }

    const cleanedLines = headerLines
        .map((item) => normalizeHeaderLineText(item?.text || ''))
        .filter((text) => text.length > 0 && !isDefaultOrPlaceholderHeader(text));

    if (cleanedLines.length === 0) {
        return { institution_name: '', institution_address: '', institution_contact: '' };
    }

    const contactParts: string[] = [];
    const seenContacts = new Set<string>();
    const addressParts: string[] = [];

    const nonContactNameCandidates: string[] = [];

    for (const line of cleanedLines) {
        const matches = line.match(CONTACT_TOKEN_REGEX);
        if (matches) {
            for (const rawMatch of matches) {
                const cleanedContact = rawMatch.replace(/^[,;\s]+|[,;\s]+$/g, '').trim();
                const dedupeKey = cleanedContact.toLowerCase();
                if (cleanedContact && !seenContacts.has(dedupeKey)) {
                    seenContacts.add(dedupeKey);
                    contactParts.push(cleanedContact);
                }
            }
        }

        if (ADDRESS_LINE_REGEX.test(line)) {
            const addrOnly = stripContactsFromAddressLine(line);
            if (addrOnly.length >= 6) {
                addressParts.push(addrOnly);
            }
            continue;
        }

        const withoutContacts = stripContactsFromAddressLine(line);
        if (withoutContacts.length < 3) {
            continue;
        }

        // Skip obvious pure exam/curriculum subtitles from name candidate pool
        if (EXAM_TITLE_NOISE_REGEX.test(withoutContacts) && !SCHOOL_ENTITY_REGEX.test(withoutContacts)) {
            continue;
        }

        nonContactNameCandidates.push(withoutContacts);
    }

    // Also filter out pure exam-title phrases even if they mention "Sekolah"/"Madrasah" (e.g., "UJIAN SEKOLAH", "ASESMEN MADRASAH")
    const namePool = nonContactNameCandidates.filter(
        (line) => !/^(?:ujian\s+sekolah|ujian\s+madrasah|asesmen\s+madrasah|asesmen\s+nasional|asesmen\s+sumatif)/i.test(line)
    );

    let chosenName = '';

    // Priority 1: Educational Institution (SD, MI, SMP, MTs, SMA, SMK, MA, Pesantren, Universitas, dll.)
    const schoolMatches = namePool.filter((line) => SCHOOL_ENTITY_REGEX.test(line));
    if (schoolMatches.length > 0) {
        chosenName = schoolMatches.find((line) => !ORG_ENTITY_REGEX.test(line)) || schoolMatches[0];
    }

    // Priority 2: Yayasan / Lembaga Pendidikan / Korwil
    if (!chosenName) {
        const orgMatches = namePool.filter((line) => ORG_ENTITY_REGEX.test(line));
        if (orgMatches.length > 0) {
            chosenName = orgMatches[0];
        }
    }

    // Priority 3: Dinas / Kementerian / Pemerintah (only if neither school nor yayasan exists)
    if (!chosenName) {
        const govMatches = namePool.filter((line) => GOV_ENTITY_REGEX.test(line));
        if (govMatches.length > 0) {
            chosenName = govMatches[govMatches.length - 1];
        }
    }

    return {
        institution_name: chosenName.slice(0, 180),
        institution_address: addressParts.join(', ').slice(0, 240),
        institution_contact: contactParts.join(' | ').slice(0, 200),
    };
};

export const getCurrentInstitutionMetadata = async (): Promise<InstitutionMetadata> => {
    try {
        const settings = await getSettings();
        return extractInstitutionFromHeaders(settings?.examHeaderLines);
    } catch {
        return { institution_name: '', institution_address: '', institution_contact: '' };
    }
};

export const getTelemetryEndpoint = (): string | null => {
    if (typeof window === 'undefined') return null;

    try {
        const override = localStorage.getItem(ENDPOINT_OVERRIDE_KEY)?.trim();
        if (override) return override;
    } catch {
        // Ignore localStorage error
    }

    const env = (import.meta as any).env || {};
    const configured = String(env.VITE_TELEMETRY_ENDPOINT || env.VITE_TELEMETRY_WORKER_URL || '').trim();
    if (configured) {
        return configured;
    }

    if (isNativeRuntime()) {
        return null;
    }

    return '/api/register';
};

const hasExplicitTelemetryEndpoint = (): boolean => {
    if (typeof window === 'undefined') return false;
    try {
        if (localStorage.getItem(ENDPOINT_OVERRIDE_KEY)?.trim()) return true;
    } catch {
        // Ignore localStorage error
    }
    const env = (import.meta as any).env || {};
    return Boolean(String(env.VITE_TELEMETRY_ENDPOINT || env.VITE_TELEMETRY_WORKER_URL || '').trim());
};

const postTelemetryPayload = async (
    endpoint: string,
    payload: Record<string, unknown>,
    timeoutMs: number = 12000
): Promise<TelemetryResult> => {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? window.setTimeout(() => controller.abort(), timeoutMs) : null;

    try {
        const res = await fetch(endpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(payload),
            signal: controller?.signal,
        });

        const contentType = res.headers.get('content-type') || '';
        const text = await res.text().catch(() => '');

        if (!contentType.includes('application/json')) {
            if (/<!doctype|<html/i.test(text)) {
                return {
                    ok: false,
                    errorCode: 'invalid_non_json_response',
                    message: 'Endpoint mengembalikan halaman HTML, bukan API JSON.',
                };
            }
        }

        let data: any = null;
        try {
            data = text ? JSON.parse(text) : null;
        } catch {
            return {
                ok: false,
                errorCode: 'invalid_non_json_response',
                message: 'Respons server bukan format JSON yang valid.',
            };
        }

        if (!res.ok) {
            return {
                ok: false,
                errorCode: data?.error || data?.message || `http_${res.status}`,
                message: data?.detail || data?.message || `HTTP ${res.status}`,
            };
        }

        if (data?.status === 'success' || data?.ok === true) {
            return { ok: true };
        }

        return {
            ok: false,
            errorCode: data?.message || data?.error || 'telemetry_rejected',
            message: data?.message || 'Server tidak mengonfirmasi status sukses.',
        };
    } catch (error: any) {
        if (error?.name === 'AbortError') {
            return { ok: false, errorCode: 'timeout', message: 'Koneksi timeout.' };
        }
        return {
            ok: false,
            errorCode: 'network_error',
            message: error?.message || 'Gagal menghubungi server telemetri.',
        };
    } finally {
        if (timer !== null) window.clearTimeout(timer);
    }
};

export type PingTriggerReason = 'boot' | 'resume' | 'online' | 'institution_change' | 'feedback' | 'manual';

export const sendAppOpenPing = async (
    options?: boolean | { force?: boolean; reason?: PingTriggerReason }
): Promise<TelemetryResult> => {
    if (typeof window === 'undefined') {
        return { ok: false, skipped: true, errorCode: 'non_browser' };
    }

    const opts = typeof options === 'boolean' ? { force: options, reason: 'manual' as PingTriggerReason } : (options || {});
    const force = Boolean(opts.force);
    const reason: PingTriggerReason = opts.reason || 'boot';

    if (!navigator.onLine) {
        return { ok: false, skipped: true, errorCode: 'offline' };
    }

    if (!force && isDevOrPreviewHost() && !hasExplicitTelemetryEndpoint()) {
        return { ok: false, skipped: true, errorCode: 'dev_host_skipped' };
    }

    const endpoint = getTelemetryEndpoint();
    if (!endpoint) {
        return { ok: false, skipped: true, errorCode: 'telemetry_endpoint_not_configured' };
    }

    if (inFlightPingPromise) {
        return inFlightPingPromise;
    }

    const executePing = async (): Promise<TelemetryResult> => {
        const today = getLocalDateYmd();
        const institution = await getCurrentInstitutionMetadata();
        const instSignature = [
            institution.institution_name,
            institution.institution_address,
            institution.institution_contact,
        ].join('||');

        if (!force) {
            const now = Date.now();
            let lastStoredAt = lastPingTimestampMs;
            if (!lastStoredAt) {
                try {
                    const savedTs = Number(localStorage.getItem(LAST_PING_AT_KEY) || '0');
                    if (Number.isFinite(savedTs)) lastStoredAt = savedTs;
                } catch {
                    // Ignore localStorage error
                }
            }

            if (reason === 'institution_change') {
                let lastInstSig = '';
                try {
                    lastInstSig = localStorage.getItem(LAST_INSTITUTION_SIG_KEY) || '';
                } catch {
                    // Ignore localStorage error
                }
                const hasNewInstitutionDetails =
                    Boolean(institution.institution_name || institution.institution_address || institution.institution_contact) &&
                    instSignature !== lastInstSig;
                if (!hasNewInstitutionDetails) {
                    return { ok: true, skipped: true };
                }
            } else if (reason === 'feedback') {
                if (hasPingedCurrentLoad) {
                    return { ok: true, skipped: true };
                }
            } else if (reason === 'resume' || reason === 'online') {
                if (hasPingedCurrentLoad && now - lastStoredAt < RESUME_PING_COOLDOWN_MS) {
                    return { ok: true, skipped: true };
                }
            } else if (reason === 'boot' && hasPingedCurrentLoad) {
                return { ok: true, skipped: true };
            }
        }

        const payload = {
            action: 'ping',
            device_id: getDeviceId(),
            device_type: detectDeviceType(),
            app_version: getAppVersionTag(),
            local_date: today,
            institution_name: institution.institution_name,
            institution_address: institution.institution_address,
            institution_contact: institution.institution_contact,
        };

        const result = await postTelemetryPayload(endpoint, payload, 10000);
        if (result.ok) {
            const now = Date.now();
            hasPingedCurrentLoad = true;
            lastPingTimestampMs = now;
            try {
                localStorage.setItem(LAST_PING_AT_KEY, String(now));
                localStorage.setItem(LAST_INSTITUTION_SIG_KEY, instSignature);
            } catch {
                // Ignore localStorage write failure
            }
        }
        return result;
    };

    inFlightPingPromise = executePing().finally(() => {
        inFlightPingPromise = null;
    });

    return inFlightPingPromise;
};

export const sendDailyPing = sendAppOpenPing;

export const submitFeedback = async (input: FeedbackInput): Promise<TelemetryResult> => {
    const cleanMessage = (input.message || '').trim();
    if (!cleanMessage) {
        return { ok: false, errorCode: 'empty_message', message: 'Pesan tidak boleh kosong.' };
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
        return {
            ok: false,
            errorCode: 'offline',
            message: 'Perangkat sedang offline. Sambungkan internet untuk mengirim pesan.',
        };
    }

    const endpoint = getTelemetryEndpoint();
    if (!endpoint) {
        return {
            ok: false,
            errorCode: 'telemetry_endpoint_not_configured',
            message: 'Endpoint server belum dikonfigurasi pada build aplikasi ini.',
        };
    }

    const institution = await getCurrentInstitutionMetadata();
    const cleanSubject = (input.subject || '').trim().slice(0, 120);
    const formattedMessage = cleanSubject
        ? `[${cleanSubject}] ${cleanMessage}`.slice(0, 1800)
        : cleanMessage.slice(0, 1800);

    const payload = {
        action: 'feedback',
        device_id: getDeviceId(),
        device_type: detectDeviceType(),
        category: input.category,
        message: formattedMessage,
        contact: (input.contact || '').trim().slice(0, 200),
        app_version: getAppVersionTag(),
        institution_name: institution.institution_name,
        institution_address: institution.institution_address,
        institution_contact: institution.institution_contact,
    };

    const result = await postTelemetryPayload(endpoint, payload, 15000);
    if (result.ok) {
        // Trigger boot ping silently if current app launch has not yet pinged
        void sendAppOpenPing({ reason: 'feedback' });
    }
    return result;
};

/**
 * Mendaftarkan listener native (Capacitor `App.addListener('appStateChange')`)
 * secara aman tanpa memaksa dependensi `@capacitor/core` di bundle web.
 */
export const registerNativeTelemetryLifecycle = (onResume: () => void): (() => void) => {
    if (typeof window === 'undefined') return () => {};
    let handle: { remove?: () => Promise<void> | void } | null = null;
    let isDisposed = false;

    try {
        const cap = getCapacitorGlobal();
        const appPlugin = cap?.Plugins?.App;
        if (appPlugin && typeof appPlugin.addListener === 'function') {
            Promise.resolve(
                appPlugin.addListener('appStateChange', (state: { isActive?: boolean }) => {
                    if (!isDisposed && state?.isActive) {
                        onResume();
                    }
                })
            )
                .then((listenerHandle) => {
                    if (isDisposed) {
                        listenerHandle?.remove?.();
                    } else {
                        handle = listenerHandle;
                    }
                })
                .catch(() => {});
        }
    } catch {
        // Ignore if Capacitor native runtime is not active
    }

    return () => {
        isDisposed = true;
        try {
            handle?.remove?.();
        } catch {
            // Ignore cleanup errors
        }
    };
};
