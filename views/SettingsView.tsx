import React, { useState, useCallback, useEffect, useRef } from 'react';
import type { Exam, Settings } from '../types';
import type { View } from '../App';
import { getSettings, saveSettings, getAllExams, deleteExam, createBackupData, restoreBackupData } from '../lib/storage';
import { getDropboxConfig, isDropboxConnected as checkDbxStatus, getDropboxAuthCodeUrl, exchangeAuthCodeForToken, clearDropboxToken, uploadToDropbox, downloadFromDropbox, getDropboxSpaceUsage, DropboxSpaceUsage, saveDropboxConfig, getDropboxToken, saveDropboxToken } from '../lib/dropbox';
import {
    getWebDavConfig,
    saveWebDavConfig,
    clearWebDavConfig,
    isWebDavConnected as checkWebDavStatus,
    getLastWebDavSync,
    testWebDavConnection,
    uploadToWebDav,
    downloadFromWebDav,
} from '../lib/webdav';
import {
    getCloudflareConfig,
    saveCloudflareConfig,
    clearCloudflareConfig,
    isCloudflareConnected as checkCloudflareStatus,
    getCloudflareSyncState,
    testCloudflareConnection,
    pushToCloudflare,
    pullFromCloudflare,
    CLOUDFLARE_D1_SCHEMA,
    CLOUDFLARE_WORKER_SCRIPT,
    CloudflareSyncState,
} from '../lib/cloudflareSync';
import { BUILD_VERSION, getOfflineCacheName, forceCheckForAppUpdate } from '../lib/pwaUpdater';
import { 
    saveGeminiKey, 
    getGeminiKey, 
    saveOpenRouterKey, 
    getOpenRouterKey, 
    getOpenRouterModel, 
    saveOpenRouterModel,
    getDefaultAiProvider,
    saveDefaultAiProvider,
    AiProvider
} from '../lib/aiService';
import { generateDocx } from '../lib/docxGenerator';
import { generateHtmlContent } from '../lib/htmlGenerator';
import { TEMPLATE_PRESETS, applyPresetToSettings, TemplatePresetMeta } from '../lib/templatePresets';
import {
    getSerifFontOptions,
    getSansFontOptions,
    getMonoFontOptions,
    getArabicFontOptions,
    getFontOption,
    getEffectiveHeaderFontId,
    getEffectiveArabicFontId,
    getCssFontStack,
    ensureDocumentFontsLoaded,
    buildGoogleFontsUrl,
    normalizeFontId,
} from '../lib/fonts';
import { useToast } from '../contexts/ToastContext';
import { useModal } from '../contexts/ModalContext';
import { useTheme } from '../contexts/ThemeContext';
import OpenRouterModelModal from '../components/OpenRouterModelModal';
import { 
    PlusIcon, TrashIcon, DropboxIcon, CloudUploadIcon, CloudDownloadIcon, 
    CheckIcon, SettingsIcon, CardTextIcon, PrinterIcon, 
    HddIcon, DownloadIcon, SearchIcon, BackupIcon, RestoreIcon, StarsIcon, RobotIcon, WordIcon, FileCodeIcon, InfoIcon,
    QrCodeIcon, ScanIcon, CopyIcon, CloseIcon,
    PaletteIcon, MortarboardIcon, MoonStarsIcon, GlobeIcon, BuildingIcon, TreeIcon, SparklesIcon,
    EyeIcon, ShieldCheckIcon, ServerIcon, LightningIcon, RedoIcon, CloudCheckIcon
} from '../components/Icons';

export type SettingsTab = 'template' | 'general' | 'header' | 'format' | 'ai' | 'cloud' | 'storage';

interface SettingsViewProps {
    initialTab?: SettingsTab;
    onNavigate?: (view: View) => void;
}

const formatBytes = (bytes: number, decimals = 2) => {
    if (!+bytes) return '0 Bytes';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
};

const SettingsView: React.FC<SettingsViewProps> = ({ initialTab = 'template', onNavigate }) => {
    const [settings, setSettings] = useState<Settings | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const [offlineStatus, setOfflineStatus] = useState<'checking' | 'ready' | 'not_ready'>('checking');
    const [isRefreshingOfflineCache, setIsRefreshingOfflineCache] = useState(false);
    const [isCheckingAppUpdate, setIsCheckingAppUpdate] = useState(false);
    
    // AI Settings
    const [defaultAiProvider, setDefaultAiProvider] = useState<AiProvider>('pollinations');
    const [geminiApiKey, setGeminiApiKey] = useState('');
    const [showApiKey, setShowApiKey] = useState(false);
    const [openRouterApiKey, setOpenRouterApiKey] = useState('');
    const [showOpenRouterApiKey, setShowOpenRouterApiKey] = useState(false);
    const [openRouterModel, setOpenRouterModel] = useState('google/gemini-2.0-flash-exp:free');
    const [isModelModalOpen, setIsModelModalOpen] = useState(false);

    // Cloud Provider Tab
    const [cloudProviderTab, setCloudProviderTab] = useState<'cloudflare' | 'webdav' | 'dropbox'>(() => {
        if (checkCloudflareStatus()) return 'cloudflare';
        if (checkWebDavStatus()) return 'webdav';
        if (checkDbxStatus()) return 'dropbox';
        return 'cloudflare';
    });

    // Cloudflare R2 + D1 Realtime Sync States
    const [cfWorkerUrl, setCfWorkerUrl] = useState('');
    const [cfAuthToken, setCfAuthToken] = useState('');
    const [showCfToken, setShowCfToken] = useState(false);
    const [cfWorkspaceId, setCfWorkspaceId] = useState('default');
    const [cfDeviceName, setCfDeviceName] = useState('Perangkat Guru');
    const [cfRealtimeEnabled, setCfRealtimeEnabled] = useState(true);
    const [cfPollIntervalSec, setCfPollIntervalSec] = useState(15);
    const [isCfConnected, setIsCfConnected] = useState(false);
    const [cfSyncState, setCfSyncState] = useState<CloudflareSyncState>(() => getCloudflareSyncState());
    const [isCfTesting, setIsCfTesting] = useState(false);
    const [isCfSyncing, setIsCfSyncing] = useState(false);
    const [showCfDeployGuide, setShowCfDeployGuide] = useState(false);
    const [cfCopiedTag, setCfCopiedTag] = useState<string | null>(null);

    // WebDAV Sync States
    const [webdavUrl, setWebdavUrl] = useState('');
    const [webdavUser, setWebdavUser] = useState('');
    const [webdavPass, setWebdavPass] = useState('');
    const [showWebdavPass, setShowWebdavPass] = useState(false);
    const [webdavFilename, setWebdavFilename] = useState('soalgenius_backup.json');
    const [webdavAutoSync, setWebdavAutoSync] = useState(true);
    const [webdavUseProxy, setWebdavUseProxy] = useState(false);
    const [isWebdavConnected, setIsWebdavConnected] = useState(false);
    const [webdavLastSync, setWebdavLastSync] = useState<string | null>(null);
    const [isWebdavTesting, setIsWebdavTesting] = useState(false);
    const [isWebdavSyncing, setIsWebdavSyncing] = useState(false);

    // Dropbox States
    const [dropboxAppKey, setDropboxAppKey] = useState('');
    const [dropboxAppSecret, setDropboxAppSecret] = useState('');
    const [dropboxAuthCode, setDropboxAuthCode] = useState('');
    const [isDropboxConnected, setIsDropboxConnected] = useState(false);
    const [isSyncing, setIsSyncing] = useState(false);
    const [isExchangingCode, setIsExchangingCode] = useState(false);
    const [dropboxUsage, setDropboxUsage] = useState<DropboxSpaceUsage | null>(null);
    
    // Pairing States
    const [showPairingHost, setShowPairingHost] = useState(false);
    const [generatedPairingCode, setGeneratedPairingCode] = useState('');
    
    // Scanning States
    const [isScanning, setIsScanning] = useState(false);
    const [inputPairingCode, setInputPairingCode] = useState('');
    const scannerRef = useRef<any>(null);

    // Storage States
    const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab);
    const [storageUsage, setStorageUsage] = useState<{usage: number, quota: number} | null>(null);
    const [storageBreakdown, setStorageBreakdown] = useState<{ examData: number; offlineCacheEstimate: number } | null>(null);
    const [examList, setExamList] = useState<(Exam & { size: number })[]>([]);
    const [storageSearchTerm, setStorageSearchTerm] = useState('');
    const [selectedExamIds, setSelectedExamIds] = useState<Set<string>>(new Set());
    const [presetIncludeHeader, setPresetIncludeHeader] = useState<boolean>(false);
    const restoreInputRef = useRef<HTMLInputElement>(null);
    
    const { addToast } = useToast();
    const { showConfirm } = useModal();
    const { theme, setTheme, resolvedTheme } = useTheme();

    // Update active tab when prop changes
    useEffect(() => {
        setActiveTab(initialTab);
    }, [initialTab]);

    useEffect(() => {
        const loadSettings = async () => {
            const data = await getSettings();
            setSettings(data);
            
            // Load AI Key & Default Provider
            const savedDefaultAi = getDefaultAiProvider();
            setDefaultAiProvider(savedDefaultAi);

            const savedKey = getGeminiKey();
            if(savedKey) setGeminiApiKey(savedKey);

            const savedOrKey = getOpenRouterKey();
            if (savedOrKey) setOpenRouterApiKey(savedOrKey);

            const savedOrModel = getOpenRouterModel();
            if (savedOrModel) setOpenRouterModel(savedOrModel);

            // Load Cloudflare R2 + D1 state
            const cfCfg = getCloudflareConfig();
            setCfWorkerUrl(cfCfg.workerUrl);
            setCfAuthToken(cfCfg.authToken);
            setCfWorkspaceId(cfCfg.workspaceId);
            setCfDeviceName(cfCfg.deviceName);
            setCfRealtimeEnabled(cfCfg.realtimeEnabled);
            setCfPollIntervalSec(cfCfg.pollIntervalSec);
            setIsCfConnected(checkCloudflareStatus());
            setCfSyncState(getCloudflareSyncState());

            // Load WebDAV state
            const davCfg = getWebDavConfig();
            setWebdavUrl(davCfg.serverUrl);
            setWebdavUser(davCfg.username);
            setWebdavPass(davCfg.password);
            setWebdavFilename(davCfg.remoteFileName);
            setWebdavAutoSync(davCfg.autoSync);
            setWebdavUseProxy(davCfg.useProxy);
            setIsWebdavConnected(checkWebDavStatus());
            setWebdavLastSync(getLastWebDavSync());

            // Load Dropbox state
            const config = getDropboxConfig();
            setDropboxAppKey(config.appKey);
            setDropboxAppSecret(config.appSecret);
            setIsDropboxConnected(checkDbxStatus());
        };
        loadSettings();
    }, []);

    useEffect(() => {
        const handleCloudPulled = () => {
            setCfSyncState(getCloudflareSyncState());
            setWebdavLastSync(getLastWebDavSync());
        };
        window.addEventListener('soalgenius:cloud-pulled', handleCloudPulled);
        return () => window.removeEventListener('soalgenius:cloud-pulled', handleCloudPulled);
    }, []);

    // Load active Google Fonts into document head for live typography preview in Settings
    useEffect(() => {
        if (!settings) return;
        if (activeTab !== 'format' && activeTab !== 'header') return;
        const headerFontId = getEffectiveHeaderFontId(settings);
        const arabicFontId = getEffectiveArabicFontId(settings);
        ensureDocumentFontsLoaded([settings.fontFamily, headerFontId, arabicFontId]);
    }, [activeTab, settings?.fontFamily, settings?.headerFontFamily, settings?.arabicFontFamily]);

    const OFFLINE_CACHE_NAME = getOfflineCacheName();

    const checkOfflineStatus = useCallback(async () => {
        if (!('caches' in window)) {
            setOfflineStatus('not_ready');
            return;
        }

        try {
            const allCacheKeys = await caches.keys();
            const targetCacheName =
                allCacheKeys.find((name) => name === OFFLINE_CACHE_NAME) ||
                allCacheKeys.find((name) => name.startsWith('soalgenius-cache-')) ||
                OFFLINE_CACHE_NAME;

            const cache = await caches.open(targetCacheName);
            const keys = await cache.keys();
            const hasIndex = (await cache.match('./index.html')) || 
                             (await cache.match('/index.html')) || 
                             (await cache.match('./')) || 
                             (await cache.match('/')) ||
                             (await cache.match(window.location.origin + '/')) || 
                             (await cache.match(window.location.href));

            setOfflineStatus(hasIndex || keys.length >= 2 ? 'ready' : 'not_ready');
        } catch (error) {
            console.warn('Failed to check offline status:', error);
            setOfflineStatus('not_ready');
        }
    }, [OFFLINE_CACHE_NAME]);

    useEffect(() => {
        if (activeTab === 'general') {
            checkOfflineStatus();
        }
    }, [activeTab, checkOfflineStatus]);

    // Load Dropbox Usage when connected
    useEffect(() => {
        if (isDropboxConnected && activeTab === 'cloud') {
            getDropboxSpaceUsage().then(setDropboxUsage);
        }
    }, [isDropboxConnected, activeTab]);

    // Load Storage Info when tab active
    useEffect(() => {
        if (activeTab === 'storage') {
            loadStorageData();
            setSelectedExamIds(new Set<string>()); // Reset selection
        }
    }, [activeTab]);

    const loadStorageData = async () => {
        let totalUsage = 0;
        if ('storage' in navigator && 'estimate' in navigator.storage) {
            const estimate = await navigator.storage.estimate();
            if (estimate.usage !== undefined && estimate.quota !== undefined) {
                totalUsage = estimate.usage;
                setStorageUsage({ usage: estimate.usage, quota: estimate.quota });
            }
        }
        
        const exams = await getAllExams();
        const examsWithSize = exams.map(exam => ({
            ...exam,
            size: new Blob([JSON.stringify(exam)]).size
        })).sort((a, b) => b.size - a.size); // Sort by size desc

        const examData = examsWithSize.reduce((total, exam) => total + exam.size, 0);

        let offlineCacheEstimate = 0;
        try {
            if ('caches' in window) {
                const cacheNames = await caches.keys();
                for (const cacheName of cacheNames) {
                    const cache = await caches.open(cacheName);
                    const requests = await cache.keys();
                    for (const request of requests) {
                        const response = await cache.match(request);
                        if (response) {
                            const blob = await response.clone().blob();
                            offlineCacheEstimate += blob.size;
                        }
                    }
                }
            }
        } catch (error) {
            console.warn('Failed to estimate offline cache size:', error);
        }

        setStorageBreakdown({ examData, offlineCacheEstimate });
        setExamList(examsWithSize);
    };

    const handleSave = useCallback(async () => {
        if (!settings) return;
        setIsSaving(true);
        try {
            await saveSettings(settings);
            // Save API Keys, Model & Default Provider separately
            saveDefaultAiProvider(defaultAiProvider);
            saveGeminiKey(geminiApiKey);
            saveOpenRouterKey(openRouterApiKey);
            saveOpenRouterModel(openRouterModel);
            addToast('Pengaturan berhasil disimpan.', 'success');
        } catch (error: any) {
            addToast('Gagal menyimpan pengaturan.', 'error');
        } finally {
            setIsSaving(false);
        }
    }, [settings, geminiApiKey, addToast]);
    
    const updateSettings = (updater: (s: Settings) => Settings) => {
        setSettings(prev => prev ? updater(prev) : null);
    };

    const handleHeaderChange = (id: string, newText: string) => {
        updateSettings(s => ({...s, examHeaderLines: s.examHeaderLines.map(line => line.id === id ? {...line, text: newText} : line)}));
    };
    const addHeaderLine = () => {
        updateSettings(s => ({...s, examHeaderLines: [...s.examHeaderLines, {id: crypto.randomUUID(), text: '', sizeMode: 'auto', sizePt: 12}]}));
    };
    const removeHeaderLine = (id: string) => {
        updateSettings(s => ({...s, examHeaderLines: s.examHeaderLines.filter(line => line.id !== id)}));
    };

    const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>, index: 0 | 1) => {
        const file = e.target.files?.[0];
        if (file) {
             if (file.size > 1 * 1024 * 1024) { // 1MB limit
                addToast('Ukuran file logo tidak boleh melebihi 1MB.', 'error');
                return;
            }
            const reader = new FileReader();
            reader.onload = () => {
                if (typeof reader.result === 'string') {
                    const result = reader.result;
                    updateSettings(s => {
                        const newLogos = [...s.logos] as [string | null, string | null];
                        newLogos[index] = result;
                        return { ...s, logos: newLogos };
                    });
                }
            };
            reader.readAsDataURL(file);
        }
    };

    const handleLogoRemove = (index: 0 | 1) => {
         updateSettings(s => {
            const newLogos = [...s.logos] as [string | null, string | null];
            newLogos[index] = null;
            return { ...s, logos: newLogos };
        });
    };

    const handleMarginChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        updateSettings(s => ({...s, margins: {...s.margins, [name as keyof Settings['margins']]: Number(value) }}));
    };

    const handleRefreshOfflineCache = useCallback(async () => {
        setIsRefreshingOfflineCache(true);
        try {
            // 1. Kumpulkan semua URL yang perlu di-cache
            const urlsToCache = new Set<string>([
                './',
                './index.html',
                './manifest.json',
                './icon.svg',
                './sw.js',
                window.location.origin + '/',
                window.location.origin + '/index.html',
                window.location.href,
            ]);

            if (settings) {
                const activeFontHref = buildGoogleFontsUrl([
                    settings.fontFamily,
                    getEffectiveHeaderFontId(settings),
                    getEffectiveArabicFontId(settings),
                ]);
                if (activeFontHref) {
                    urlsToCache.add(activeFontHref);
                }
            }

            // Ambil dari script dan link stylesheet yang aktif
            document.querySelectorAll('script[src], link[rel="stylesheet"], link[rel="icon"]').forEach((el) => {
                const src = el instanceof HTMLScriptElement ? el.src : (el as HTMLLinkElement).href;
                if (src && (src.startsWith('http://') || src.startsWith('https://'))) {
                    urlsToCache.add(src);
                }
            });

            // Ambil seluruh modul JS/CSS/Fonts (Amiri, Aref Ruqaa, Bootstrap Icons, KaTeX) yang telah dimuat browser
            if (typeof window.performance !== 'undefined' && typeof window.performance.getEntriesByType === 'function') {
                const resources = window.performance.getEntriesByType('resource') as PerformanceResourceTiming[];
                for (const res of resources) {
                    if (res.name && (res.name.startsWith('http://') || res.name.startsWith('https://'))) {
                        try {
                            const resUrl = new URL(res.name);
                            if (
                                !resUrl.hostname.includes('dropbox') &&
                                !resUrl.hostname.includes('generativelanguage.googleapis.com') &&
                                !resUrl.hostname.includes('pollinations.ai') &&
                                !resUrl.hostname.includes('saweria.co') &&
                                !resUrl.hostname.includes('lynk.id')
                            ) {
                                urlsToCache.add(res.name);
                            }
                        } catch {
                            // Abaikan URL tidak valid
                        }
                    }
                }
            }

            const allUrls = Array.from(urlsToCache);

            // 2. Simpan langsung ke Cache Storage API
            let savedCount = 0;
            if ('caches' in window) {
                const cache = await caches.open(OFFLINE_CACHE_NAME);
                
                await Promise.allSettled(
                    allUrls.map(async (url) => {
                        try {
                            const controller = new AbortController();
                            const timeoutId = setTimeout(() => controller.abort(), 8000);
                            
                            let response: Response;
                            try {
                                response = await fetch(url, { 
                                    cache: 'reload',
                                    signal: controller.signal 
                                });
                            } catch {
                                response = await fetch(url, { 
                                    mode: 'no-cors',
                                    signal: controller.signal 
                                });
                            }
                            
                            clearTimeout(timeoutId);
                            if (response && (response.ok || response.type === 'opaque')) {
                                await cache.put(url, response.clone());
                                savedCount++;
                            }
                        } catch (err) {
                            console.warn('Gagal menyimpan cache asset:', url, err);
                        }
                    })
                );
            }

            // 3. Daftarkan dan kirim instruksi ke Service Worker
            if ('serviceWorker' in navigator) {
                try {
                    const reg = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
                    if (reg.update) {
                        reg.update().catch(() => {});
                    }
                    const targetSw = navigator.serviceWorker.controller || reg.active;
                    if (targetSw) {
                        targetSw.postMessage({
                            type: 'CACHE_URLS',
                            urls: allUrls,
                        });
                    }
                } catch (swErr) {
                    console.warn('Service worker update warning:', swErr);
                }
            }

            await checkOfflineStatus();
            addToast(`Unduh library offline berhasil! ${savedCount || allUrls.length} file aset telah tersimpan di browser.`, 'success');
        } catch (error) {
            console.error('Failed to refresh offline cache:', error);
            addToast('Gagal mengunduh library. Pastikan internet aktif dan coba lagi.', 'error');
        } finally {
            setIsRefreshingOfflineCache(false);
        }
    }, [OFFLINE_CACHE_NAME, addToast, checkOfflineStatus, settings]);

    const handleCheckAppUpdate = useCallback(async () => {
        setIsCheckingAppUpdate(true);
        try {
            const res = await forceCheckForAppUpdate();
            if (res.status === 'updated') {
                addToast(
                    res.remoteVersion
                        ? `Versi baru (${res.remoteVersion}) ditemukan! Memuat ulang aplikasi...`
                        : 'Pembaruan ditemukan! Memuat ulang aplikasi...',
                    'success'
                );
            } else if (res.status === 'preview') {
                addToast('Pembaruan PWA otomatis aktif pada versi terpublikasi / PWA terinstal.', 'info');
            } else if (res.status === 'offline') {
                addToast('Tidak ada koneksi internet untuk memeriksa pembaruan.', 'error');
            } else {
                addToast(`Aplikasi sudah menggunakan versi terbaru (${res.currentVersion}).`, 'success');
            }
        } finally {
            setIsCheckingAppUpdate(false);
        }
    }, [addToast]);
    
    // --- Local Backup & Restore ---
    const handleLocalBackup = useCallback(async () => {
        try {
            const backupData = await createBackupData();
            const blob = new Blob([backupData], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
            a.download = `soalgenius_backup_${timestamp}.json`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            addToast('Data backup berhasil diunduh.', 'success');
        } catch (error: any) {
            console.error('Backup failed:', error);
            addToast('Gagal membuat backup data.', 'error');
        }
    }, [addToast]);

    const handleRestoreClick = useCallback(() => {
        restoreInputRef.current?.click();
    }, []);

    const handleFileRestore = useCallback(async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        try {
            const text = await file.text();
            await restoreBackupData(text);
            addToast('Data berhasil dipulihkan dari backup. Memuat ulang...', 'success');
            setTimeout(() => window.location.reload(), 1500);
        } catch (error: any) {
            console.error(error);
            const msg = error instanceof Error ? error.message : 'Gagal memulihkan data. Format file tidak valid.';
            addToast(`${msg}`, 'error');
        }
        event.target.value = ''; // Reset input
    }, [addToast]);

    // --- Donation Prompt ---
    const showDonationPrompt = useCallback(() => {
        setTimeout(async () => {
            showConfirm({
                title: "Dukungan Pengembangan ☕",
                content: (
                    <div className="text-xs sm:text-sm text-[var(--text-secondary)] space-y-3">
                        <p>Dokumen berhasil diproses! Semoga bermanfaat untuk kegiatan mengajar Bapak/Ibu.</p>
                        <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-[var(--radius-card)] border border-blue-100 dark:border-blue-800">
                            <p><strong>SoalGenius</strong> dikembangkan secara mandiri dan gratis (Open Source). Jika aplikasi ini membantu pekerjaan Anda, pertimbangkan untuk mentraktir kami kopi agar kami semangat mengembangkan fitur baru.</p>
                        </div>
                    </div>
                ),
                confirmLabel: "Traktir Kopi",
                confirmVariant: "primary",
                onConfirm: () => window.open("https://lynk.id/aiprojek/s/bvBJvdA", "_blank")
            });
        }, 1500);
    }, [showConfirm]);

    // --- Single Export Handler ---
    const handleExportExam = useCallback(async (exam: Exam, format: 'json' | 'docx' | 'html', silent = false) => {
        if (!settings) return;
        
        const sanitize = (str: string) => (str || '').replace(/[^a-z0-9_.-]/gi, '_');
        const fileName = `${sanitize(exam.title)}.${format}`;

        let blob: Blob;

        try {
            if (format === 'json') {
                const backupPayload = {
                    source: 'SoalGeniusDB',
                    appName: 'SoalGenius',
                    version: 4,
                    createdAt: new Date().toISOString(),
                    data: { exams: [exam] }
                };
                blob = new Blob([JSON.stringify(backupPayload, null, 2)], { type: 'application/json' });
            } else if (format === 'docx') {
                blob = await generateDocx(exam, settings);
            } else {
                const htmlContent = generateHtmlContent(exam, settings, 'exam', false);
                blob = new Blob([htmlContent], { type: 'text/html' });
            }

            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = fileName;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            if (!silent) {
                addToast(`Berhasil mengekspor ${format.toUpperCase()}`, 'success');
                showDonationPrompt();
            }
        } catch (e: any) {
            console.error(e);
            if (!silent) addToast(`Gagal mengekspor ${format.toUpperCase()}`, 'error');
        }
    }, [settings, addToast, showDonationPrompt]);

    // --- Cloudflare R2 + D1 Realtime Handlers ---
    const handleSaveCloudflare = () => {
        if (!cfWorkerUrl.trim() || !cfAuthToken.trim()) {
            addToast('URL Cloudflare Worker dan Token SYNC_SECRET wajib diisi.', 'error');
            return;
        }
        const saved = saveCloudflareConfig({
            workerUrl: cfWorkerUrl,
            authToken: cfAuthToken,
            workspaceId: cfWorkspaceId,
            deviceName: cfDeviceName,
            realtimeEnabled: cfRealtimeEnabled,
            pollIntervalSec: cfPollIntervalSec,
        });
        setCfWorkerUrl(saved.workerUrl);
        setCfWorkspaceId(saved.workspaceId);
        setCfDeviceName(saved.deviceName);
        setCfPollIntervalSec(saved.pollIntervalSec);
        setIsCfConnected(checkCloudflareStatus());
        window.dispatchEvent(new CustomEvent('soalgenius:cloud-config-changed'));
        addToast('Konfigurasi Cloudflare R2 + D1 disimpan!', 'success');
    };

    const handleTestCloudflare = async () => {
        if (!cfWorkerUrl.trim() || !cfAuthToken.trim()) {
            addToast('Isi URL Worker dan Token SYNC_SECRET terlebih dahulu.', 'error');
            return;
        }
        setIsCfTesting(true);
        try {
            const cfg = saveCloudflareConfig({
                workerUrl: cfWorkerUrl,
                authToken: cfAuthToken,
                workspaceId: cfWorkspaceId,
                deviceName: cfDeviceName,
                realtimeEnabled: cfRealtimeEnabled,
                pollIntervalSec: cfPollIntervalSec,
            });
            setIsCfConnected(checkCloudflareStatus());
            window.dispatchEvent(new CustomEvent('soalgenius:cloud-config-changed'));
            const result = await testCloudflareConnection(cfg);
            addToast(result.message, 'success');
        } catch (err: any) {
            addToast(err?.message || 'Gagal menguji koneksi Cloudflare R2 + D1.', 'error');
        } finally {
            setIsCfTesting(false);
        }
    };

    const handlePushCloudflare = async () => {
        setIsCfSyncing(true);
        try {
            handleSaveCloudflare();
            const res = await pushToCloudflare(true);
            setCfSyncState(getCloudflareSyncState());
            addToast(`Berhasil sinkronisasi push ke Cloudflare R2 + D1 (Revisi v${res.revision}).`, 'success');
        } catch (err: any) {
            addToast(err?.message || 'Gagal push ke Cloudflare R2 + D1.', 'error');
        } finally {
            setIsCfSyncing(false);
        }
    };

    const handlePullCloudflare = () => {
        showConfirm({
            title: "Tarik Data dari Cloudflare R2 + D1",
            content: "Data naskah lokal akan disinkronkan dan diperbarui sesuai snapshot terbaru di Cloudflare R2. Lanjutkan?",
            confirmVariant: 'danger',
            confirmLabel: 'Unduh & Sinkronkan',
            onConfirm: async () => {
                setIsCfSyncing(true);
                try {
                    const res = await pullFromCloudflare();
                    setCfSyncState(getCloudflareSyncState());
                    addToast(`Berhasil memulihkan data dari Cloudflare (Revisi v${res.revision}).`, 'success');
                } catch (err: any) {
                    addToast(err?.message || 'Gagal mengambil data dari Cloudflare.', 'error');
                } finally {
                    setIsCfSyncing(false);
                }
            }
        });
    };

    const handleDisconnectCloudflare = () => {
        showConfirm({
            title: "Putuskan Cloudflare R2 + D1",
            content: "Kredensial koneksi Cloudflare akan dihapus dari browser ini. Data di R2 dan D1 tetap aman.",
            confirmVariant: 'danger',
            confirmLabel: 'Putuskan',
            onConfirm: () => {
                clearCloudflareConfig();
                setCfWorkerUrl('');
                setCfAuthToken('');
                setIsCfConnected(false);
                setCfSyncState(getCloudflareSyncState());
                window.dispatchEvent(new CustomEvent('soalgenius:cloud-config-changed'));
                addToast('Koneksi Cloudflare R2 + D1 diputuskan.', 'info');
            }
        });
    };

    const handleCopyCfCode = (text: string, tag: string) => {
        navigator.clipboard.writeText(text);
        setCfCopiedTag(tag);
        addToast('Kode berhasil disalin ke clipboard!', 'success');
        setTimeout(() => setCfCopiedTag(null), 2000);
    };

    // --- WebDAV Handlers ---
    const handleSaveWebDav = () => {
        if (!webdavUrl.trim() || !webdavUser.trim()) {
            addToast('URL Server WebDAV dan Username wajib diisi.', 'error');
            return;
        }
        const saved = saveWebDavConfig({
            serverUrl: webdavUrl,
            username: webdavUser,
            password: webdavPass,
            remoteFileName: webdavFilename,
            autoSync: webdavAutoSync,
            useProxy: webdavUseProxy,
        });
        setWebdavUrl(saved.serverUrl);
        setWebdavFilename(saved.remoteFileName);
        setIsWebdavConnected(checkWebDavStatus());
        window.dispatchEvent(new CustomEvent('soalgenius:cloud-config-changed'));
        addToast('Konfigurasi WebDAV disimpan!', 'success');
    };

    const handleTestWebDav = async () => {
        if (!webdavUrl.trim() || !webdavUser.trim()) {
            addToast('Isi URL WebDAV dan Username terlebih dahulu.', 'error');
            return;
        }
        setIsWebdavTesting(true);
        try {
            const cfg = saveWebDavConfig({
                serverUrl: webdavUrl,
                username: webdavUser,
                password: webdavPass,
                remoteFileName: webdavFilename,
                autoSync: webdavAutoSync,
                useProxy: webdavUseProxy,
            });
            setIsWebdavConnected(checkWebDavStatus());
            window.dispatchEvent(new CustomEvent('soalgenius:cloud-config-changed'));
            const res = await testWebDavConnection(cfg);
            addToast(res.message, 'success');
        } catch (err: any) {
            addToast(err?.message || 'Koneksi WebDAV gagal.', 'error');
        } finally {
            setIsWebdavTesting(false);
        }
    };

    const handleUploadWebDav = async () => {
        setIsWebdavSyncing(true);
        try {
            handleSaveWebDav();
            const res = await uploadToWebDav();
            setWebdavLastSync(res.syncedAt);
            addToast('Data berhasil diunggah ke server WebDAV!', 'success');
        } catch (err: any) {
            addToast(err?.message || 'Gagal mengunggah ke WebDAV.', 'error');
        } finally {
            setIsWebdavSyncing(false);
        }
    };

    const handleDownloadWebDav = () => {
        showConfirm({
            title: "Pulihkan Backup dari WebDAV",
            content: "Peringatan: Data lokal saat ini akan DITIMPA dengan berkas backup dari server WebDAV Anda. Lanjutkan?",
            confirmVariant: 'danger',
            confirmLabel: 'Unduh & Timpa',
            onConfirm: async () => {
                setIsWebdavSyncing(true);
                try {
                    const res = await downloadFromWebDav();
                    setWebdavLastSync(res.syncedAt);
                    addToast('Data berhasil dipulihkan dari WebDAV!', 'success');
                } catch (err: any) {
                    addToast(err?.message || 'Gagal mengunduh dari WebDAV.', 'error');
                } finally {
                    setIsWebdavSyncing(false);
                }
            }
        });
    };

    const handleDisconnectWebDav = () => {
        showConfirm({
            title: "Putuskan WebDAV",
            content: "Pengaturan WebDAV akan dihapus dari perangkat ini. Berkas backup di server WebDAV Anda tidak akan terhapus.",
            confirmVariant: 'danger',
            confirmLabel: 'Putuskan',
            onConfirm: () => {
                clearWebDavConfig();
                setWebdavUrl('');
                setWebdavUser('');
                setWebdavPass('');
                setIsWebdavConnected(false);
                setWebdavLastSync(null);
                window.dispatchEvent(new CustomEvent('soalgenius:cloud-config-changed'));
                addToast('Koneksi WebDAV diputuskan.', 'info');
            }
        });
    };

    // --- Dropbox Handlers ---
    const handleGetAuthCode = () => {
        if (!dropboxAppKey) {
            addToast('App Key Dropbox belum diisi.', 'error');
            return;
        }
        window.open(getDropboxAuthCodeUrl(dropboxAppKey), '_blank');
    };

    const handleConnectWithCode = async () => {
        if (!dropboxAppKey || !dropboxAppSecret || !dropboxAuthCode) {
            addToast('App Key, Secret, dan Auth Code harus diisi.', 'error');
            return;
        }
        setIsExchangingCode(true);
        try {
            await exchangeAuthCodeForToken(dropboxAuthCode, dropboxAppKey, dropboxAppSecret);
            setIsDropboxConnected(true);
            window.dispatchEvent(new CustomEvent('soalgenius:cloud-config-changed'));
            
            const shouldAutoSync = sessionStorage.getItem('soalgenius_auto_restore');
            if (shouldAutoSync === '1') {
                addToast('Koneksi berhasil! Mengunduh data dari Cloud...', 'info');
                await downloadFromDropbox();
                sessionStorage.removeItem('soalgenius_auto_restore');
                addToast('Data berhasil dipulihkan. Restarting...', 'success');
                setTimeout(() => window.location.reload(), 1500);
            } else {
                addToast('Berhasil terhubung ke Dropbox!', 'success');
            }
        } catch (error: any) {
            const msg = error instanceof Error ? error.message : 'Gagal menghubungkan ke Dropbox.';
            addToast(`${msg}`, 'error');
        } finally {
            setIsExchangingCode(false);
        }
    };

    const handleDisconnectDropbox = () => {
        showConfirm({
            title: "Putuskan Hubungan Dropbox",
            content: "Anda tidak akan bisa menyinkronkan data lagi sampai Anda menghubungkannya kembali. Data di Dropbox tidak akan terhapus.",
            confirmVariant: 'danger',
            confirmLabel: 'Putuskan',
            onConfirm: () => {
                clearDropboxToken();
                setIsDropboxConnected(false);
                setDropboxUsage(null);
                setShowPairingHost(false);
                window.dispatchEvent(new CustomEvent('soalgenius:cloud-config-changed'));
                addToast('Akun Dropbox diputuskan.', 'success');
            }
        });
    };

    const handleUploadToCloud = async () => {
        setIsSyncing(true);
        try {
            await uploadToDropbox();
            addToast('Data lokal berhasil diunggah ke Dropbox.', 'success');
            getDropboxSpaceUsage().then(setDropboxUsage);
        } catch (error: any) {
            const msg = error instanceof Error ? error.message : 'Gagal upload ke cloud.';
            addToast(`${msg}`, 'error');
        } finally {
            setIsSyncing(false);
        }
    };

    const handleDownloadFromCloud = async () => {
        showConfirm({
            title: "Download dari Cloud",
            content: "Peringatan: Data lokal saat ini akan DITIMPA dengan data dari Dropbox. Lanjutkan?",
            confirmVariant: 'danger',
            confirmLabel: 'Download & Timpa',
            onConfirm: async () => {
                setIsSyncing(true);
                try {
                    await downloadFromDropbox();
                    addToast('Data berhasil dipulihkan dari Dropbox. Memuat ulang...', 'success');
                    setTimeout(() => window.location.reload(), 1500);
                } catch (error: any) {
                    const msg = error instanceof Error ? error.message : 'Gagal download dari cloud.';
                    addToast(`${msg}`, 'error');
                    setIsSyncing(false);
                }
            }
        });
    };

    // --- Pairing Logic ---
    const handleGeneratePairingCode = () => {
        if (!dropboxAppKey || !dropboxAppSecret) {
            addToast('Konfigurasi App Key dan Secret belum lengkap.', 'error');
            return;
        }

        const token = getDropboxToken();

        try {
            const payload = {
                k: dropboxAppKey,
                s: dropboxAppSecret,
                t: token || ''
            };
            const json = JSON.stringify(payload);
            const code = btoa(json);
            setGeneratedPairingCode(code);
            setShowPairingHost(true);
        } catch (e: any) {
            addToast('Gagal membuat kode pairing.', 'error');
        }
    };

    const handleCopyPairingCode = () => {
        navigator.clipboard.writeText(generatedPairingCode);
        addToast('Kode Pairing disalin!', 'success');
    };

    const processPairingCode = async (code: string) => {
        try {
            const json = atob(code.trim());
            const data = JSON.parse(json);
            
            if (data.k && data.s) {
                setDropboxAppKey(data.k);
                setDropboxAppSecret(data.s);
                saveDropboxConfig(data.k, data.s);

                if (data.t) {
                    saveDropboxToken(data.t);
                    setIsDropboxConnected(true);
                    
                    addToast('Berhasil terhubung ke Dropbox (Instant Auth).', 'success');
                    
                    showConfirm({
                        title: "Sinkronisasi Data",
                        content: "Perangkat terhubung! Apakah Anda ingin mengunduh data dari Cloud sekarang?",
                        confirmVariant: 'primary',
                        confirmLabel: 'Unduh Data',
                        onConfirm: async () => {
                            setIsSyncing(true);
                            try {
                                await downloadFromDropbox();
                                addToast('Data berhasil dipulihkan. Memuat ulang...', 'success');
                                setTimeout(() => window.location.reload(), 1500);
                            } catch (e: any) {
                                addToast('Gagal mengunduh data.', 'error');
                                setIsSyncing(false);
                            }
                        }
                    });
                } else {
                    sessionStorage.setItem('soalgenius_auto_restore', '1');
                    addToast('Konfigurasi diterapkan! Silakan klik "Dapatkan Kode" untuk melanjutkan.', 'success');
                    document.getElementById('auth-section')?.scrollIntoView({ behavior: 'smooth' });
                }

                setIsScanning(false);
            } else {
                throw new Error('Format kode salah');
            }
        } catch (e: any) {
            addToast('Kode pairing tidak valid.', 'error');
        }
    };

    const handleApplyPairingCode = () => {
        if (!inputPairingCode.trim()) return;
        processPairingCode(inputPairingCode);
    };

    // --- QR Scanner Logic ---
    const stopScanner = () => {
        if (scannerRef.current) {
            scannerRef.current.clear().catch((error: any) => {
                console.error("Failed to clear scanner", error);
            });
            scannerRef.current = null;
        }
        setIsScanning(false);
    };

    const onScanSuccess = (decodedText: any) => {
        stopScanner();
        const text = typeof decodedText === 'string' ? decodedText : String(decodedText);
        processPairingCode(text);
    };

    const onScanFailure = () => {};

    const startScanner = () => {
        setIsScanning(true);
        setTimeout(async () => {
            if (!document.getElementById('reader')) return;
            
            try {
                const { Html5QrcodeScanner } = await import('html5-qrcode');
                if (Html5QrcodeScanner) {
                    const scanner = new Html5QrcodeScanner(
                        "reader",
                        { fps: 10, qrbox: { width: 250, height: 250 } },
                        false
                    );
                    scannerRef.current = scanner;
                    scanner.render(onScanSuccess, onScanFailure);
                } else {
                    addToast('Pustaka scanner tidak tersedia.', 'error');
                    setIsScanning(false);
                }
            } catch (e: any) {
                console.error("Scanner init error", e);
                addToast('Gagal inisialisasi kamera.', 'error');
                setIsScanning(false);
            }
        }, 100);
    };

    // --- Storage Handlers ---
    const handleDeleteExam = (examId: string, title: string) => {
        showConfirm({
            title: 'Hapus Data Ujian',
            content: `Yakin ingin menghapus data "${title}" secara permanen?`,
            confirmVariant: 'danger',
            confirmLabel: 'Hapus',
            onConfirm: async () => {
                try {
                    await deleteExam(examId);
                    addToast('Data dihapus.', 'success');
                    loadStorageData();
                } catch (e: any) {
                    addToast('Gagal menghapus data.', 'error');
                }
            }
        });
    };

    const handleBulkDelete = () => {
        showConfirm({
            title: 'Hapus Banyak Data',
            content: `Yakin ingin menghapus ${selectedExamIds.size} ujian yang dipilih?`,
            confirmVariant: 'danger',
            confirmLabel: 'Hapus Semua',
            onConfirm: async () => {
                try {
                    await Promise.all(Array.from(selectedExamIds).map((id: string) => deleteExam(id)));
                    addToast(`${selectedExamIds.size} data dihapus.`, 'success');
                    setSelectedExamIds(new Set<string>());
                    loadStorageData();
                } catch (e: any) {
                    addToast('Gagal menghapus beberapa data.', 'error');
                }
            }
        });
    };

    const handleBulkBackup = useCallback(() => {
        const selectedExams = examList.filter(e => selectedExamIds.has(e.id));
        if (selectedExams.length === 0) return;

        const backupPayload = {
            source: 'SoalGeniusDB',
            appName: 'SoalGenius',
            version: 4,
            createdAt: new Date().toISOString(),
            data: { exams: selectedExams }
        };

        const blob = new Blob([JSON.stringify(backupPayload, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        a.download = `soalgenius_bulk_backup_${timestamp}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        addToast(`${selectedExams.length} data berhasil diunduh (JSON).`, 'success');
        setSelectedExamIds(new Set<string>());
    }, [examList, selectedExamIds, addToast]);

    const handleBulkExportFiles = useCallback(async (format: 'docx' | 'html') => {
        const selectedExams = examList.filter(e => selectedExamIds.has(e.id));
        if (selectedExams.length === 0) return;

        if (selectedExams.length > 5) {
             const ok = window.confirm(`Anda akan mengunduh ${selectedExams.length} file terpisah. Browser mungkin meminta izin untuk mengunduh banyak file. Lanjutkan?`);
             if (!ok) return;
        }

        addToast(`Mulai mengunduh ${selectedExams.length} dokumen...`, 'info');

        for (let i = 0; i < selectedExams.length; i++) {
            await handleExportExam(selectedExams[i], format, true);
            if (i < selectedExams.length - 1) {
                await new Promise<void>(resolve => setTimeout(() => resolve(), 500));
            }
        }
        
        addToast(`Selesai mengunduh ${selectedExams.length} dokumen.`, 'success');
        setSelectedExamIds(new Set<string>());
        showDonationPrompt();
    }, [examList, selectedExamIds, addToast, handleExportExam, showDonationPrompt]);

    const toggleSelection = (id: string) => {
        setSelectedExamIds(prev => {
            const newSet = new Set<string>(prev);
            newSet.has(id) ? newSet.delete(id) : newSet.add(id);
            return newSet;
        });
    };

    const toggleSelectAll = () => {
        if (selectedExamIds.size === filteredExamList.length) {
            setSelectedExamIds(new Set<string>());
        } else {
            setSelectedExamIds(new Set(filteredExamList.map(e => e.id)));
        }
    };

    const filteredExamList = examList.filter(exam => 
        storageSearchTerm === '' || 
        exam.title.toLowerCase().includes(storageSearchTerm.toLowerCase()) ||
        exam.subject.toLowerCase().includes(storageSearchTerm.toLowerCase())
    );

    if (!settings) {
        return (
            <div className="mx-auto w-full max-w-5xl flex items-center justify-center p-12 app-surface rounded-[var(--radius-card)]">
                <div className="flex items-center gap-3 text-xs sm:text-sm text-[var(--text-secondary)]">
                    <div className="w-5 h-5 border-2 border-[var(--bg-accent)] border-t-transparent rounded-full animate-spin"></div>
                    <span>Memuat preferensi pengaturan...</span>
                </div>
            </div>
        );
    }

    const tabs: { id: SettingsTab; label: string; sublabel: string; icon: React.ElementType }[] = [
        { id: 'template', label: 'Preset Gaya', sublabel: 'Layout & tema naskah instan', icon: PaletteIcon },
        { id: 'general', label: 'Tampilan & Offline', sublabel: 'Mode tema & cache browser', icon: SettingsIcon },
        { id: 'header', label: 'Kop Surat', sublabel: 'Identitas sekolah & logo naskah', icon: CardTextIcon },
        { id: 'format', label: 'Kertas & Tipografi', sublabel: 'Ukuran kertas, font & spasi', icon: PrinterIcon },
        { id: 'ai', label: 'AI', sublabel: 'Penyedia model & integrasi API', icon: StarsIcon },
        { id: 'cloud', label: 'Sinkronisasi Cloud', sublabel: 'Cloudflare R2+D1, WebDAV & Dropbox', icon: CloudCheckIcon },
        { id: 'storage', label: 'Manajemen Data', sublabel: 'Backup, restore & arsip', icon: HddIcon },
    ];

    const getPresetIconElement = (id: string) => {
        switch (id) {
            case 'kemendikbud': return <MortarboardIcon className="text-xl text-blue-600 dark:text-blue-400" />;
            case 'madrasah': return <MoonStarsIcon className="text-xl text-emerald-600 dark:text-emerald-400" />;
            case 'cambridge': return <GlobeIcon className="text-xl text-purple-600 dark:text-purple-400" />;
            case 'minimal': return <TreeIcon className="text-xl text-emerald-600 dark:text-emerald-400" />;
            default: return <BuildingIcon className="text-xl text-slate-600 dark:text-slate-400" />;
        }
    };

    const handleApplyPreset = (presetId: TemplatePresetMeta['id']) => {
        updateSettings(s => applyPresetToSettings(s, presetId, { updateHeaderLines: presetIncludeHeader }));
        addToast(`Preset "${TEMPLATE_PRESETS.find(p => p.id === presetId)?.name}" berhasil diterapkan!`, 'success');
    };

    const storagePercent = storageUsage ? Math.min(100, (storageUsage.usage / storageUsage.quota) * 100) : 0;
    const dropboxPercent = dropboxUsage ? Math.min(100, (dropboxUsage.used / dropboxUsage.allocation.allocated) * 100) : 0;

    return (
        <div className="w-full flex flex-col space-y-5 pb-8 animate-fade-in">
            <input type="file" ref={restoreInputRef} onChange={handleFileRestore} className="hidden" accept="application/json" />

            {/* QR Scanner Modal */}
            {isScanning && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
                    <div className="app-surface w-full max-w-sm rounded-[var(--radius-card)] p-4 shadow-2xl border border-[var(--border-primary)]">
                        <div className="flex justify-between items-center mb-3">
                            <h3 className="font-bold text-xs sm:text-sm text-[var(--text-primary)] flex items-center gap-2">
                                <ScanIcon className="text-base text-purple-600" />
                                <span>Pindai QR Code Pairing</span>
                            </h3>
                            <button onClick={stopScanner} className="p-1 rounded-[var(--radius-control)] hover:bg-[var(--bg-hover)] text-[var(--text-muted)] hover:text-red-500 transition-colors">
                                <CloseIcon className="text-sm" />
                            </button>
                        </div>
                        <div id="reader" className="w-full rounded-[var(--radius-control)] overflow-hidden"></div>
                        <p className="text-[11px] text-center text-[var(--text-secondary)] mt-3">Arahkan kamera ke QR Code di perangkat utama (Menu Cloud).</p>
                    </div>
                </div>
            )}

            {/* Header Area with Title & Action Button */}
            <div className="app-surface p-4 sm:p-5 rounded-[var(--radius-card)] space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-[var(--radius-control)] bg-[var(--bg-tertiary)] border border-[var(--border-primary)] text-[11px] font-bold text-[var(--text-accent)] mb-1">
                            <i className="bi bi-sliders text-xs"></i>
                            <span>Konfigurasi & Personalisasi Sistem</span>
                        </div>
                        <h2 className="text-xl sm:text-2xl font-extrabold text-[var(--text-primary)] tracking-tight">
                            Pengaturan SoalGenius
                        </h2>
                        <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
                            Kustomisasi preset naskah, kop sekolah, ukuran kertas & tipografi, integrasi AI, hingga sinkronisasi cloud.
                        </p>
                    </div>

                    {/* Quick Save Header Button */}
                    <div className="flex items-center gap-2 flex-shrink-0">
                        <button
                            onClick={handleSave}
                            disabled={isSaving}
                            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-[var(--radius-control)] bg-[var(--bg-accent)] hover:bg-[var(--bg-accent-hover)] text-[var(--text-on-accent)] transition-all shadow-xs disabled:opacity-60"
                        >
                            {isSaving ? (
                                <>
                                    <div className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin"></div>
                                    <span>Menyimpan...</span>
                                </>
                            ) : (
                                <>
                                    <CheckIcon className="text-base" />
                                    <span>Simpan Pengaturan</span>
                                </>
                            )}
                        </button>
                    </div>
                </div>

                {/* Hint Notice */}
                <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-[var(--radius-control)] bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs">
                    <InfoIcon className="text-base flex-shrink-0 text-amber-600 dark:text-amber-400" />
                    <span className="leading-snug">
                        <strong>Pengingat:</strong> Jangan lupa klik tombol <strong>"Simpan Pengaturan"</strong> di atas setelah mengubah konfigurasi agar seluruh preferensi tersimpan permanen.
                    </span>
                </div>

                {/* Unified Smooth Horizontal Scrollable Tab Navigation */}
                <div className="app-tab-shell p-1 w-full overflow-x-auto no-scrollbar">
                    <div className="flex items-stretch gap-1 min-w-max xl:min-w-0 xl:w-full xl:grid xl:grid-cols-7">
                        {tabs.map((tab) => {
                            const Icon = tab.icon;
                            const isActive = activeTab === tab.id;
                            return (
                                <button
                                    key={tab.id}
                                    onClick={() => setActiveTab(tab.id)}
                                    className={`app-tab-button flex flex-col items-start justify-center gap-0.5 px-3.5 py-2 text-xs font-semibold text-left transition-all flex-shrink-0 ${
                                        isActive ? 'app-tab-button-active' : ''
                                    }`}
                                >
                                    <div className="flex items-center gap-1.5 w-full">
                                        <Icon className={`text-sm flex-shrink-0 ${isActive ? 'text-white' : 'text-current'}`} />
                                        <span className="truncate font-bold leading-tight">{tab.label}</span>
                                    </div>
                                    <div className={`text-[10px] truncate w-full ${isActive ? 'text-white/80' : 'text-[var(--text-muted)]'}`}>
                                        {tab.sublabel}
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                </div>
            </div>

            {/* Main Content Area */}
            <div className="space-y-6">
                {/* 1. PRESET TEMPLATE TAB */}
                {activeTab === 'template' && (
                    <div className="space-y-6 animate-fade-in">
                        <div className="app-surface p-4 sm:p-5 rounded-[var(--radius-card)] space-y-5">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border-primary)] pb-3">
                                <div>
                                    <h3 className="text-base sm:text-lg font-bold text-[var(--text-primary)] flex items-center gap-2">
                                        <PaletteIcon className="text-blue-600 dark:text-blue-400" />
                                        <span>Preset Tata Letak & Gaya Visual Ujian</span>
                                    </h3>
                                    <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
                                        Pilih preset 1-klik untuk otomatis menyesuaikan tipografi, font Arab/Latin, header, pembatas, dan format stimulus.
                                    </p>
                                </div>
                                <div className="flex items-center gap-2 flex-shrink-0">
                                    <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer bg-[var(--bg-tertiary)] px-3 py-1.5 rounded-[var(--radius-control)] border border-[var(--border-primary)] hover:border-[var(--border-secondary)] transition-all">
                                        <input
                                            type="checkbox"
                                            checked={presetIncludeHeader}
                                            onChange={(e) => setPresetIncludeHeader(e.target.checked)}
                                            className="rounded border-[var(--border-secondary)] text-[var(--bg-accent)] focus:ring-[var(--bg-accent)] w-4 h-4 cursor-pointer"
                                        />
                                        <span>Terapkan juga teks Kop contoh</span>
                                    </label>
                                </div>
                            </div>

                            {/* Preset Cards Grid */}
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4">
                                {TEMPLATE_PRESETS.map((preset) => {
                                    const isCurrent = settings.templatePreset === preset.id;
                                    return (
                                        <div
                                            key={preset.id}
                                            className={`p-4 sm:p-4.5 rounded-[var(--radius-card)] border transition-all flex flex-col justify-between group shadow-xs ${
                                                isCurrent
                                                    ? 'border-[var(--bg-accent)] bg-blue-50/40 dark:bg-blue-950/20 shadow-sm ring-1 ring-[var(--bg-accent)]'
                                                    : 'border-[var(--border-primary)] bg-[var(--bg-secondary)] hover:border-[var(--border-secondary)]'
                                            }`}
                                        >
                                            <div>
                                                <div className="flex items-start justify-between gap-2 mb-2">
                                                    <div className="flex items-center gap-2.5">
                                                        <div className="w-10 h-10 rounded-[var(--radius-control)] bg-[var(--bg-tertiary)] border border-[var(--border-primary)] flex items-center justify-center flex-shrink-0">
                                                            {getPresetIconElement(preset.id)}
                                                        </div>
                                                        <div>
                                                            <h4 className="font-bold text-xs sm:text-sm text-[var(--text-primary)] leading-tight">
                                                                {preset.name}
                                                            </h4>
                                                            <p className="text-[11px] text-[var(--text-secondary)]">{preset.subtitle}</p>
                                                        </div>
                                                    </div>
                                                    {isCurrent && (
                                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[var(--radius-control)] text-[10px] font-bold bg-[var(--bg-accent)] text-[var(--text-on-accent)] shadow-xs">
                                                            <CheckIcon />
                                                            <span>Aktif</span>
                                                        </span>
                                                    )}
                                                </div>

                                                <div className="my-2">
                                                    <span className={`inline-block px-2 py-0.5 text-[11px] font-semibold rounded-[var(--radius-control)] ${preset.tagColor}`}>
                                                        {preset.tag}
                                                    </span>
                                                </div>

                                                <p className="text-xs text-[var(--text-secondary)] leading-relaxed mb-3">
                                                    {preset.description}
                                                </p>

                                                <div className="space-y-1 mb-4 pt-2 border-t border-[var(--border-primary)]">
                                                    {preset.highlights.map((h, i) => (
                                                        <div key={i} className="flex items-start gap-1.5 text-[11px] text-[var(--text-secondary)]">
                                                            <span className="text-[var(--text-accent)] font-bold">•</span>
                                                            <span>{h}</span>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>

                                            <button
                                                onClick={() => handleApplyPreset(preset.id)}
                                                disabled={isCurrent && !presetIncludeHeader}
                                                className={`w-full py-2 px-3 rounded-[var(--radius-control)] text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                                                    isCurrent && !presetIncludeHeader
                                                        ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300 cursor-default font-bold'
                                                        : 'bg-[var(--bg-tertiary)] hover:bg-[var(--bg-accent)] text-[var(--text-primary)] hover:text-[var(--text-on-accent)] border border-[var(--border-secondary)] shadow-xs'
                                                }`}
                                            >
                                                {isCurrent && !presetIncludeHeader ? (
                                                    <>
                                                        <CheckIcon />
                                                        <span>Template Sedang Digunakan</span>
                                                    </>
                                                ) : (
                                                    <>
                                                        <SparklesIcon />
                                                        <span>{isCurrent ? `Perbarui Kop ${preset.name}` : `Terapkan Gaya ${preset.name}`}</span>
                                                    </>
                                                )}
                                            </button>
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Fine-Tuning Granular Controls Card */}
                            <div className="border-t border-[var(--border-primary)] pt-5 space-y-4">
                                <h4 className="text-xs sm:text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
                                    <SettingsIcon className="text-slate-500" />
                                    <span>Penyesuaian Elemen Visual Khusus</span>
                                </h4>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {/* Madrasah Toggles */}
                                    <div className="p-4 rounded-[var(--radius-card)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] space-y-3">
                                        <h5 className="font-semibold text-xs text-[var(--text-primary)] uppercase tracking-wider flex items-center gap-1.5">
                                            <MoonStarsIcon className="text-emerald-600" />
                                            <span>Fitur Madrasah & Keagamaan</span>
                                        </h5>

                                        <label className="flex items-start gap-2.5 cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={settings.showBasmalah ?? (settings.templatePreset === 'madrasah')}
                                                onChange={(e) => updateSettings(s => ({ ...s, showBasmalah: e.target.checked }))}
                                                className="mt-0.5 rounded border-[var(--border-secondary)] text-emerald-600 focus:ring-emerald-500 w-4 h-4 cursor-pointer"
                                            />
                                            <div>
                                                <span className="text-xs font-semibold text-[var(--text-primary)]">Teks Basmalah di Awal Ujian</span>
                                                <p className="text-[11px] text-[var(--text-secondary)]">Menampilkan kaligrafi Basmalah sebelum butir soal nomor 1.</p>
                                            </div>
                                        </label>

                                        <label className="flex items-start gap-2.5 cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={settings.showHamdalah ?? (settings.templatePreset === 'madrasah')}
                                                onChange={(e) => updateSettings(s => ({ ...s, showHamdalah: e.target.checked }))}
                                                className="mt-0.5 rounded border-[var(--border-secondary)] text-emerald-600 focus:ring-emerald-500 w-4 h-4 cursor-pointer"
                                            />
                                            <div>
                                                <span className="text-xs font-semibold text-[var(--text-primary)]">Teks Hamdalah di Akhir Ujian</span>
                                                <p className="text-[11px] text-[var(--text-secondary)]">Menampilkan kalimat syukur di penutup lembar soal terakhir.</p>
                                            </div>
                                        </label>

                                        <div className="pt-1">
                                            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                                                Penomoran Pilihan Ganda Arab
                                            </label>
                                            <select
                                                value={settings.arabicOptionStyle ?? (settings.templatePreset === 'madrasah' ? 'hijaiyah' : 'latin')}
                                                onChange={(e) => updateSettings(s => ({ ...s, arabicOptionStyle: e.target.value as 'latin' | 'hijaiyah' }))}
                                                className="w-full p-2 text-xs border border-[var(--border-secondary)] rounded-[var(--radius-control)] bg-[var(--bg-primary)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--bg-accent)]"
                                            >
                                                <option value="latin">Latin Baku (A, B, C, D, E)</option>
                                                <option value="hijaiyah">Hijaiyah / Arab Pegon (أ, ب, ج, د, هـ)</option>
                                            </select>
                                        </div>
                                    </div>

                                    {/* Stimulus & Layout Toggles */}
                                    <div className="p-4 rounded-[var(--radius-card)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] space-y-3">
                                        <h5 className="font-semibold text-xs text-[var(--text-primary)] uppercase tracking-wider flex items-center gap-1.5">
                                            <GlobeIcon className="text-purple-600" />
                                            <span>Format Soal & Stimulus</span>
                                        </h5>

                                        <label className="flex items-start gap-2.5 cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={settings.showPointsBadge ?? (settings.templatePreset === 'cambridge')}
                                                onChange={(e) => updateSettings(s => ({ ...s, showPointsBadge: e.target.checked }))}
                                                className="mt-0.5 rounded border-[var(--border-secondary)] text-purple-600 focus:ring-purple-500 w-4 h-4 cursor-pointer"
                                            />
                                            <div>
                                                <span className="text-xs font-semibold text-[var(--text-primary)]">Badge Alokasi Poin / Marks</span>
                                                <p className="text-[11px] text-[var(--text-secondary)]">Menampilkan bobot nilai [marks] di samping nomor soal (gaya Cambridge).</p>
                                            </div>
                                        </label>

                                        <div>
                                            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                                                Gaya Identitas Siswa / Header
                                            </label>
                                            <select
                                                value={settings.headerStyle ?? (settings.templatePreset || 'standard')}
                                                onChange={(e) => updateSettings(s => ({ ...s, headerStyle: e.target.value as any }))}
                                                className="w-full p-2 text-xs border border-[var(--border-secondary)] rounded-[var(--radius-control)] bg-[var(--bg-primary)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--bg-accent)]"
                                            >
                                                <option value="standard">Standar Dinas (Tabel + Kotak Nilai)</option>
                                                <option value="kemendikbud">Kurikulum Merdeka (Kartu Modern)</option>
                                                <option value="madrasah">Madrasah / Kemenag (Arab Ready)</option>
                                                <option value="cambridge">Cambridge (Candidate & Centre Box)</option>
                                                <option value="minimal">Eco-Compact (1 Baris Hemat Kertas)</option>
                                            </select>
                                        </div>

                                        <div>
                                            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                                                Gaya Kotak Stimulus / Wacana Literasi
                                            </label>
                                            <select
                                                value={settings.stimulusStyle ?? (settings.templatePreset === 'kemendikbud' ? 'modern_card' : settings.templatePreset === 'minimal' ? 'minimal' : 'bordered')}
                                                onChange={(e) => updateSettings(s => ({ ...s, stimulusStyle: e.target.value as any }))}
                                                className="w-full p-2 text-xs border border-[var(--border-secondary)] rounded-[var(--radius-control)] bg-[var(--bg-primary)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--bg-accent)]"
                                            >
                                                <option value="modern_card">Modern Callout Card (Kurikulum Merdeka)</option>
                                                <option value="bordered">Bordered Box (Kotak Garis Utuh Klasik)</option>
                                                <option value="minimal">Minimalist Line (Garis Pembatas Putus-putus)</option>
                                            </select>
                                        </div>

                                        <div>
                                            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                                                Gaya Garis Pembatas Kop Surat
                                            </label>
                                            <select
                                                value={settings.dividerStyle ?? (settings.templatePreset === 'kemendikbud' ? 'modern' : settings.templatePreset === 'cambridge' || settings.templatePreset === 'minimal' ? 'solid' : 'double')}
                                                onChange={(e) => updateSettings(s => ({ ...s, dividerStyle: e.target.value as any }))}
                                                className="w-full p-2 text-xs border border-[var(--border-secondary)] rounded-[var(--radius-control)] bg-[var(--bg-primary)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--bg-accent)]"
                                            >
                                                <option value="modern">Garis Modern Gradasi Halus</option>
                                                <option value="double">Garis Ganda Dinas Tebal-Tipis (Double Rule)</option>
                                                <option value="solid">Garis Tunggal Tegas (Single Solid)</option>
                                                <option value="dashed">Garis Putus-Putus (Dashed)</option>
                                                <option value="none">Tanpa Garis Pembatas</option>
                                            </select>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* 2. GENERAL / TAMPILAN & OFFLINE TAB */}
                {activeTab === 'general' && (
                    <div className="space-y-6 animate-fade-in">
                        {/* Theme Mode Card */}
                        <div className="app-surface p-4 sm:p-5 rounded-[var(--radius-card)] space-y-4">
                            <div className="border-b border-[var(--border-primary)] pb-3">
                                <h3 className="text-base sm:text-lg font-bold text-[var(--text-primary)] flex items-center gap-2">
                                    <SettingsIcon className="text-blue-600 dark:text-blue-400" />
                                    <span>Tampilan & Tema Aplikasi</span>
                                </h3>
                                <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
                                    Sesuaikan tema antarmuka sesuai kenyamanan visual saat menyusun naskah ujian.
                                </p>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                                <button
                                    type="button"
                                    onClick={() => setTheme('system')}
                                    className={`flex items-center justify-between p-2.5 sm:px-3.5 sm:py-3 rounded-[var(--radius-control)] border text-left transition-all ${
                                        theme === 'system'
                                            ? 'border-[var(--bg-accent)] bg-blue-50/70 dark:bg-blue-950/30 shadow-xs ring-1 ring-[var(--bg-accent)]'
                                            : 'border-[var(--border-primary)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] hover:border-[var(--border-secondary)]'
                                    }`}
                                >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                                            theme === 'system'
                                                ? 'bg-blue-600 text-white shadow-xs'
                                                : 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300 border border-blue-200 dark:border-blue-800'
                                        }`}>
                                            <i className="bi bi-display text-sm font-bold"></i>
                                        </div>
                                        <div className="flex items-center gap-1.5 min-w-0">
                                            <span className="text-xs sm:text-sm font-bold text-[var(--text-primary)] truncate">
                                                Otomatis
                                            </span>
                                            {theme === 'system' && (
                                                <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded bg-[var(--bg-tertiary)] text-[var(--text-secondary)] border border-[var(--border-primary)]">
                                                    {resolvedTheme === 'dark' ? 'Gelap' : 'Terang'}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                    {theme === 'system' && (
                                        <span className="w-5 h-5 rounded-full bg-[var(--bg-accent)] text-white flex items-center justify-center text-xs shrink-0 ml-2">
                                            <CheckIcon />
                                        </span>
                                    )}
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setTheme('light')}
                                    className={`flex items-center justify-between p-2.5 sm:px-3.5 sm:py-3 rounded-[var(--radius-control)] border text-left transition-all ${
                                        theme === 'light'
                                            ? 'border-[var(--bg-accent)] bg-blue-50/70 dark:bg-blue-950/30 shadow-xs ring-1 ring-[var(--bg-accent)]'
                                            : 'border-[var(--border-primary)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] hover:border-[var(--border-secondary)]'
                                    }`}
                                >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                                            theme === 'light'
                                                ? 'bg-amber-500 text-white shadow-xs'
                                                : 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                                        }`}>
                                            <i className="bi bi-sun-fill text-sm"></i>
                                        </div>
                                        <span className="text-xs sm:text-sm font-bold text-[var(--text-primary)] truncate">
                                            Mode Terang
                                        </span>
                                    </div>
                                    {theme === 'light' && (
                                        <span className="w-5 h-5 rounded-full bg-[var(--bg-accent)] text-white flex items-center justify-center text-xs shrink-0 ml-2">
                                            <CheckIcon />
                                        </span>
                                    )}
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setTheme('dark')}
                                    className={`flex items-center justify-between p-2.5 sm:px-3.5 sm:py-3 rounded-[var(--radius-control)] border text-left transition-all ${
                                        theme === 'dark'
                                            ? 'border-[var(--bg-accent)] bg-blue-50/70 dark:bg-blue-950/30 shadow-xs ring-1 ring-[var(--bg-accent)]'
                                            : 'border-[var(--border-primary)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] hover:border-[var(--border-secondary)]'
                                    }`}
                                >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                                            theme === 'dark'
                                                ? 'bg-indigo-600 text-white shadow-xs'
                                                : 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800'
                                        }`}>
                                            <i className="bi bi-moon-stars-fill text-sm"></i>
                                        </div>
                                        <span className="text-xs sm:text-sm font-bold text-[var(--text-primary)] truncate">
                                            Mode Gelap
                                        </span>
                                    </div>
                                    {theme === 'dark' && (
                                        <span className="w-5 h-5 rounded-full bg-[var(--bg-accent)] text-white flex items-center justify-center text-xs shrink-0 ml-2">
                                            <CheckIcon />
                                        </span>
                                    )}
                                </button>
                            </div>
                        </div>

                        {/* Offline Mode, PWA Cache & Auto-Update Section */}
                        <div className="app-surface p-4 sm:p-5 rounded-[var(--radius-card)] space-y-4">
                            <div className="border-b border-[var(--border-primary)] pb-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                                <div>
                                    <h3 className="text-base sm:text-lg font-bold text-[var(--text-primary)] flex items-center gap-2">
                                        <ShieldCheckIcon className="text-emerald-600 dark:text-emerald-400" />
                                        <span>Mode Offline & Pembaruan Otomatis (PWA)</span>
                                    </h3>
                                    <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
                                        SoalGenius memperbarui cache PWA secara otomatis setiap kali versi baru dirilis, bahkan bagi aplikasi yang sudah terinstal.
                                    </p>
                                </div>
                                <span className="self-start sm:self-center text-[11px] font-mono font-bold px-2.5 py-1 rounded-[var(--radius-control)] bg-[var(--bg-secondary)] border border-[var(--border-primary)] text-[var(--text-secondary)]">
                                    {BUILD_VERSION ? `Build ${BUILD_VERSION}` : 'Mode Dev'}
                                </span>
                            </div>

                            <div className="space-y-4">
                                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 p-4 rounded-[var(--radius-card)] border border-[var(--border-primary)] bg-[var(--bg-secondary)]">
                                    <div className="space-y-1.5">
                                        <span className="text-xs font-semibold text-[var(--text-secondary)]">Status Kesiapan Cache Offline:</span>
                                        <div>
                                            <div className={`inline-flex items-center gap-2 rounded-[var(--radius-control)] px-3 py-1 text-xs font-bold ${
                                                offlineStatus === 'ready'
                                                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                                                    : offlineStatus === 'checking'
                                                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                                                        : 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                                            }`}>
                                                {offlineStatus === 'ready' ? <CheckIcon /> : <InfoIcon />}
                                                <span>
                                                    {offlineStatus === 'ready'
                                                        ? 'Aplikasi 100% Siap Digunakan Tanpa Internet'
                                                        : offlineStatus === 'checking'
                                                            ? 'Memeriksa status cache browser...'
                                                            : 'Library offline belum lengkap tersimpan'}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex flex-col sm:flex-row gap-2">
                                        <button
                                            onClick={handleCheckAppUpdate}
                                            disabled={isCheckingAppUpdate}
                                            className="flex items-center justify-center gap-2 px-3.5 py-2 text-xs sm:text-sm rounded-[var(--radius-control)] font-semibold border border-[var(--border-secondary)] bg-[var(--bg-primary)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] disabled:opacity-60 transition-all"
                                        >
                                            {isCheckingAppUpdate ? (
                                                <>
                                                    <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin"></div>
                                                    <span>Memeriksa...</span>
                                                </>
                                            ) : (
                                                <>
                                                    <RedoIcon />
                                                    <span>Periksa Pembaruan</span>
                                                </>
                                            )}
                                        </button>
                                        <button
                                            onClick={handleRefreshOfflineCache}
                                            disabled={isRefreshingOfflineCache}
                                            className="flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm rounded-[var(--radius-control)] font-semibold shadow-xs whitespace-nowrap bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-60 disabled:cursor-not-allowed transition-all"
                                        >
                                            {isRefreshingOfflineCache ? (
                                                <>
                                                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                                                    <span>Mengunduh Library...</span>
                                                </>
                                            ) : (
                                                <>
                                                    <CloudDownloadIcon />
                                                    <span>Unduh Library Offline</span>
                                                </>
                                            )}
                                        </button>
                                    </div>
                                </div>

                                <div className="p-4 rounded-[var(--radius-card)] bg-[var(--bg-secondary)] border border-[var(--border-primary)] text-xs sm:text-sm text-[var(--text-secondary)] space-y-2">
                                    <div className="flex items-start gap-3">
                                        <div className="w-8 h-8 rounded-[var(--radius-control)] bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-300 border border-blue-200 dark:border-blue-800 flex items-center justify-center flex-shrink-0">
                                            <InfoIcon className="text-base" />
                                        </div>
                                        <div className="space-y-1">
                                            <p className="font-bold text-[var(--text-primary)]">Mekanisme Pembaruan Otomatis & Mode Offline</p>
                                            <p className="leading-relaxed">
                                                1. <strong>Auto-Update PWA:</strong> Saat perangkat terhubung ke internet dan aplikasi dibuka/aktif kembali, SoalGenius otomatis mengunduh pembaruan Service Worker tanpa cache lama dan membersihkan cache versi usang.
                                            </p>
                                            <p className="leading-relaxed">
                                                2. <strong>Cache Offline Penuh:</strong> Klik <strong>Unduh Library Offline</strong> saat online agar seluruh aset (editor, rumus KaTeX, ikon, dan mesin DOCX/PDF) siap dipakai tanpa internet.
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* 3. HEADER / KOP SURAT TAB */}
                {activeTab === 'header' && (
                    <div className="space-y-6 animate-fade-in">
                        <div className="app-surface p-4 sm:p-5 rounded-[var(--radius-card)] space-y-5">
                            <div className="border-b border-[var(--border-primary)] pb-3">
                                <h3 className="text-base sm:text-lg font-bold text-[var(--text-primary)] flex items-center gap-2">
                                    <CardTextIcon className="text-blue-600 dark:text-blue-400" />
                                    <span>Identitas Sekolah & Kop Surat Naskah</span>
                                </h3>
                                <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
                                    Atur susunan teks kop lembaga, kementerian/dinas, nama madrasah/sekolah, dan logo naskah ujian.
                                </p>
                            </div>
                            
                            {/* Lines Editor */}
                            <div className="space-y-3">
                                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                                    Baris Teks Kop (Atas ke Bawah)
                                </label>

                                <div className="space-y-2.5">
                                    {settings.examHeaderLines.map((line, idx) => (
                                        <div key={line.id} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-3 border border-[var(--border-primary)] rounded-[var(--radius-control)] bg-[var(--bg-secondary)] shadow-xs">
                                            <div className="w-6 h-6 rounded-[var(--radius-control)] bg-[var(--bg-tertiary)] border border-[var(--border-primary)] text-[11px] font-bold text-[var(--text-secondary)] flex items-center justify-center flex-shrink-0">
                                                {idx + 1}
                                            </div>
                                            <input 
                                                type="text" 
                                                value={line.text} 
                                                onChange={(e) => handleHeaderChange(line.id, e.target.value)} 
                                                placeholder={`Contoh: PEMERINTAH DAERAH PROVINSI...`} 
                                                className="flex-grow px-3 py-2 text-xs sm:text-sm border border-[var(--border-secondary)] rounded-[var(--radius-control)] bg-[var(--bg-primary)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--bg-accent)]" 
                                            />
                                            <div className="flex items-center gap-2 justify-between sm:justify-start">
                                                <div className="flex items-center gap-1.5">
                                                    <span className="text-[11px] text-[var(--text-muted)] font-semibold">Ukuran:</span>
                                                    <select 
                                                        value={line.sizeMode || 'auto'} 
                                                        onChange={(e) => updateSettings(s => ({...s, examHeaderLines: s.examHeaderLines.map(l => l.id === line.id ? {...l, sizeMode: e.target.value as 'auto'|'fixed'} : l)}))} 
                                                        className="text-xs px-2 py-1.5 border border-[var(--border-secondary)] rounded-[var(--radius-control)] bg-[var(--bg-primary)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--bg-accent)]"
                                                    >
                                                        <option value="auto">Auto (Dinamis)</option>
                                                        <option value="fixed">Fixed (Manual)</option>
                                                    </select>
                                                </div>
                                                {line.sizeMode === 'fixed' && (
                                                    <div className="flex items-center gap-1">
                                                        <input 
                                                            type="number" min={6} max={24} step={0.5} 
                                                            value={line.sizePt ?? 12} 
                                                            onChange={(e) => updateSettings(s => ({...s, examHeaderLines: s.examHeaderLines.map(l => l.id === line.id ? {...l, sizePt: parseFloat(e.target.value) || 12} : l)}))} 
                                                            className="w-14 text-xs p-1.5 border border-[var(--border-secondary)] rounded-[var(--radius-control)] bg-[var(--bg-primary)] text-center text-[var(--text-primary)] font-mono" 
                                                        />
                                                        <span className="text-[11px] text-[var(--text-muted)]">pt</span>
                                                    </div>
                                                )}
                                                <button 
                                                    onClick={() => removeHeaderLine(line.id)} 
                                                    disabled={settings.examHeaderLines.length <= 1}
                                                    className="p-1.5 rounded-[var(--radius-control)] hover:bg-red-50 dark:hover:bg-red-950/30 text-[var(--text-muted)] hover:text-red-600 disabled:opacity-30 disabled:hover:text-[var(--text-muted)] transition-colors" 
                                                    title="Hapus Baris"
                                                >
                                                    <TrashIcon className="text-sm" />
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                <button 
                                    onClick={addHeaderLine} 
                                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-[var(--radius-control)] bg-[var(--bg-tertiary)] hover:bg-[var(--bg-hover)] text-[var(--text-accent)] border border-[var(--border-secondary)] transition-all shadow-xs"
                                >
                                    <PlusIcon className="text-sm" />
                                    <span>Tambah Baris Teks Kop</span>
                                </button>
                            </div>

                            {/* Quick Font Kop Surat Selector */}
                            <div className="border-t border-[var(--border-primary)] pt-4 space-y-3">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                    <div>
                                        <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                                            Font Khusus Kop Surat (Opsional)
                                        </label>
                                        <p className="text-[11px] text-[var(--text-muted)]">
                                            Gunakan font berbeda antara Kop Surat dan naskah soal, atau ikuti font utama.
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setActiveTab('format')}
                                        className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline self-start sm:self-auto"
                                    >
                                        Lihat Semua Font & Pratinjau Lengkap →
                                    </button>
                                </div>
                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 items-start">
                                    <select
                                        value={settings.headerFontFamily && settings.headerFontFamily !== 'inherit' ? normalizeFontId(settings.headerFontFamily) : 'inherit'}
                                        onChange={(e) => updateSettings(s => ({ ...s, headerFontFamily: e.target.value }))}
                                        className="w-full p-2.5 text-xs sm:text-sm border border-[var(--border-secondary)] rounded-[var(--radius-control)] bg-[var(--bg-primary)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--bg-accent)]"
                                    >
                                        <option value="inherit">Ikuti Font Naskah Soal ({getFontOption(settings.fontFamily).label})</option>
                                        <optgroup label="Serif Resmi & Mirip MS Word">
                                            {getSerifFontOptions().map(f => (
                                                <option key={f.id} value={f.id}>{f.label}</option>
                                            ))}
                                        </optgroup>
                                        <optgroup label="Sans-Serif Modern & Mirip MS Office">
                                            {getSansFontOptions().map(f => (
                                                <option key={f.id} value={f.id}>{f.label}</option>
                                            ))}
                                        </optgroup>
                                        <optgroup label="Monospace / Informatika">
                                            {getMonoFontOptions().map(f => (
                                                <option key={f.id} value={f.id}>{f.label}</option>
                                            ))}
                                        </optgroup>
                                        <optgroup label="Font Arab (Kop Madrasah / RTL)">
                                            {getArabicFontOptions().map(f => (
                                                <option key={f.id} value={f.id}>{f.label}</option>
                                            ))}
                                        </optgroup>
                                    </select>

                                    <div
                                        className="px-3.5 py-2.5 rounded-[var(--radius-control)] border border-slate-200 bg-white text-slate-900 text-center shadow-xs"
                                        style={{ fontFamily: getCssFontStack(getEffectiveHeaderFontId(settings), getEffectiveArabicFontId(settings)) }}
                                    >
                                        {(settings.examHeaderLines.slice(0, 2)).map((l) => (
                                            <p key={l.id} className="text-xs font-bold uppercase leading-tight truncate">
                                                {l.text || 'CONTOH BARIS KOP SURAT'}
                                            </p>
                                        ))}
                                        <span className="block text-[10px] font-sans font-normal text-slate-500 mt-1">
                                            Font Kop Aktif: <strong>{getFontOption(getEffectiveHeaderFontId(settings)).id}</strong>
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* Logos Upload Grid */}
                            <div className="border-t border-[var(--border-primary)] pt-4">
                                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-3">
                                    Logo Lembaga & Sekolah
                                </label>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    {[0, 1].map((index) => (
                                        <div key={index} className="space-y-2">
                                            <div className="flex items-center justify-between">
                                                <span className="text-xs font-semibold text-[var(--text-primary)]">
                                                    {index === 0 ? 'Logo Kiri (Misal: Lambang Pemda/Kemenag)' : 'Logo Kanan (Misal: Logo Sekolah/Madrasah)'}
                                                </span>
                                            </div>
                                            <div className="border-2 border-dashed border-[var(--border-secondary)] hover:border-[var(--bg-accent)] rounded-[var(--radius-card)] p-4 flex flex-col items-center justify-center min-h-[130px] bg-[var(--bg-secondary)] relative group transition-all">
                                                {settings.logos[index] ? (
                                                    <div className="flex flex-col items-center gap-2">
                                                        <img src={settings.logos[index]!} alt="Logo Preview" className="max-h-20 max-w-[140px] object-contain rounded" />
                                                        <button 
                                                            type="button"
                                                            onClick={(e) => { e.stopPropagation(); handleLogoRemove(index as 0 | 1); }} 
                                                            className="absolute top-2 right-2 p-1.5 bg-red-100 text-red-600 dark:bg-red-900/40 dark:text-red-300 rounded-full hover:bg-red-200 transition-colors shadow-xs"
                                                            title="Hapus Logo"
                                                        >
                                                            <TrashIcon className="text-xs" />
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <div className="text-center space-y-1">
                                                        <div className="w-8 h-8 rounded-full bg-[var(--bg-tertiary)] border border-[var(--border-primary)] text-[var(--text-muted)] mx-auto flex items-center justify-center">
                                                            <CardTextIcon className="text-sm" />
                                                        </div>
                                                        <span className="text-xs text-[var(--text-muted)] block">Belum ada logo terunggah</span>
                                                        <span className="text-[10px] text-[var(--text-secondary)] font-medium block">Klik untuk memilih berkas gambar (Maks. 1MB)</span>
                                                    </div>
                                                )}
                                                <input 
                                                    type="file" 
                                                    accept="image/*" 
                                                    onChange={(e) => handleLogoUpload(e, index as 0 | 1)} 
                                                    className="absolute inset-0 opacity-0 cursor-pointer" 
                                                />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* 4. FORMAT / KERTAS & TIPOGRAFI TAB */}
                {activeTab === 'format' && (
                    <div className="space-y-6 animate-fade-in">
                        <div className="app-surface p-4 sm:p-5 rounded-[var(--radius-card)] space-y-5">
                            <div className="border-b border-[var(--border-primary)] pb-3">
                                <h3 className="text-base sm:text-lg font-bold text-[var(--text-primary)] flex items-center gap-2">
                                    <PrinterIcon className="text-blue-600 dark:text-blue-400" />
                                    <span>Format Kertas, Tipografi & Margin</span>
                                </h3>
                                <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
                                    Sesuaikan dimensi cetak, jenis huruf, spasi naskah, dan margin presisi milimeter.
                                </p>
                            </div>
                            
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                <div className="space-y-1.5">
                                    <label className="block text-xs font-semibold text-[var(--text-secondary)]">Ukuran Kertas Standar</label>
                                    <select 
                                        value={settings.paperSize} 
                                        onChange={(e) => updateSettings(s => ({...s, paperSize: e.target.value as Settings['paperSize']}))} 
                                        className="w-full p-2.5 text-xs sm:text-sm border border-[var(--border-secondary)] rounded-[var(--radius-control)] bg-[var(--bg-primary)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--bg-accent)]"
                                    >
                                        <option value="A4">A4 (210 × 297 mm) — Standar Nasional</option>
                                        <option value="F4">F4 / Folio (215 × 330 mm) — Sekolah Indonesia</option>
                                        <option value="Legal">Legal (216 × 356 mm) — Panjang Ekstra</option>
                                        <option value="Letter">Letter (216 × 279 mm) — Internasional</option>
                                    </select>
                                </div>
                                <div className="space-y-1.5">
                                    <label className="block text-xs font-semibold text-[var(--text-secondary)]">Ukuran Font Dasar (pt)</label>
                                    <div className="flex items-center gap-2">
                                        <input 
                                            type="number" min="8" max="24" step="0.5" 
                                            value={settings.fontSize} 
                                            onChange={(e) => updateSettings(s => ({...s, fontSize: Number(e.target.value)}))} 
                                            className="w-full p-2.5 text-xs sm:text-sm border border-[var(--border-secondary)] rounded-[var(--radius-control)] bg-[var(--bg-primary)] text-[var(--text-primary)] font-mono focus:outline-none focus:border-[var(--bg-accent)]" 
                                        />
                                        <span className="text-xs text-[var(--text-muted)] font-semibold">pt</span>
                                    </div>
                                </div>
                                <div className="space-y-1.5">
                                    <label className="block text-xs font-semibold text-[var(--text-secondary)]">Kerapatan Spasi Baris</label>
                                    <div className="flex items-center gap-2">
                                        <input 
                                            type="number" min="1" max="3" step="0.05" 
                                            value={settings.lineSpacing} 
                                            onChange={(e) => updateSettings(s => ({...s, lineSpacing: Number(e.target.value)}))} 
                                            className="w-full p-2.5 text-xs sm:text-sm border border-[var(--border-secondary)] rounded-[var(--radius-control)] bg-[var(--bg-primary)] text-[var(--text-primary)] font-mono focus:outline-none focus:border-[var(--bg-accent)]" 
                                        />
                                        <span className="text-xs text-[var(--text-muted)] font-semibold">×</span>
                                    </div>
                                </div>
                            </div>

                            {/* Pengaturan Font Lanjutan (Kop, Soal, & Arab) */}
                            <div className="border-t border-[var(--border-primary)] pt-4 space-y-4">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                        <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                                            Pengaturan Font Lanjutan (Google Fonts & Padanan Microsoft Office)
                                        </label>
                                        <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                                            Atur jenis huruf terpisah untuk Kop Surat, Naskah Soal, dan Teks Arab. Ekspor Word otomatis memetakan font ke padanan MS Office.
                                        </p>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                                    {/* 1. Font Kop Surat */}
                                    <div className="p-3.5 rounded-[var(--radius-card)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] space-y-2">
                                        <div className="flex items-center justify-between gap-2">
                                            <label className="text-xs font-bold text-[var(--text-primary)]">
                                                1. Font Kop Surat
                                            </label>
                                            {settings.headerFontFamily && settings.headerFontFamily !== 'inherit' && (
                                                <button
                                                    type="button"
                                                    onClick={() => updateSettings(s => ({ ...s, headerFontFamily: 'inherit' }))}
                                                    className="text-[10px] font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                                                >
                                                    Samakan dgn Soal
                                                </button>
                                            )}
                                        </div>
                                        <select
                                            value={settings.headerFontFamily && settings.headerFontFamily !== 'inherit' ? normalizeFontId(settings.headerFontFamily) : 'inherit'}
                                            onChange={(e) => updateSettings(s => ({ ...s, headerFontFamily: e.target.value }))}
                                            className="w-full p-2 text-xs border border-[var(--border-secondary)] rounded-[var(--radius-control)] bg-[var(--bg-primary)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--bg-accent)]"
                                        >
                                            <option value="inherit">Sama dengan Font Naskah Soal ({getFontOption(settings.fontFamily).id})</option>
                                            <optgroup label="Serif Resmi & Mirip MS Word">
                                                {getSerifFontOptions().map(f => (
                                                    <option key={f.id} value={f.id}>{f.label}</option>
                                                ))}
                                            </optgroup>
                                            <optgroup label="Sans-Serif Modern & Mirip MS Office">
                                                {getSansFontOptions().map(f => (
                                                    <option key={f.id} value={f.id}>{f.label}</option>
                                                ))}
                                            </optgroup>
                                            <optgroup label="Monospace / Informatika">
                                                {getMonoFontOptions().map(f => (
                                                    <option key={f.id} value={f.id}>{f.label}</option>
                                                ))}
                                            </optgroup>
                                            <optgroup label="Font Arab (Kop Madrasah / RTL)">
                                                {getArabicFontOptions().map(f => (
                                                    <option key={f.id} value={f.id}>{f.label}</option>
                                                ))}
                                            </optgroup>
                                        </select>
                                        {(() => {
                                            const opt = getFontOption(getEffectiveHeaderFontId(settings));
                                            return (
                                                <div className="text-[11px] text-[var(--text-secondary)] space-y-1">
                                                    <p className="leading-snug">{opt.description}</p>
                                                    <span className="inline-block text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--bg-tertiary)] border border-[var(--border-primary)] text-[var(--text-muted)]">
                                                        DOCX Word: {opt.docxFont}
                                                    </span>
                                                </div>
                                            );
                                        })()}
                                    </div>

                                    {/* 2. Font Naskah & Soal */}
                                    <div className="p-3.5 rounded-[var(--radius-card)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] space-y-2">
                                        <label className="block text-xs font-bold text-[var(--text-primary)]">
                                            2. Font Naskah &amp; Butir Soal
                                        </label>
                                        <select
                                            value={normalizeFontId(settings.fontFamily)}
                                            onChange={(e) => updateSettings(s => ({ ...s, fontFamily: e.target.value }))}
                                            className="w-full p-2 text-xs border border-[var(--border-secondary)] rounded-[var(--radius-control)] bg-[var(--bg-primary)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--bg-accent)]"
                                        >
                                            <optgroup label="Serif Resmi & Mirip MS Word">
                                                {getSerifFontOptions().map(f => (
                                                    <option key={f.id} value={f.id}>{f.label}</option>
                                                ))}
                                            </optgroup>
                                            <optgroup label="Sans-Serif Modern & Mirip MS Office">
                                                {getSansFontOptions().map(f => (
                                                    <option key={f.id} value={f.id}>{f.label}</option>
                                                ))}
                                            </optgroup>
                                            <optgroup label="Monospace / Informatika">
                                                {getMonoFontOptions().map(f => (
                                                    <option key={f.id} value={f.id}>{f.label}</option>
                                                ))}
                                            </optgroup>
                                            <optgroup label="Font Arab (Naskah Full Arab / RTL)">
                                                {getArabicFontOptions().map(f => (
                                                    <option key={f.id} value={f.id}>{f.label}</option>
                                                ))}
                                            </optgroup>
                                        </select>
                                        {(() => {
                                            const opt = getFontOption(settings.fontFamily);
                                            return (
                                                <div className="text-[11px] text-[var(--text-secondary)] space-y-1">
                                                    <p className="leading-snug">{opt.description}</p>
                                                    <span className="inline-block text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--bg-tertiary)] border border-[var(--border-primary)] text-[var(--text-muted)]">
                                                        DOCX Word: {opt.docxFont}
                                                    </span>
                                                </div>
                                            );
                                        })()}
                                    </div>

                                    {/* 3. Font Teks Arab / Basmalah / Hijaiyah */}
                                    <div className="p-3.5 rounded-[var(--radius-card)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] space-y-2">
                                        <label className="block text-xs font-bold text-[var(--text-primary)]">
                                            3. Font Teks Arab, Basmalah &amp; Hijaiyah
                                        </label>
                                        <select
                                            value={normalizeFontId(settings.arabicFontFamily || 'Amiri')}
                                            onChange={(e) => updateSettings(s => ({ ...s, arabicFontFamily: e.target.value }))}
                                            className="w-full p-2 text-xs border border-[var(--border-secondary)] rounded-[var(--radius-control)] bg-[var(--bg-primary)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--bg-accent)]"
                                        >
                                            <optgroup label="Koleksi Font Arab Google Fonts">
                                                {getArabicFontOptions().map(f => (
                                                    <option key={f.id} value={f.id}>{f.label}</option>
                                                ))}
                                            </optgroup>
                                        </select>
                                        {(() => {
                                            const opt = getFontOption(getEffectiveArabicFontId(settings));
                                            return (
                                                <div className="text-[11px] text-[var(--text-secondary)] space-y-1">
                                                    <p className="leading-snug">{opt.description}</p>
                                                    <span className="inline-block text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--bg-tertiary)] border border-[var(--border-primary)] text-[var(--text-muted)]">
                                                        Otomatis untuk Basmalah, ayat &amp; huruf Hijaiyah
                                                    </span>
                                                </div>
                                            );
                                        })()}
                                    </div>
                                </div>

                                {/* Live Typography Specimen Card */}
                                <div className="rounded-[var(--radius-card)] border border-slate-300 dark:border-slate-700 bg-white text-slate-900 p-4 sm:p-5 shadow-xs space-y-3">
                                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
                                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                                            <EyeIcon className="text-blue-600" />
                                            <span>Pratinjau Langsung Tipografi Kertas Ujian</span>
                                        </span>
                                        <div className="flex flex-wrap gap-1.5 text-[10px] font-mono text-slate-600">
                                            <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200">
                                                Kop: {getFontOption(getEffectiveHeaderFontId(settings)).id}
                                            </span>
                                            <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200">
                                                Soal: {getFontOption(settings.fontFamily).id} ({settings.fontSize}pt)
                                            </span>
                                            <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800">
                                                Arab: {getFontOption(getEffectiveArabicFontId(settings)).id}
                                            </span>
                                        </div>
                                    </div>

                                    {/* Sample Header / Kop */}
                                    <div
                                        className="text-center pb-2.5 border-b-2 border-slate-900"
                                        style={{ fontFamily: getCssFontStack(getEffectiveHeaderFontId(settings), getEffectiveArabicFontId(settings)) }}
                                    >
                                        {(settings.examHeaderLines.slice(0, 3)).map((line) => (
                                            <p key={line.id} className="text-xs sm:text-sm font-bold uppercase leading-tight tracking-wide">
                                                {line.text || 'PEMERINTAH DAERAH / KEMENTERIAN AGAMA'}
                                            </p>
                                        ))}
                                    </div>

                                    {/* Sample Basmalah */}
                                    <div
                                        dir="rtl"
                                        className="text-center text-lg sm:text-xl text-slate-900 py-1"
                                        style={{ fontFamily: getCssFontStack(getEffectiveArabicFontId(settings)) }}
                                    >
                                        بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
                                    </div>

                                    {/* Sample Question & Bilingual Arabic Snippet */}
                                    <div
                                        className="space-y-1.5 text-slate-900"
                                        style={{
                                            fontFamily: getCssFontStack(settings.fontFamily, getEffectiveArabicFontId(settings)),
                                            fontSize: `${Math.min(Math.max(settings.fontSize || 12, 10), 16)}pt`,
                                            lineHeight: settings.lineSpacing || 1.15,
                                        }}
                                    >
                                        <p className="font-normal">
                                            <strong>1.</strong> Perhatikan firman Allah SWT dalam surah Al-Ikhlas ayat 1 berikut:{' '}
                                            <span dir="rtl" className="inline-block px-1">قُلْ هُوَ اللَّهُ أَحَدٌ</span>. Hukum bacaan tajwid pada lafaz tersebut dan nilai dari <em>2x + 5 = 15</em> adalah...
                                        </p>
                                        <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 pl-4 text-[0.95em]">
                                            <span>a. Qalqalah Kubra &amp; x = 5</span>
                                            <span>b. Idgham Bighunnah &amp; x = 10</span>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="border-t border-[var(--border-primary)] pt-4 space-y-3">
                                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                                    Batas Margin Halaman (Milimeter)
                                </label>
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                    <div className="p-3 rounded-[var(--radius-control)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] space-y-1">
                                        <label className="text-[11px] font-semibold text-[var(--text-muted)] uppercase">Margin Atas</label>
                                        <div className="flex items-center gap-1.5">
                                            <input type="number" name="top" value={settings.margins.top} onChange={handleMarginChange} className="w-full p-1.5 text-xs font-mono border border-[var(--border-secondary)] rounded bg-[var(--bg-primary)] text-[var(--text-primary)]" />
                                            <span className="text-[11px] text-[var(--text-muted)]">mm</span>
                                        </div>
                                    </div>
                                    <div className="p-3 rounded-[var(--radius-control)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] space-y-1">
                                        <label className="text-[11px] font-semibold text-[var(--text-muted)] uppercase">Margin Bawah</label>
                                        <div className="flex items-center gap-1.5">
                                            <input type="number" name="bottom" value={settings.margins.bottom} onChange={handleMarginChange} className="w-full p-1.5 text-xs font-mono border border-[var(--border-secondary)] rounded bg-[var(--bg-primary)] text-[var(--text-primary)]" />
                                            <span className="text-[11px] text-[var(--text-muted)]">mm</span>
                                        </div>
                                    </div>
                                    <div className="p-3 rounded-[var(--radius-control)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] space-y-1">
                                        <label className="text-[11px] font-semibold text-[var(--text-muted)] uppercase">Margin Kiri</label>
                                        <div className="flex items-center gap-1.5">
                                            <input type="number" name="left" value={settings.margins.left} onChange={handleMarginChange} className="w-full p-1.5 text-xs font-mono border border-[var(--border-secondary)] rounded bg-[var(--bg-primary)] text-[var(--text-primary)]" />
                                            <span className="text-[11px] text-[var(--text-muted)]">mm</span>
                                        </div>
                                    </div>
                                    <div className="p-3 rounded-[var(--radius-control)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] space-y-1">
                                        <label className="text-[11px] font-semibold text-[var(--text-muted)] uppercase">Margin Kanan</label>
                                        <div className="flex items-center gap-1.5">
                                            <input type="number" name="right" value={settings.margins.right} onChange={handleMarginChange} className="w-full p-1.5 text-xs font-mono border border-[var(--border-secondary)] rounded bg-[var(--bg-primary)] text-[var(--text-primary)]" />
                                            <span className="text-[11px] text-[var(--text-muted)]">mm</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* 5. AI TAB */}
                {activeTab === 'ai' && (
                    <div className="space-y-6 animate-fade-in">
                        <div className="app-surface p-4 sm:p-5 rounded-[var(--radius-card)] space-y-6">
                            <div className="border-b border-[var(--border-primary)] pb-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <h3 className="text-base sm:text-lg font-bold text-[var(--text-primary)] flex items-center gap-2">
                                        <StarsIcon className="text-purple-600 dark:text-purple-400" />
                                        <span>Kecerdasan Buatan (AI)</span>
                                    </h3>
                                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300">
                                        OpenRouter &bull; Gemini &bull; Pollinations
                                    </span>
                                </div>
                                <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
                                    Atur penyedia AI default dan konfigurasi API key untuk pembuatan butir soal otomatis di editor.
                                </p>
                            </div>

                            {/* SECTION 0: PILIHAN PENYEDIA AI DEFAULT */}
                            <div className="p-4 sm:p-5 rounded-[var(--radius-card)] bg-gradient-to-br from-purple-500/5 via-indigo-500/5 to-blue-500/5 border border-purple-200/80 dark:border-purple-850 space-y-3.5">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                    <div>
                                        <h4 className="text-sm sm:text-base font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                                            <StarsIcon className="text-purple-600 dark:text-purple-400" />
                                            <span>Penyedia AI Default (Otomatis Aktif)</span>
                                        </h4>
                                        <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                                            AI ini akan langsung dipilih saat Anda membuka modal generator soal di lembar kerja editor.
                                        </p>
                                    </div>
                                    <div className="inline-flex items-center gap-1.5 text-xs px-3 py-1 rounded-full bg-[var(--bg-primary)] border border-[var(--border-primary)] text-[var(--text-primary)] shadow-2xs self-start sm:self-center">
                                        <span className="text-[var(--text-muted)]">Default saat ini:</span>
                                        <span className="font-bold text-purple-600 dark:text-purple-400">
                                            {defaultAiProvider === 'pollinations' ? 'Pollinations.ai' : defaultAiProvider === 'openrouter' ? 'OpenRouter' : 'Google Gemini'}
                                        </span>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                                    {/* Option 1: Pollinations */}
                                    <div 
                                        onClick={() => {
                                            setDefaultAiProvider('pollinations');
                                            saveDefaultAiProvider('pollinations');
                                            addToast('AI Default diubah ke Pollinations.ai (Gratis)', 'success');
                                        }}
                                        className={`cursor-pointer p-3.5 rounded-[var(--radius-control)] border transition-all flex flex-col justify-between ${defaultAiProvider === 'pollinations' ? 'bg-[var(--bg-primary)] border-emerald-500 ring-2 ring-emerald-500/20 shadow-sm' : 'bg-[var(--bg-primary)] border-[var(--border-secondary)] hover:border-emerald-300'}`}
                                    >
                                        <div className="space-y-1.5">
                                            <div className="flex items-center justify-between">
                                                <span className="text-xs sm:text-sm font-bold text-emerald-700 dark:text-emerald-400">Pollinations.ai</span>
                                                <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300 uppercase tracking-wider">Gratis</span>
                                            </div>
                                            <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                                                Bisa langsung dipakai tanpa akun atau kunci API. Paling praktis dan cepat.
                                            </p>
                                        </div>
                                        <div className="pt-3 mt-2 border-t border-[var(--border-primary)] flex items-center justify-between text-[11px]">
                                            <span className="text-[var(--text-muted)]">Status:</span>
                                            {defaultAiProvider === 'pollinations' ? (
                                                <span className="font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                                                    <CheckIcon className="text-xs" /> Default Aktif
                                                </span>
                                            ) : (
                                                <span className="text-[var(--text-muted)] hover:text-[var(--text-primary)] font-medium">Jadikan Default</span>
                                            )}
                                        </div>
                                    </div>

                                    {/* Option 2: OpenRouter */}
                                    <div 
                                        onClick={() => {
                                            setDefaultAiProvider('openrouter');
                                            saveDefaultAiProvider('openrouter');
                                            addToast('AI Default diubah ke OpenRouter', 'success');
                                        }}
                                        className={`cursor-pointer p-3.5 rounded-[var(--radius-control)] border transition-all flex flex-col justify-between ${defaultAiProvider === 'openrouter' ? 'bg-[var(--bg-primary)] border-indigo-500 ring-2 ring-indigo-500/20 shadow-sm' : 'bg-[var(--bg-primary)] border-[var(--border-secondary)] hover:border-indigo-300'}`}
                                    >
                                        <div className="space-y-1.5">
                                            <div className="flex items-center justify-between">
                                                <span className="text-xs sm:text-sm font-bold text-indigo-700 dark:text-indigo-400">OpenRouter</span>
                                                <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-indigo-100 dark:bg-indigo-900/50 text-indigo-800 dark:text-indigo-300 uppercase tracking-wider">BYOK</span>
                                            </div>
                                            <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                                                Ratusan model AI (Llama 3.3, DeepSeek R1, Gemini 2.0 Free, Qwen) via API Key OpenRouter.
                                            </p>
                                        </div>
                                        <div className="pt-3 mt-2 border-t border-[var(--border-primary)] flex items-center justify-between text-[11px]">
                                            <span className="text-[var(--text-muted)]">Status:</span>
                                            {defaultAiProvider === 'openrouter' ? (
                                                <span className="font-bold text-indigo-600 dark:text-indigo-400 flex items-center gap-1">
                                                    <CheckIcon className="text-xs" /> Default Aktif
                                                </span>
                                            ) : (
                                                <span className="text-[var(--text-muted)] hover:text-[var(--text-primary)] font-medium">Jadikan Default</span>
                                            )}
                                        </div>
                                    </div>

                                    {/* Option 3: Google Gemini */}
                                    <div 
                                        onClick={() => {
                                            setDefaultAiProvider('gemini');
                                            saveDefaultAiProvider('gemini');
                                            addToast('AI Default diubah ke Google Gemini', 'success');
                                        }}
                                        className={`cursor-pointer p-3.5 rounded-[var(--radius-control)] border transition-all flex flex-col justify-between ${defaultAiProvider === 'gemini' ? 'bg-[var(--bg-primary)] border-purple-500 ring-2 ring-purple-500/20 shadow-sm' : 'bg-[var(--bg-primary)] border-[var(--border-secondary)] hover:border-purple-300'}`}
                                    >
                                        <div className="space-y-1.5">
                                            <div className="flex items-center justify-between">
                                                <span className="text-xs sm:text-sm font-bold text-purple-700 dark:text-purple-400">Google Gemini</span>
                                                <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-purple-100 dark:bg-purple-900/50 text-purple-800 dark:text-purple-300 uppercase tracking-wider">AI Studio</span>
                                            </div>
                                            <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                                                Model Gemini 2.5 Flash resmi dari Google AI Studio dengan latensi minimal.
                                            </p>
                                        </div>
                                        <div className="pt-3 mt-2 border-t border-[var(--border-primary)] flex items-center justify-between text-[11px]">
                                            <span className="text-[var(--text-muted)]">Status:</span>
                                            {defaultAiProvider === 'gemini' ? (
                                                <span className="font-bold text-purple-600 dark:text-purple-400 flex items-center gap-1">
                                                    <CheckIcon className="text-xs" /> Default Aktif
                                                </span>
                                            ) : (
                                                <span className="text-[var(--text-muted)] hover:text-[var(--text-primary)] font-medium">Jadikan Default</span>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* SECTION 1: OPENROUTER (BYOK & FREE/PAID MODELS) */}
                            <div className="p-4 sm:p-5 rounded-[var(--radius-card)] bg-indigo-50/40 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-800/80 space-y-4">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-indigo-100 dark:border-indigo-900/40 pb-3">
                                    <div className="space-y-0.5">
                                        <div className="flex items-center gap-2">
                                            <h4 className="text-sm sm:text-base font-bold text-indigo-950 dark:text-indigo-100 flex items-center gap-1.5">
                                                <RobotIcon className="text-indigo-600 dark:text-indigo-400" />
                                                <span>OpenRouter AI (BYOK - Bring Your Own Key)</span>
                                            </h4>
                                            <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300">
                                                Banyak Opsi Gratis
                                            </span>
                                        </div>
                                        <p className="text-xs text-[var(--text-secondary)]">
                                            Akses ratusan model AI terkemuka (Llama 3.3, DeepSeek R1, Gemini 2.0 Flash Free, Qwen, Mistral, GPT-4o, Claude) melalui satu API tunggal.
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setIsModelModalOpen(true)}
                                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[var(--radius-control)] bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-all shadow-xs flex-shrink-0"
                                    >
                                        <i className="bi bi-grid-fill"></i>
                                        <span>Lihat List Model OpenRouter</span>
                                    </button>
                                </div>

                                {/* Active Model Card */}
                                <div className="p-3 bg-[var(--bg-primary)] rounded-[var(--radius-control)] border border-indigo-200 dark:border-indigo-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div className="space-y-1">
                                        <span className="text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">
                                            Model OpenRouter Terpilih:
                                        </span>
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <code className="px-2.5 py-1 rounded bg-[var(--bg-muted)] border border-[var(--border-secondary)] font-mono font-bold text-xs sm:text-sm text-indigo-600 dark:text-indigo-400">
                                                {openRouterModel}
                                            </code>
                                            {openRouterModel.includes(':free') ? (
                                                <span className="text-[10px] font-extrabold bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300 px-2 py-0.5 rounded-full uppercase">
                                                    100% GRATIS
                                                </span>
                                            ) : (
                                                <span className="text-[10px] font-medium bg-gray-100 dark:bg-gray-800 text-[var(--text-secondary)] px-2 py-0.5 rounded-full">
                                                    Model Berbayar
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setIsModelModalOpen(true)}
                                        className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline font-bold self-start sm:self-center"
                                    >
                                        Ganti Model &rarr;
                                    </button>
                                </div>

                                {/* API Key Input */}
                                <div className="space-y-2">
                                    <label className="block text-xs font-bold text-[var(--text-primary)]">
                                        OpenRouter API Key (sk-or-v1-...)
                                    </label>
                                    <div className="relative">
                                        <input 
                                            type={showOpenRouterApiKey ? "text" : "password"} 
                                            value={openRouterApiKey} 
                                            onChange={(e) => setOpenRouterApiKey(e.target.value)} 
                                            placeholder="Tempel kunci OpenRouter (misal: sk-or-v1-xxxxxxxxxxxxxxxxx)"
                                            className="w-full pr-10 px-3 py-2 text-xs sm:text-sm border border-[var(--border-secondary)] rounded-[var(--radius-control)] bg-[var(--bg-primary)] text-[var(--text-primary)] font-mono focus:outline-none focus:border-indigo-500"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowOpenRouterApiKey(!showOpenRouterApiKey)}
                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] p-1 text-sm"
                                            title={showOpenRouterApiKey ? "Sembunyikan" : "Tampilkan"}
                                        >
                                            <EyeIcon />
                                        </button>
                                    </div>

                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 pt-1 text-[11px] text-[var(--text-muted)]">
                                        <span>Kunci disimpan lokal di browser. Model dengan akhiran <code>:free</code> tidak memotong saldo kredit.</span>
                                        <a 
                                            href="https://openrouter.ai/keys" 
                                            target="_blank" 
                                            rel="noopener noreferrer" 
                                            className="font-bold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1"
                                        >
                                            <span>Buat API Key di openrouter.ai</span>
                                            <i className="bi bi-box-arrow-up-right text-[9px]"></i>
                                        </a>
                                    </div>
                                </div>
                            </div>

                            {/* SECTION 2: GOOGLE GEMINI API */}
                            <div className="p-4 sm:p-5 rounded-[var(--radius-card)] bg-purple-50/40 dark:bg-purple-950/20 border border-purple-200 dark:border-purple-800/80 space-y-4">
                                <div className="space-y-1 border-b border-purple-100 dark:border-purple-900/40 pb-3">
                                    <div className="flex items-center gap-2">
                                        <h4 className="text-sm sm:text-base font-bold text-purple-950 dark:text-purple-100 flex items-center gap-1.5">
                                            <StarsIcon className="text-purple-600 dark:text-purple-400" />
                                            <span>Google Gemini API Key</span>
                                        </h4>
                                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-900/50 text-purple-700 dark:text-purple-300">
                                            AI Studio
                                        </span>
                                    </div>
                                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                                        Gunakan model Gemini 2.5 Flash dari Google AI Studio untuk latensi minimal dan akurasi tinggi.
                                    </p>
                                </div>
                                
                                <div className="space-y-2">
                                    <label className="block text-xs font-bold text-[var(--text-primary)]">
                                        Kunci API Gemini (AI Studio Key)
                                    </label>
                                    <div className="relative">
                                        <input 
                                            type={showApiKey ? "text" : "password"} 
                                            value={geminiApiKey} 
                                            onChange={(e) => setGeminiApiKey(e.target.value)} 
                                            placeholder="Tempel API Key di sini (misal: AIzaSy...)"
                                            className="w-full pr-10 px-3 py-2 text-xs sm:text-sm border border-[var(--border-secondary)] rounded-[var(--radius-control)] bg-[var(--bg-primary)] text-[var(--text-primary)] font-mono focus:outline-none focus:border-purple-500"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowApiKey(!showApiKey)}
                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] p-1 text-sm"
                                            title={showApiKey ? "Sembunyikan" : "Tampilkan"}
                                        >
                                            <EyeIcon />
                                        </button>
                                    </div>
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 pt-1 text-[11px] text-[var(--text-muted)]">
                                        <span>Kunci ini disimpan aman di penyimpanan lokal browser Anda.</span>
                                        <a 
                                            href="https://aistudio.google.com/app/apikey" 
                                            target="_blank" 
                                            rel="noopener noreferrer" 
                                            className="font-bold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
                                        >
                                            <span>Dapatkan API Key Gratis di Google AI Studio</span>
                                            <i className="bi bi-box-arrow-up-right text-[9px]"></i>
                                        </a>
                                    </div>
                                </div>
                            </div>

                            {/* SECTION 3: POLLINATIONS (DEFAULT GRATIS) */}
                            <div className="p-4 rounded-[var(--radius-card)] bg-emerald-50/40 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/80 flex items-start gap-3">
                                <div className="w-8 h-8 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center flex-shrink-0 mt-0.5">
                                    <CheckIcon className="text-base" />
                                </div>
                                <div className="space-y-1 text-xs">
                                    <h4 className="font-bold text-emerald-900 dark:text-emerald-200">
                                        Pollinations AI (Gratis Otomatis Tanpa Kunci)
                                    </h4>
                                    <p className="text-[var(--text-secondary)] leading-relaxed">
                                        Tersedia langsung sebagai fallback tanpa memerlukan pendaftaran atau API Key. Sangat cocok jika Anda ingin segera membuat naskah soal tanpa konfigurasi apapun.
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* 6. CLOUD SYNC TAB (Cloudflare R2+D1, WebDAV, Dropbox) */}
                {activeTab === 'cloud' && (
                    <div className="space-y-5 animate-fade-in">
                        {/* Provider Selector Bar */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <button
                                type="button"
                                onClick={() => setCloudProviderTab('cloudflare')}
                                className={`flex items-center justify-between gap-3 p-3.5 rounded-[var(--radius-card)] border text-left transition-all ${
                                    cloudProviderTab === 'cloudflare'
                                        ? 'border-orange-500 bg-orange-50/70 dark:bg-orange-950/30 shadow-xs'
                                        : 'border-[var(--border-primary)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)]'
                                }`}
                            >
                                <div className="flex items-center gap-2.5 min-w-0">
                                    <div className={`w-9 h-9 rounded-[var(--radius-control)] flex items-center justify-center flex-shrink-0 ${
                                        cloudProviderTab === 'cloudflare'
                                            ? 'bg-orange-500 text-white'
                                            : 'bg-[var(--bg-tertiary)] text-orange-600 dark:text-orange-400'
                                    }`}>
                                        <LightningIcon className="text-base" />
                                    </div>
                                    <div className="min-w-0">
                                        <div className="font-bold text-xs sm:text-sm text-[var(--text-primary)] truncate">Cloudflare R2 + D1</div>
                                        <div className="text-[10px] text-[var(--text-secondary)] truncate">Sinkronisasi Realtime</div>
                                    </div>
                                </div>
                                {isCfConnected && (
                                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold flex-shrink-0">
                                        Aktif
                                    </span>
                                )}
                            </button>

                            <button
                                type="button"
                                onClick={() => setCloudProviderTab('webdav')}
                                className={`flex items-center justify-between gap-3 p-3.5 rounded-[var(--radius-card)] border text-left transition-all ${
                                    cloudProviderTab === 'webdav'
                                        ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/30 shadow-xs'
                                        : 'border-[var(--border-primary)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)]'
                                }`}
                            >
                                <div className="flex items-center gap-2.5 min-w-0">
                                    <div className={`w-9 h-9 rounded-[var(--radius-control)] flex items-center justify-center flex-shrink-0 ${
                                        cloudProviderTab === 'webdav'
                                            ? 'bg-indigo-600 text-white'
                                            : 'bg-[var(--bg-tertiary)] text-indigo-600 dark:text-indigo-400'
                                    }`}>
                                        <ServerIcon className="text-base" />
                                    </div>
                                    <div className="min-w-0">
                                        <div className="font-bold text-xs sm:text-sm text-[var(--text-primary)] truncate">WebDAV</div>
                                        <div className="text-[10px] text-[var(--text-secondary)] truncate">Nextcloud / OwnCloud / NAS</div>
                                    </div>
                                </div>
                                {isWebdavConnected && (
                                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold flex-shrink-0">
                                        Aktif
                                    </span>
                                )}
                            </button>

                            <button
                                type="button"
                                onClick={() => setCloudProviderTab('dropbox')}
                                className={`flex items-center justify-between gap-3 p-3.5 rounded-[var(--radius-card)] border text-left transition-all ${
                                    cloudProviderTab === 'dropbox'
                                        ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/30 shadow-xs'
                                        : 'border-[var(--border-primary)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)]'
                                }`}
                            >
                                <div className="flex items-center gap-2.5 min-w-0">
                                    <div className={`w-9 h-9 rounded-[var(--radius-control)] flex items-center justify-center flex-shrink-0 ${
                                        cloudProviderTab === 'dropbox'
                                            ? 'bg-blue-600 text-white'
                                            : 'bg-[var(--bg-tertiary)] text-blue-600 dark:text-blue-400'
                                    }`}>
                                        <DropboxIcon className="text-base" />
                                    </div>
                                    <div className="min-w-0">
                                        <div className="font-bold text-xs sm:text-sm text-[var(--text-primary)] truncate">Dropbox</div>
                                        <div className="text-[10px] text-[var(--text-secondary)] truncate">OAuth & QR Pairing</div>
                                    </div>
                                </div>
                                {isDropboxConnected && (
                                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold flex-shrink-0">
                                        Aktif
                                    </span>
                                )}
                            </button>
                        </div>

                        {/* PROVIDER 1: REALTIME CLOUDFLARE R2 + D1 */}
                        {cloudProviderTab === 'cloudflare' && (
                            <div className="app-surface p-4 sm:p-5 rounded-[var(--radius-card)] space-y-5">
                                <div className="border-b border-[var(--border-primary)] pb-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                                    <div>
                                        <h3 className="text-base sm:text-lg font-bold text-[var(--text-primary)] flex items-center gap-2">
                                            <LightningIcon className="text-orange-500 text-xl" />
                                            <span>Sinkronisasi Realtime Cloudflare R2 + D1</span>
                                        </h3>
                                        <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
                                            Cloudflare D1 melacak nomor revisi secara instan (~20ms) dan R2 menyimpan snapshot arsip soal & gambar Anda tanpa biaya egress.
                                        </p>
                                    </div>
                                    {isCfConnected && (
                                        <button
                                            type="button"
                                            onClick={handleDisconnectCloudflare}
                                            className="self-start text-xs font-semibold text-red-600 hover:text-red-700 dark:text-red-400 hover:underline px-2 py-1 rounded"
                                        >
                                            Putuskan Koneksi
                                        </button>
                                    )}
                                </div>

                                {isCfConnected && (
                                    <div className="p-4 rounded-[var(--radius-card)] border border-emerald-200 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/20 space-y-3">
                                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 rounded-[var(--radius-control)] bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center">
                                                    <CloudCheckIcon className="text-xl" />
                                                </div>
                                                <div>
                                                    <div className="flex items-center gap-2">
                                                        <h4 className="text-xs sm:text-sm font-bold text-[var(--text-primary)]">Cloudflare R2 + D1 Terhubung</h4>
                                                        {cfRealtimeEnabled && (
                                                            <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold">REALTIME AKTIF</span>
                                                        )}
                                                    </div>
                                                    <p className="text-xs text-[var(--text-secondary)]">
                                                        Workspace: <span className="font-mono font-bold">{cfWorkspaceId || 'default'}</span> • Revisi: <span className="font-mono font-bold">v{cfSyncState.lastRevision || 0}</span>
                                                        {cfSyncState.lastSyncAt && ` • Terakhir: ${new Date(cfSyncState.lastSyncAt).toLocaleString('id-ID')}`}
                                                    </p>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                                            <button
                                                type="button"
                                                onClick={handlePushCloudflare}
                                                disabled={isCfSyncing}
                                                className="flex items-center gap-3 p-3.5 rounded-[var(--radius-control)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] hover:border-orange-500 transition-all text-left disabled:opacity-50"
                                            >
                                                <CloudUploadIcon className="text-xl text-orange-500 flex-shrink-0" />
                                                <div>
                                                    <div className="font-bold text-xs sm:text-sm text-[var(--text-primary)]">Push Paksa ke R2 + D1</div>
                                                    <div className="text-[11px] text-[var(--text-secondary)]">Unggah snapshot terbaru & naikkan revisi D1</div>
                                                </div>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={handlePullCloudflare}
                                                disabled={isCfSyncing}
                                                className="flex items-center gap-3 p-3.5 rounded-[var(--radius-control)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] hover:border-emerald-500 transition-all text-left disabled:opacity-50"
                                            >
                                                <CloudDownloadIcon className="text-xl text-emerald-600 flex-shrink-0" />
                                                <div>
                                                    <div className="font-bold text-xs sm:text-sm text-[var(--text-primary)]">Tarik Snapshot dari R2</div>
                                                    <div className="text-[11px] text-[var(--text-secondary)]">Pulihkan data terbaru dari Cloudflare R2</div>
                                                </div>
                                            </button>
                                        </div>
                                    </div>
                                )}

                                {/* Cloudflare Configuration Form */}
                                <div className="p-4 rounded-[var(--radius-card)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] space-y-4">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div className="space-y-1.5">
                                            <label className="block text-xs font-semibold text-[var(--text-secondary)]">URL Cloudflare Worker</label>
                                            <input
                                                type="url"
                                                value={cfWorkerUrl}
                                                onChange={(e) => setCfWorkerUrl(e.target.value)}
                                                placeholder="https://soalgenius-sync.username.workers.dev"
                                                className="w-full p-2.5 text-xs border border-[var(--border-secondary)] rounded-[var(--radius-control)] bg-[var(--bg-primary)] text-[var(--text-primary)] font-mono"
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <label className="block text-xs font-semibold text-[var(--text-secondary)]">Token Keamanan (SYNC_SECRET)</label>
                                            <div className="flex gap-1.5">
                                                <input
                                                    type={showCfToken ? 'text' : 'password'}
                                                    value={cfAuthToken}
                                                    onChange={(e) => setCfAuthToken(e.target.value)}
                                                    placeholder="Masukkan token rahasia Worker Anda"
                                                    className="flex-grow p-2.5 text-xs border border-[var(--border-secondary)] rounded-[var(--radius-control)] bg-[var(--bg-primary)] text-[var(--text-primary)] font-mono"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => setShowCfToken(!showCfToken)}
                                                    className="px-2.5 rounded-[var(--radius-control)] border border-[var(--border-secondary)] bg-[var(--bg-tertiary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                                                    title={showCfToken ? 'Sembunyikan' : 'Lihat'}
                                                >
                                                    <EyeIcon className="text-sm" />
                                                </button>
                                            </div>
                                        </div>
                                        <div className="space-y-1.5">
                                            <label className="block text-xs font-semibold text-[var(--text-secondary)]">ID Workspace / Sekolah</label>
                                            <input
                                                type="text"
                                                value={cfWorkspaceId}
                                                onChange={(e) => setCfWorkspaceId(e.target.value)}
                                                placeholder="default"
                                                className="w-full p-2.5 text-xs border border-[var(--border-secondary)] rounded-[var(--radius-control)] bg-[var(--bg-primary)] text-[var(--text-primary)] font-mono"
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <label className="block text-xs font-semibold text-[var(--text-secondary)]">Nama Perangkat Ini</label>
                                            <input
                                                type="text"
                                                value={cfDeviceName}
                                                onChange={(e) => setCfDeviceName(e.target.value)}
                                                placeholder="Laptop Sekolah / HP Guru"
                                                className="w-full p-2.5 text-xs border border-[var(--border-secondary)] rounded-[var(--radius-control)] bg-[var(--bg-primary)] text-[var(--text-primary)]"
                                            />
                                        </div>
                                    </div>

                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[var(--border-primary)]">
                                        <label className="flex items-center gap-2.5 cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={cfRealtimeEnabled}
                                                onChange={(e) => setCfRealtimeEnabled(e.target.checked)}
                                                className="w-4 h-4 rounded accent-orange-500"
                                            />
                                            <span className="text-xs font-semibold text-[var(--text-primary)]">
                                                Aktifkan Sinkronisasi Realtime (Auto-Push 3 dtk + Polling Live)
                                            </span>
                                        </label>
                                        <div className="flex items-center gap-2">
                                            <span className="text-xs text-[var(--text-secondary)]">Interval Polling:</span>
                                            <select
                                                value={cfPollIntervalSec}
                                                onChange={(e) => setCfPollIntervalSec(Number(e.target.value))}
                                                className="px-2.5 py-1.5 text-xs border border-[var(--border-secondary)] rounded-[var(--radius-control)] bg-[var(--bg-primary)] text-[var(--text-primary)]"
                                            >
                                                <option value={5}>5 detik (Ultra Cepat)</option>
                                                <option value={10}>10 detik</option>
                                                <option value={15}>15 detik (Rekomendasi)</option>
                                                <option value={30}>30 detik</option>
                                                <option value={60}>60 detik</option>
                                            </select>
                                        </div>
                                    </div>

                                    <div className="flex flex-wrap gap-2 pt-1">
                                        <button
                                            type="button"
                                            onClick={handleTestCloudflare}
                                            disabled={isCfTesting}
                                            className="inline-flex items-center gap-2 px-4 py-2 rounded-[var(--radius-control)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-xs font-semibold transition-all disabled:opacity-50"
                                        >
                                            {isCfTesting ? 'Menguji...' : 'Uji Koneksi Worker'}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={handleSaveCloudflare}
                                            className="inline-flex items-center gap-2 px-4 py-2 rounded-[var(--radius-control)] bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold transition-all shadow-xs"
                                        >
                                            <CheckIcon />
                                            <span>Simpan & Hubungkan Cloudflare</span>
                                        </button>
                                    </div>
                                </div>

                                {/* Expandable Cloudflare Worker & D1 Schema Templates */}
                                <div className="rounded-[var(--radius-card)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] overflow-hidden">
                                    <button
                                        type="button"
                                        onClick={() => setShowCfDeployGuide(!showCfDeployGuide)}
                                        className="w-full flex items-center justify-between p-4 text-left hover:bg-[var(--bg-hover)] transition-colors"
                                    >
                                        <div className="flex items-center gap-2.5">
                                            <FileCodeIcon className="text-orange-500 text-base" />
                                            <div>
                                                <div className="text-xs sm:text-sm font-bold text-[var(--text-primary)]">
                                                    Template Skema SQL D1 & Kode Cloudflare Worker (Siap Pakai)
                                                </div>
                                                <div className="text-[11px] text-[var(--text-secondary)]">
                                                    Salin kode Worker & tabel D1 gratis untuk akun Cloudflare Anda sendiri.
                                                </div>
                                            </div>
                                        </div>
                                        <i className={`bi bi-chevron-down text-xs text-[var(--text-muted)] transition-transform ${showCfDeployGuide ? 'rotate-180' : ''}`}></i>
                                    </button>

                                    {showCfDeployGuide && (
                                        <div className="p-4 border-t border-[var(--border-primary)] space-y-4 bg-[var(--bg-primary)]/40 text-xs">
                                            <ol className="list-decimal list-inside space-y-1 text-[var(--text-secondary)] leading-relaxed">
                                                <li>Buat <strong>R2 Bucket</strong> (misal: <code>soalgenius-sync</code>) & <strong>D1 Database</strong> (misal: <code>soalgenius-db</code>) di Dashboard Cloudflare.</li>
                                                <li>Jalankan SQL di bawah ini pada D1 Console Anda untuk membuat tabel <code>sync_state</code> dan <code>sync_history</code>.</li>
                                                <li>Buat <strong>Cloudflare Worker</strong> baru, tempel script Worker di bawah, lalu tambahkan Binding D1 bernama <code>DB</code>, Binding R2 bernama <code>BUCKET</code>, dan Secret/Env Var bernama <code>SYNC_SECRET</code>.</li>
                                            </ol>

                                            <div className="space-y-1.5">
                                                <div className="flex items-center justify-between">
                                                    <span className="font-bold text-[var(--text-primary)]">1. Skema SQL Cloudflare D1 (schema.sql)</span>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleCopyCfCode(CLOUDFLARE_D1_SCHEMA, 'd1')}
                                                        className="inline-flex items-center gap-1 text-[var(--text-accent)] font-semibold hover:underline"
                                                    >
                                                        {cfCopiedTag === 'd1' ? <CheckIcon /> : <CopyIcon />}
                                                        <span>{cfCopiedTag === 'd1' ? 'Tersalin!' : 'Salin SQL'}</span>
                                                    </button>
                                                </div>
                                                <pre className="p-3 rounded-[var(--radius-control)] bg-slate-900 text-slate-100 font-mono text-[11px] overflow-x-auto max-h-44">
                                                    {CLOUDFLARE_D1_SCHEMA}
                                                </pre>
                                            </div>

                                            <div className="space-y-1.5">
                                                <div className="flex items-center justify-between">
                                                    <span className="font-bold text-[var(--text-primary)]">2. Kode Cloudflare Worker (worker.js)</span>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleCopyCfCode(CLOUDFLARE_WORKER_SCRIPT, 'worker')}
                                                        className="inline-flex items-center gap-1 text-[var(--text-accent)] font-semibold hover:underline"
                                                    >
                                                        {cfCopiedTag === 'worker' ? <CheckIcon /> : <CopyIcon />}
                                                        <span>{cfCopiedTag === 'worker' ? 'Tersalin!' : 'Salin Worker'}</span>
                                                    </button>
                                                </div>
                                                <pre className="p-3 rounded-[var(--radius-control)] bg-slate-900 text-slate-100 font-mono text-[11px] overflow-x-auto max-h-56">
                                                    {CLOUDFLARE_WORKER_SCRIPT}
                                                </pre>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* PROVIDER 2: WEBDAV */}
                        {cloudProviderTab === 'webdav' && (
                            <div className="app-surface p-4 sm:p-5 rounded-[var(--radius-card)] space-y-5">
                                <div className="border-b border-[var(--border-primary)] pb-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                                    <div>
                                        <h3 className="text-base sm:text-lg font-bold text-[var(--text-primary)] flex items-center gap-2">
                                            <ServerIcon className="text-indigo-600 dark:text-indigo-400 text-xl" />
                                            <span>Sinkronisasi WebDAV (Nextcloud, OwnCloud, Koofr, NAS)</span>
                                        </h3>
                                        <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
                                            Cadangkan dan sinkronkan seluruh naskah serta Bank Soal ke server pribadi atau cloud berbasis protokol WebDAV.
                                        </p>
                                    </div>
                                    {isWebdavConnected && (
                                        <button
                                            type="button"
                                            onClick={handleDisconnectWebDav}
                                            className="self-start text-xs font-semibold text-red-600 hover:text-red-700 dark:text-red-400 hover:underline px-2 py-1 rounded"
                                        >
                                            Putuskan WebDAV
                                        </button>
                                    )}
                                </div>

                                {isWebdavConnected && (
                                    <div className="p-4 rounded-[var(--radius-card)] border border-emerald-200 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/20 space-y-3">
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 rounded-[var(--radius-control)] bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center">
                                                <CheckIcon className="text-xl" />
                                            </div>
                                            <div>
                                                <h4 className="text-xs sm:text-sm font-bold text-[var(--text-primary)]">WebDAV Terhubung & Siap Sinkron</h4>
                                                <p className="text-xs text-[var(--text-secondary)]">
                                                    Berkas target: <span className="font-mono font-bold">{webdavFilename}</span>
                                                    {webdavLastSync && ` • Terakhir sinkron: ${new Date(webdavLastSync).toLocaleString('id-ID')}`}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                                            <button
                                                type="button"
                                                onClick={handleUploadWebDav}
                                                disabled={isWebdavSyncing}
                                                className="flex items-center gap-3 p-3.5 rounded-[var(--radius-control)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] hover:border-indigo-500 transition-all text-left disabled:opacity-50"
                                            >
                                                <CloudUploadIcon className="text-xl text-indigo-600 flex-shrink-0" />
                                                <div>
                                                    <div className="font-bold text-xs sm:text-sm text-[var(--text-primary)]">Unggah ke WebDAV</div>
                                                    <div className="text-[11px] text-[var(--text-secondary)]">Simpan cadangan terbaru ke server</div>
                                                </div>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={handleDownloadWebDav}
                                                disabled={isWebdavSyncing}
                                                className="flex items-center gap-3 p-3.5 rounded-[var(--radius-control)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] hover:border-emerald-500 transition-all text-left disabled:opacity-50"
                                            >
                                                <CloudDownloadIcon className="text-xl text-emerald-600 flex-shrink-0" />
                                                <div>
                                                    <div className="font-bold text-xs sm:text-sm text-[var(--text-primary)]">Pulihkan dari WebDAV</div>
                                                    <div className="text-[11px] text-[var(--text-secondary)]">Unduh & pulihkan backup WebDAV</div>
                                                </div>
                                            </button>
                                        </div>
                                    </div>
                                )}

                                <div className="p-4 rounded-[var(--radius-card)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] space-y-4">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div className="space-y-1.5 md:col-span-2">
                                            <label className="block text-xs font-semibold text-[var(--text-secondary)]">URL Folder Server WebDAV</label>
                                            <input
                                                type="url"
                                                value={webdavUrl}
                                                onChange={(e) => setWebdavUrl(e.target.value)}
                                                placeholder="https://cloud.sekolah.id/remote.php/dav/files/username/SoalGenius"
                                                className="w-full p-2.5 text-xs border border-[var(--border-secondary)] rounded-[var(--radius-control)] bg-[var(--bg-primary)] text-[var(--text-primary)] font-mono"
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <label className="block text-xs font-semibold text-[var(--text-secondary)]">Username WebDAV</label>
                                            <input
                                                type="text"
                                                value={webdavUser}
                                                onChange={(e) => setWebdavUser(e.target.value)}
                                                placeholder="Nama pengguna akun WebDAV"
                                                className="w-full p-2.5 text-xs border border-[var(--border-secondary)] rounded-[var(--radius-control)] bg-[var(--bg-primary)] text-[var(--text-primary)]"
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <label className="block text-xs font-semibold text-[var(--text-secondary)]">Password / App Password</label>
                                            <div className="flex gap-1.5">
                                                <input
                                                    type={showWebdavPass ? 'text' : 'password'}
                                                    value={webdavPass}
                                                    onChange={(e) => setWebdavPass(e.target.value)}
                                                    placeholder="Gunakan App Password jika tersedia"
                                                    className="flex-grow p-2.5 text-xs border border-[var(--border-secondary)] rounded-[var(--radius-control)] bg-[var(--bg-primary)] text-[var(--text-primary)] font-mono"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => setShowWebdavPass(!showWebdavPass)}
                                                    className="px-2.5 rounded-[var(--radius-control)] border border-[var(--border-secondary)] bg-[var(--bg-tertiary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                                                    title={showWebdavPass ? 'Sembunyikan' : 'Lihat'}
                                                >
                                                    <EyeIcon className="text-sm" />
                                                </button>
                                            </div>
                                        </div>
                                        <div className="space-y-1.5">
                                            <label className="block text-xs font-semibold text-[var(--text-secondary)]">Nama Berkas Backup Remote</label>
                                            <input
                                                type="text"
                                                value={webdavFilename}
                                                onChange={(e) => setWebdavFilename(e.target.value)}
                                                placeholder="soalgenius_backup.json"
                                                className="w-full p-2.5 text-xs border border-[var(--border-secondary)] rounded-[var(--radius-control)] bg-[var(--bg-primary)] text-[var(--text-primary)] font-mono"
                                            />
                                        </div>
                                    </div>

                                    <div className="space-y-2 pt-2 border-t border-[var(--border-primary)]">
                                        <label className="flex items-center gap-2.5 cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={webdavAutoSync}
                                                onChange={(e) => setWebdavAutoSync(e.target.checked)}
                                                className="w-4 h-4 rounded accent-indigo-600"
                                            />
                                            <span className="text-xs font-semibold text-[var(--text-primary)]">
                                                Sinkronisasi Otomatis ke WebDAV setelah perubahan soal/bank soal
                                            </span>
                                        </label>
                                        <label className="flex items-center gap-2.5 cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={webdavUseProxy}
                                                onChange={(e) => setWebdavUseProxy(e.target.checked)}
                                                className="w-4 h-4 rounded accent-indigo-600"
                                            />
                                            <span className="text-xs text-[var(--text-secondary)]">
                                                Selalu gunakan Proxy Server SoalGenius (atasi blokir CORS pada Nextcloud/NAS tanpa konfigurasi CORS)
                                            </span>
                                        </label>
                                    </div>

                                    <div className="flex flex-wrap gap-2 pt-1">
                                        <button
                                            type="button"
                                            onClick={handleTestWebDav}
                                            disabled={isWebdavTesting}
                                            className="inline-flex items-center gap-2 px-4 py-2 rounded-[var(--radius-control)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-xs font-semibold transition-all disabled:opacity-50"
                                        >
                                            {isWebdavTesting ? 'Menguji...' : 'Uji Koneksi WebDAV'}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={handleSaveWebDav}
                                            className="inline-flex items-center gap-2 px-4 py-2 rounded-[var(--radius-control)] bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-all shadow-xs"
                                        >
                                            <CheckIcon />
                                            <span>Simpan & Hubungkan WebDAV</span>
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* PROVIDER 3: DROPBOX */}
                        {cloudProviderTab === 'dropbox' && (
                        <div className="app-surface p-4 sm:p-5 rounded-[var(--radius-card)] space-y-5">
                            <div className="border-b border-[var(--border-primary)] pb-3">
                                <h3 className="text-base sm:text-lg font-bold text-[var(--text-primary)] flex items-center gap-2">
                                    <DropboxIcon className="text-blue-600 dark:text-blue-400 text-xl" />
                                    <span>Sinkronisasi Cloud & Pairing Perangkat (Dropbox)</span>
                                </h3>
                                <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
                                    Hubungkan akun Dropbox untuk mencadangkan seluruh bank naskah secara otomatis dan berpindah perangkat secara instan.
                                </p>
                            </div>

                            {!isDropboxConnected ? (
                                <div className="space-y-5">
                                    <div className="p-4 rounded-[var(--radius-card)] bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 flex items-start gap-3">
                                        <InfoIcon className="text-amber-600 dark:text-amber-400 text-lg mt-0.5 flex-shrink-0" />
                                        <div className="space-y-1 text-xs sm:text-sm text-amber-900 dark:text-amber-100">
                                            <p className="font-bold">Model Keamanan Client-First</p>
                                            <p className="leading-relaxed">
                                                Kredensial Dropbox dikelola langsung di browser Anda tanpa server perantara. Gunakan fitur ini pada laptop atau smartphone pribadi terpercaya Anda.
                                            </p>
                                        </div>
                                    </div>
                                    
                                    <div className="space-y-4">
                                        {/* Step 1 Card */}
                                        <div className="p-4 sm:p-5 rounded-[var(--radius-card)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] space-y-4" id="auth-section">
                                            <div className="flex items-center justify-between border-b border-[var(--border-primary)] pb-2.5">
                                                <div className="flex items-center gap-2.5">
                                                    <div className="w-7 h-7 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center">1</div>
                                                    <div>
                                                        <h4 className="font-bold text-xs sm:text-sm text-[var(--text-primary)]">Setup Perangkat Utama</h4>
                                                        <p className="text-[11px] text-[var(--text-secondary)]">Lakukan langkah ini terlebih dahulu di perangkat utama.</p>
                                                    </div>
                                                </div>
                                                <span className="text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded-[var(--radius-control)] bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-200">Wajib</span>
                                            </div>

                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                <div className="space-y-1.5">
                                                    <label className="block text-xs font-semibold text-[var(--text-secondary)]">Dropbox App Key</label>
                                                    <input 
                                                        type="text" 
                                                        value={dropboxAppKey} 
                                                        onChange={e => setDropboxAppKey(e.target.value)} 
                                                        className="w-full p-2 text-xs border border-[var(--border-secondary)] rounded-[var(--radius-control)] bg-[var(--bg-primary)] text-[var(--text-primary)] font-mono" 
                                                        placeholder="Masukkan Dropbox App Key" 
                                                    />
                                                </div>
                                                <div className="space-y-1.5">
                                                    <label className="block text-xs font-semibold text-[var(--text-secondary)]">Dropbox App Secret</label>
                                                    <input 
                                                        type="password" 
                                                        value={dropboxAppSecret} 
                                                        onChange={e => setDropboxAppSecret(e.target.value)} 
                                                        className="w-full p-2 text-xs border border-[var(--border-secondary)] rounded-[var(--radius-control)] bg-[var(--bg-primary)] text-[var(--text-primary)] font-mono" 
                                                        placeholder="Masukkan Dropbox App Secret" 
                                                    />
                                                </div>
                                            </div>

                                            <div className="p-3 rounded-[var(--radius-control)] bg-[var(--bg-tertiary)] border border-[var(--border-primary)] space-y-2">
                                                <p className="text-xs font-bold text-[var(--text-primary)]">Langkah A: Dapatkan Kode Otorisasi</p>
                                                <button 
                                                    onClick={handleGetAuthCode} 
                                                    className="inline-flex items-center gap-2 bg-blue-100 hover:bg-blue-200 text-blue-800 dark:bg-blue-900/40 dark:text-blue-200 px-3.5 py-2 rounded-[var(--radius-control)] font-semibold text-xs transition-colors"
                                                >
                                                    <i className="bi bi-box-arrow-up-right text-xs"></i>
                                                    <span>Buka Dropbox & Salin Kode Otorisasi</span>
                                                </button>
                                            </div>

                                            <div className="p-3 rounded-[var(--radius-control)] bg-[var(--bg-tertiary)] border border-[var(--border-primary)] space-y-2">
                                                <p className="text-xs font-bold text-[var(--text-primary)]">Langkah B: Masukkan Kode & Hubungkan</p>
                                                <div className="flex flex-col sm:flex-row gap-2">
                                                    <input 
                                                        type="text" 
                                                        value={dropboxAuthCode} 
                                                        onChange={e => setDropboxAuthCode(e.target.value)} 
                                                        className="flex-grow p-2 text-xs border border-[var(--border-secondary)] rounded-[var(--radius-control)] bg-[var(--bg-primary)] text-[var(--text-primary)] font-mono" 
                                                        placeholder="Tempel kode otorisasi Dropbox di sini..." 
                                                    />
                                                    <button 
                                                        onClick={handleConnectWithCode} 
                                                        disabled={isExchangingCode} 
                                                        className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-[var(--radius-control)] font-semibold text-xs transition-all disabled:opacity-50 flex items-center justify-center gap-1.5"
                                                    >
                                                        {isExchangingCode ? (
                                                            <>
                                                                <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                                                                <span>Menghubungkan...</span>
                                                            </>
                                                        ) : (
                                                            <>
                                                                <CheckIcon />
                                                                <span>Hubungkan Akun</span>
                                                            </>
                                                        )}
                                                    </button>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Step 2 Card */}
                                        <div className="p-4 sm:p-5 rounded-[var(--radius-card)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] space-y-4">
                                            <div className="flex items-center justify-between border-b border-[var(--border-primary)] pb-2.5">
                                                <div className="flex items-center gap-2.5">
                                                    <div className="w-7 h-7 rounded-full bg-purple-600 text-white text-xs font-bold flex items-center justify-center">2</div>
                                                    <div>
                                                        <h4 className="font-bold text-xs sm:text-sm text-[var(--text-primary)]">Pairing Cepat Perangkat Kedua</h4>
                                                        <p className="text-[11px] text-[var(--text-secondary)]">Salin koneksi cloud ke HP/laptop lain tanpa setup ulang.</p>
                                                    </div>
                                                </div>
                                                <span className="text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded-[var(--radius-control)] bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-200">Instan</span>
                                            </div>

                                            <div className="flex flex-col sm:flex-row items-stretch gap-2.5">
                                                <button 
                                                    onClick={startScanner} 
                                                    className="flex-1 flex items-center justify-center gap-2 bg-purple-600 hover:bg-purple-700 text-white px-4 py-2.5 rounded-[var(--radius-control)] font-semibold text-xs transition-all shadow-xs"
                                                >
                                                    <ScanIcon className="text-base" />
                                                    <span>Pindai QR Code Pairing</span>
                                                </button>
                                            </div>

                                            <div className="flex flex-col sm:flex-row gap-2 pt-1">
                                                <input 
                                                    type="text" 
                                                    value={inputPairingCode} 
                                                    onChange={(e) => setInputPairingCode(e.target.value)} 
                                                    className="flex-grow p-2 text-xs border border-[var(--border-secondary)] rounded-[var(--radius-control)] bg-[var(--bg-primary)] text-[var(--text-primary)] font-mono" 
                                                    placeholder="Atau tempel teks kode pairing di sini..." 
                                                />
                                                <button 
                                                    onClick={handleApplyPairingCode} 
                                                    className="px-4 py-2 bg-[var(--bg-tertiary)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] border border-[var(--border-secondary)] rounded-[var(--radius-control)] text-xs font-bold transition-all"
                                                >
                                                    Terapkan Kode
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div className="space-y-5">
                                    {/* Connected Status Card */}
                                    <div className="p-4 rounded-[var(--radius-card)] border border-emerald-200 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/20 space-y-3">
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 rounded-[var(--radius-control)] bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center font-bold">
                                                    <CheckIcon className="text-xl" />
                                                </div>
                                                <div>
                                                    <h4 className="text-xs sm:text-sm font-bold text-[var(--text-primary)]">Dropbox Terhubung & Siap Sinkron</h4>
                                                    <p className="text-xs text-[var(--text-secondary)]">Data naskah ujian dapat dicadangkan dan disinkronkan ke cloud.</p>
                                                </div>
                                            </div>
                                            <button 
                                                onClick={handleDisconnectDropbox} 
                                                className="text-xs font-semibold text-red-600 hover:text-red-700 dark:text-red-400 hover:underline px-2 py-1 rounded"
                                            >
                                                Putuskan Hubungan
                                            </button>
                                        </div>

                                        {dropboxUsage && (
                                            <div className="pt-2 border-t border-emerald-200 dark:border-emerald-800/60 space-y-1.5">
                                                <div className="flex justify-between text-xs font-semibold text-[var(--text-secondary)]">
                                                    <span>Kapasitas Cloud Terpakai: {formatBytes(dropboxUsage.used)}</span>
                                                    <span>Total: {formatBytes(dropboxUsage.allocation.allocated)}</span>
                                                </div>
                                                <div className="w-full bg-[var(--bg-muted)] rounded-full h-2 overflow-hidden border border-[var(--border-secondary)]">
                                                    <div 
                                                        className={`h-full rounded-full transition-all duration-500 ${dropboxPercent > 90 ? 'bg-red-500' : 'bg-emerald-600'}`} 
                                                        style={{ width: `${dropboxPercent}%` }}
                                                    ></div>
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    {/* Action Cards Grid */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <button 
                                            onClick={handleUploadToCloud} 
                                            disabled={isSyncing} 
                                            className="flex items-center gap-3 p-4 rounded-[var(--radius-card)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] hover:border-[var(--bg-accent)] hover:bg-[var(--bg-hover)] transition-all text-left shadow-xs group"
                                        >
                                            <div className="w-10 h-10 rounded-[var(--radius-control)] bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-300 border border-blue-200 dark:border-blue-800 flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform">
                                                <CloudUploadIcon className="text-xl" />
                                            </div>
                                            <div className="min-w-0">
                                                <h4 className="font-bold text-xs sm:text-sm text-[var(--text-primary)]">Unggah Data ke Cloud</h4>
                                                <p className="text-[11px] text-[var(--text-secondary)]">Kirim cadangan database lokal ke Dropbox.</p>
                                            </div>
                                        </button>

                                        <button 
                                            onClick={handleDownloadFromCloud} 
                                            disabled={isSyncing} 
                                            className="flex items-center gap-3 p-4 rounded-[var(--radius-card)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] hover:border-[var(--bg-accent)] hover:bg-[var(--bg-hover)] transition-all text-left shadow-xs group"
                                        >
                                            <div className="w-10 h-10 rounded-[var(--radius-control)] bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform">
                                                <CloudDownloadIcon className="text-xl" />
                                            </div>
                                            <div className="min-w-0">
                                                <h4 className="font-bold text-xs sm:text-sm text-[var(--text-primary)]">Unduh Data dari Cloud</h4>
                                                <p className="text-[11px] text-[var(--text-secondary)]">Pulihkan data naskah dari cadangan Dropbox.</p>
                                            </div>
                                        </button>
                                    </div>

                                    {/* Fast Pairing Host Card */}
                                    <div className="p-4 rounded-[var(--radius-card)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] space-y-3">
                                        <div className="flex items-center justify-between">
                                            <h4 className="font-bold text-xs sm:text-sm text-[var(--text-primary)] flex items-center gap-2">
                                                <QrCodeIcon className="text-purple-600" />
                                                <span>Pairing Cepat ke Perangkat Lain</span>
                                            </h4>
                                        </div>
                                        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                                            Tampilkan barcode QR untuk menghubungkan laptop/HP kedua Anda tanpa perlu memasukkan App Key dan Secret secara manual.
                                        </p>
                                        
                                        {!showPairingHost ? (
                                            <button 
                                                onClick={handleGeneratePairingCode} 
                                                className="inline-flex items-center gap-2 bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-[var(--radius-control)] text-xs font-semibold transition-all shadow-xs"
                                            >
                                                <QrCodeIcon />
                                                <span>Tampilkan Barcode QR Pairing</span>
                                            </button>
                                        ) : (
                                            <div className="space-y-4 pt-2 border-t border-[var(--border-primary)]">
                                                <div className="flex flex-col items-center gap-3 p-4 rounded-[var(--radius-card)] bg-[var(--bg-tertiary)] border border-[var(--border-primary)]">
                                                    <div className="bg-white p-3 rounded-[var(--radius-card)] shadow-md">
                                                        <img src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${generatedPairingCode}`} alt="QR Code Pairing" className="w-40 h-40" />
                                                    </div>
                                                    <p className="text-xs font-bold text-[var(--text-primary)] text-center">Pindai menggunakan tombol "Pindai QR" pada perangkat kedua</p>
                                                </div>
                                                
                                                <div className="space-y-1.5">
                                                    <label className="text-xs text-[var(--text-muted)] font-bold uppercase">Atau Salin Kode Teks Pairing:</label>
                                                    <div className="flex gap-2">
                                                        <input readOnly value={generatedPairingCode} className="flex-grow p-2 text-xs font-mono border border-[var(--border-secondary)] rounded-[var(--radius-control)] bg-[var(--bg-primary)] text-[var(--text-primary)]" />
                                                        <button onClick={handleCopyPairingCode} className="px-3 py-2 bg-[var(--bg-tertiary)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] border border-[var(--border-secondary)] rounded-[var(--radius-control)] text-xs font-semibold flex items-center gap-1">
                                                            <CopyIcon />
                                                            <span>Salin</span>
                                                        </button>
                                                    </div>
                                                </div>

                                                <button onClick={() => setShowPairingHost(false)} className="text-xs text-red-500 hover:underline font-semibold">
                                                    Sembunyikan QR Code
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                        )}
                    </div>
                )}

                {/* 7. STORAGE / MANAJEMEN DATA TAB */}
                {activeTab === 'storage' && (
                    <div className="space-y-6 animate-fade-in">
                        {/* Storage Usage Info Card */}
                        <div className="app-surface p-4 sm:p-5 rounded-[var(--radius-card)] space-y-4">
                            <div className="border-b border-[var(--border-primary)] pb-3">
                                <h3 className="text-base sm:text-lg font-bold text-[var(--text-primary)] flex items-center gap-2">
                                    <HddIcon className="text-blue-600 dark:text-blue-400" />
                                    <span>Penyimpanan Lokal & Cadangan Data</span>
                                </h3>
                                <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
                                    Kelola kuota penyimpanan IndexedDB browser, unduh berkas backup JSON, dan ekspor arsip ujian.
                                </p>
                            </div>
                            
                            {storageUsage && (
                                <div className="space-y-2">
                                    <div className="flex justify-between text-xs font-semibold text-[var(--text-secondary)]">
                                        <span>Total Memori Browser Terpakai: {formatBytes(storageUsage.usage)}</span>
                                        <span>Alokasi Kuota: {formatBytes(storageUsage.quota)}</span>
                                    </div>
                                    <div className="w-full bg-[var(--bg-muted)] rounded-full h-2.5 overflow-hidden border border-[var(--border-secondary)]">
                                        <div 
                                            className={`h-full rounded-full transition-all duration-500 ${storagePercent > 90 ? 'bg-red-500' : storagePercent > 70 ? 'bg-amber-500' : 'bg-blue-600'}`} 
                                            style={{ width: `${storagePercent}%` }}
                                        ></div>
                                    </div>
                                </div>
                            )}

                            {storageBreakdown && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                                    <div className="p-3 rounded-[var(--radius-control)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] space-y-0.5">
                                        <p className="text-[11px] uppercase tracking-wider font-bold text-[var(--text-muted)]">Data Naskah Ujian</p>
                                        <p className="text-sm font-extrabold text-[var(--text-primary)] font-mono">{formatBytes(storageBreakdown.examData)}</p>
                                    </div>
                                    <div className="p-3 rounded-[var(--radius-control)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] space-y-0.5">
                                        <p className="text-[11px] uppercase tracking-wider font-bold text-[var(--text-muted)]">Cache PWA & Aset Offline</p>
                                        <p className="text-sm font-extrabold text-[var(--text-primary)] font-mono">{formatBytes(storageBreakdown.offlineCacheEstimate)}</p>
                                    </div>
                                </div>
                            )}

                            <div className="flex flex-col sm:flex-row gap-3 pt-2">
                                <button 
                                    onClick={handleLocalBackup} 
                                    className="flex-1 inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white py-2.5 px-4 rounded-[var(--radius-control)] text-xs sm:text-sm font-semibold transition-all shadow-xs"
                                >
                                    <BackupIcon />
                                    <span>Backup Seluruh Data (JSON)</span>
                                </button>
                                <button 
                                    onClick={handleRestoreClick} 
                                    className="flex-1 inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white py-2.5 px-4 rounded-[var(--radius-control)] text-xs sm:text-sm font-semibold transition-all shadow-xs"
                                >
                                    <RestoreIcon />
                                    <span>Pulihkan Data dari Cadangan (Restore)</span>
                                </button>
                            </div>
                        </div>

                        {/* Exam Data Management Table Card */}
                        <div className="app-surface rounded-[var(--radius-card)] overflow-hidden border border-[var(--border-primary)] shadow-xs">
                            <div className="p-4 border-b border-[var(--border-primary)] flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                                <div>
                                    <h3 className="text-xs sm:text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
                                        <HddIcon className="text-[var(--text-accent)]" />
                                        <span>Daftar Naskah Tersimpan ({filteredExamList.length})</span>
                                    </h3>
                                </div>
                                <div className="relative w-full sm:w-64">
                                    <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] text-sm" />
                                    <input 
                                        type="text" 
                                        placeholder="Cari judul / mapel..." 
                                        value={storageSearchTerm}
                                        onChange={(e) => setStorageSearchTerm(e.target.value)}
                                        className="w-full pl-9 pr-3 py-1.5 text-xs rounded-[var(--radius-control)] border border-[var(--border-primary)] bg-[var(--bg-primary)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--bg-accent)]"
                                    />
                                </div>
                            </div>
                            
                            {selectedExamIds.size > 0 && (
                                <div className="bg-blue-50 dark:bg-blue-900/30 p-2.5 px-4 flex flex-wrap justify-between items-center gap-2 border-b border-blue-200 dark:border-blue-800">
                                    <span className="text-xs text-blue-700 dark:text-blue-300 font-bold whitespace-nowrap">
                                        {selectedExamIds.size} naskah terpilih
                                    </span>
                                    <div className="flex gap-2 flex-nowrap">
                                        <button onClick={handleBulkBackup} className="text-xs bg-blue-600 hover:bg-blue-700 text-white px-2.5 py-1 rounded-[var(--radius-control)] flex items-center gap-1 font-semibold">
                                            <DownloadIcon className="text-xs"/> JSON
                                        </button>
                                        <button onClick={() => handleBulkExportFiles('docx')} className="text-xs bg-blue-600 hover:bg-blue-700 text-white px-2.5 py-1 rounded-[var(--radius-control)] flex items-center gap-1 font-semibold">
                                            <WordIcon className="text-xs"/> Word
                                        </button>
                                        <button onClick={() => handleBulkExportFiles('html')} className="text-xs bg-blue-600 hover:bg-blue-700 text-white px-2.5 py-1 rounded-[var(--radius-control)] flex items-center gap-1 font-semibold">
                                            <FileCodeIcon className="text-xs"/> HTML
                                        </button>
                                        <button onClick={handleBulkDelete} className="text-xs bg-red-600 hover:bg-red-700 text-white px-2.5 py-1 rounded-[var(--radius-control)] flex items-center gap-1 font-semibold">
                                            <TrashIcon className="text-xs"/> Hapus
                                        </button>
                                    </div>
                                </div>
                            )}

                            <div className="max-h-80 overflow-y-auto">
                                <table className="w-full text-xs text-left">
                                    <thead className="text-[11px] text-[var(--text-secondary)] uppercase tracking-wider bg-[var(--bg-tertiary)] sticky top-0 border-b border-[var(--border-primary)]">
                                        <tr>
                                            <th className="p-3.5 w-4">
                                                <input type="checkbox" checked={filteredExamList.length > 0 && selectedExamIds.size === filteredExamList.length} onChange={toggleSelectAll} className="rounded border-[var(--border-secondary)] text-[var(--bg-accent)] focus:ring-[var(--bg-accent)] cursor-pointer" />
                                            </th>
                                            <th className="px-3 py-3">Judul Naskah</th>
                                            <th className="px-3 py-3">Mata Pelajaran</th>
                                            <th className="px-3 py-3 text-right">Ukuran</th>
                                            <th className="px-3 py-3 text-center">Aksi Cepat</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[var(--border-primary)]">
                                        {filteredExamList.length > 0 ? filteredExamList.map((exam) => (
                                            <tr key={exam.id} className="hover:bg-[var(--bg-hover)] transition-colors">
                                                <td className="p-3.5 w-4">
                                                    <input type="checkbox" checked={selectedExamIds.has(exam.id)} onChange={() => toggleSelection(exam.id)} className="rounded border-[var(--border-secondary)] text-[var(--bg-accent)] focus:ring-[var(--bg-accent)] cursor-pointer" />
                                                </td>
                                                <td className="px-3 py-3 font-semibold text-[var(--text-primary)]">{exam.title}</td>
                                                <td className="px-3 py-3 text-[var(--text-secondary)]">{exam.subject}</td>
                                                <td className="px-3 py-3 text-right text-[var(--text-muted)] font-mono text-[11px]">{formatBytes(exam.size, 0)}</td>
                                                <td className="px-3 py-3 text-center">
                                                    <div className="flex justify-center items-center gap-1">
                                                        <button onClick={() => handleExportExam(exam, 'json')} className="p-1 rounded-[var(--radius-control)] hover:bg-blue-50 text-blue-600 dark:hover:bg-blue-900/30 dark:text-blue-400 transition-colors" title="Backup (JSON)">
                                                            <DownloadIcon className="text-xs"/>
                                                        </button>
                                                        <button onClick={() => handleExportExam(exam, 'docx')} className="p-1 rounded-[var(--radius-control)] hover:bg-blue-50 text-blue-600 dark:hover:bg-blue-900/30 dark:text-blue-400 transition-colors" title="Ekspor Word .docx">
                                                            <WordIcon className="text-xs"/>
                                                        </button>
                                                        <button onClick={() => handleExportExam(exam, 'html')} className="p-1 rounded-[var(--radius-control)] hover:bg-slate-100 text-slate-600 dark:hover:bg-slate-800 dark:text-slate-400 transition-colors" title="Ekspor HTML Mandiri">
                                                            <FileCodeIcon className="text-xs"/>
                                                        </button>
                                                        <button onClick={() => handleDeleteExam(exam.id, exam.title)} className="p-1 rounded-[var(--radius-control)] hover:bg-red-50 text-red-500 dark:hover:bg-red-900/30 dark:text-red-400 transition-colors" title="Hapus Permanen">
                                                            <TrashIcon className="text-xs"/>
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        )) : (
                                            <tr>
                                                <td colSpan={5} className="text-center py-8 text-[var(--text-muted)]">
                                                    Tidak ada data naskah yang ditemukan.
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* OpenRouter Model Browser Modal */}
            <OpenRouterModelModal
                isOpen={isModelModalOpen}
                onClose={() => setIsModelModalOpen(false)}
                currentModel={openRouterModel}
                onSelectModel={(newModel) => {
                    setOpenRouterModel(newModel);
                    saveOpenRouterModel(newModel);
                }}
            />
        </div>
    );
};

export default SettingsView;
