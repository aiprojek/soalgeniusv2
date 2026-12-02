import React, { Component, useState, useCallback, useEffect, useRef } from 'react';
import type { Exam } from './types';
import { ModalProvider, useModal } from './contexts/ModalContext';
import { ToastProvider, useToast } from './contexts/ToastContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { migrateFromLocalStorage } from './lib/migration';
import { isDropboxConnected, checkForCloudUpdates, downloadFromDropbox } from './lib/dropbox';
import { isWebDavConnected, checkForWebDavUpdates, downloadFromWebDav, uploadToWebDav, getWebDavConfig } from './lib/webdav';
import {
    isCloudflareConnected,
    checkForCloudflareUpdates,
    pullFromCloudflare,
    pushToCloudflare,
    getCloudflareConfig,
    hasUnsavedCloudflareChanges
} from './lib/cloudflareSync';
import { hasAnyUnsavedCloudChanges } from './lib/cloudSync';
import { initPwaAutoUpdater } from './lib/pwaUpdater';
import { sendAppOpenPing, registerNativeTelemetryLifecycle } from './lib/telemetryService';

import MainLayout from './components/MainLayout';
import ArchiveView from './views/ArchiveView';
import EditorView from './views/EditorView';
import PreviewView from './views/PreviewView';
import SettingsView from './views/SettingsView';
import QuestionBankView from './views/QuestionBankView';
import CommunityView from './views/CommunityView';
import HelpView from './views/HelpView';
import { saveExam } from './lib/storage';

export type View = 'archive' | 'editor' | 'bank' | 'community' | 'settings' | 'preview' | 'help';

// Gabungkan semua state navigasi ke dalam satu objek agar update bersifat atomik
interface NavState {
    view: View;
    examId: string | null;
    settingsTab: 'template' | 'general' | 'header' | 'format' | 'ai' | 'cloud' | 'storage';
}

// Interface untuk state history browser
interface HistoryState {
    view: View;
    examId?: string | null;
    settingsTab?: 'template' | 'general' | 'header' | 'format' | 'ai' | 'cloud' | 'storage';
}

const defaultNav: NavState = { view: 'archive', examId: null, settingsTab: 'general' };

function AppContent() {
    const [nav, setNav] = useState<NavState>(defaultNav);
    const [isMigrating, setIsMigrating] = useState(true);
    const navRef = useRef<NavState>(nav);
    const promptedCfRevRef = useRef<number>(0);
    const isPullingCfRef = useRef<boolean>(false);

    useEffect(() => {
        navRef.current = nav;
    }, [nav]);
    
    const { addToast } = useToast();
    const { showConfirm } = useModal();

    useEffect(() => {
        // Jalankan migrasi saat aplikasi pertama kali dimuat
        const runMigration = async () => {
            try {
                await migrateFromLocalStorage();
            } catch (error) {
                console.error("Proses migrasi gagal:", error);
                addToast("Gagal memigrasi data lama. Beberapa data mungkin tidak muncul.", "error");
            } finally {
                setIsMigrating(false);
            }
        };
        runMigration();
    }, [addToast]);

    // --- History API Integration (Native Back Button Support) ---
    useEffect(() => {
        // 1. Set initial state saat load pertama kali agar tidak null
        if (!window.history.state) {
            window.history.replaceState({ view: 'archive' } as HistoryState, '', '');
        }

        // 2. Handler saat tombol back ditekan
        const handlePopState = (event: PopStateEvent) => {
            const state = event.state as HistoryState | null;

            if (state && state.view) {
                // Restore state secara atomik (satu setNav panggilan)
                setNav({
                    view: state.view,
                    examId: state.examId ?? null,
                    settingsTab: state.settingsTab ?? 'general',
                });
            } else {
                // Fallback jika state hilang (misal refresh keras), kembali ke archive
                setNav(defaultNav);
            }
        };

        window.addEventListener('popstate', handlePopState);
        return () => window.removeEventListener('popstate', handlePopState);
    }, []);

    // --- Automatic Cloud Sync Check (Cloudflare R2+D1, WebDAV, Dropbox) ---
    useEffect(() => {
        if (isMigrating) return;

        const timer = setTimeout(async () => {
            if (!navigator.onLine) return;

            // 1. Check Cloudflare R2 + D1 first (if connected)
            if (isCloudflareConnected()) {
                try {
                    const cfRes = await checkForCloudflareUpdates();
                    if (cfRes.hasUpdate && cfRes.remoteStatus) {
                        const remoteRev = cfRes.remoteStatus.revision;
                        if (navRef.current.view !== 'editor' && !hasUnsavedCloudflareChanges()) {
                            isPullingCfRef.current = true;
                            try {
                                const pulled = await pullFromCloudflare();
                                addToast(`Sinkronisasi realtime: data v${pulled.revision} dimuat dari Cloudflare.`, 'info');
                            } finally {
                                isPullingCfRef.current = false;
                            }
                            return;
                        } else if (promptedCfRevRef.current < remoteRev) {
                            promptedCfRevRef.current = remoteRev;
                            showConfirm({
                                title: "Pembaruan Data Cloudflare R2 + D1",
                                content: `Terdeteksi revisi data lebih baru (v${remoteRev}) dari "${cfRes.remoteStatus.updatedByName || 'Perangkat lain'}". Unduh dan sinkronkan sekarang?`,
                                confirmLabel: "Unduh & Sinkronkan",
                                confirmVariant: "primary",
                                onConfirm: async () => {
                                    try {
                                        addToast('Mengunduh snapshot dari Cloudflare R2...', 'info');
                                        const pulled = await pullFromCloudflare();
                                        addToast(`Data berhasil disinkronkan ke revisi v${pulled.revision}.`, 'success');
                                    } catch {
                                        addToast('Gagal mengunduh pembaruan dari Cloudflare.', 'error');
                                    }
                                }
                            });
                            return;
                        }
                    }
                } catch {
                    // Ignore transient boot sync check error
                }
            }

            // 2. Check WebDAV
            if (isWebDavConnected()) {
                try {
                    const davRes = await checkForWebDavUpdates();
                    if (davRes.hasUpdate) {
                        showConfirm({
                            title: "Sinkronisasi Data WebDAV",
                            content: "Terdeteksi berkas backup yang lebih baru di server WebDAV Anda. Apakah Anda ingin mengunduh dan menyinkronkannya ke perangkat ini?",
                            confirmLabel: "Unduh & Sinkronkan",
                            confirmVariant: "primary",
                            onConfirm: async () => {
                                try {
                                    addToast('Mengunduh backup dari WebDAV...', 'info');
                                    await downloadFromWebDav();
                                    addToast('Data berhasil disinkronkan dari WebDAV.', 'success');
                                } catch (err: any) {
                                    addToast(err?.message || 'Gagal menyinkronkan WebDAV.', 'error');
                                }
                            }
                        });
                        return;
                    }
                } catch {
                    // Ignore transient WebDAV check error
                }
            }

            // 3. Check Dropbox
            if (isDropboxConnected()) {
                const hasUpdates = await checkForCloudUpdates();
                if (hasUpdates) {
                    showConfirm({
                        title: "Sinkronisasi Data Dropbox",
                        content: "Terdeteksi data yang lebih baru di Dropbox (mungkin dari perangkat lain). Apakah Anda ingin mengunduhnya? Data lokal saat ini akan ditimpa.",
                        confirmLabel: "Unduh & Sinkronkan",
                        confirmVariant: "primary",
                        onConfirm: async () => {
                            try {
                                addToast('Mengunduh pembaruan dari Dropbox...', 'info');
                                await downloadFromDropbox();
                                addToast('Aplikasi telah disinkronkan dengan Dropbox. Memuat ulang...', 'success');
                                setTimeout(() => window.location.reload(), 1500);
                            } catch {
                                addToast('Gagal menyinkronkan data Dropbox.', 'error');
                            }
                        }
                    });
                }
            }
        }, 1800);

        return () => clearTimeout(timer);
    }, [isMigrating, showConfirm, addToast]);

    // --- Realtime Cloud Auto-Push & Live Polling ---
    useEffect(() => {
        if (isMigrating) return;

        let debounceTimer: ReturnType<typeof setTimeout> | null = null;
        let isPushing = false;

        const handleLocalChange = () => {
            if (!navigator.onLine) return;
            if (debounceTimer) clearTimeout(debounceTimer);

            debounceTimer = setTimeout(async () => {
                if (isPushing || isPullingCfRef.current) return;
                isPushing = true;
                try {
                    const cfConfig = getCloudflareConfig();
                    if (isCloudflareConnected() && cfConfig.realtimeEnabled) {
                        await pushToCloudflare(false).catch(() => {});
                    }
                    const davConfig = getWebDavConfig();
                    if (isWebDavConnected() && davConfig.autoSync) {
                        await uploadToWebDav(false).catch(() => {});
                    }
                } finally {
                    isPushing = false;
                }
            }, 3000);
        };

        const checkRealtimeCfUpdates = async () => {
            if (!navigator.onLine || isPushing || isPullingCfRef.current) return;
            if (!isCloudflareConnected()) return;
            const cfConfig = getCloudflareConfig();
            if (!cfConfig.realtimeEnabled) return;

            try {
                const res = await checkForCloudflareUpdates();
                if (!res.hasUpdate || !res.remoteStatus) return;

                const remoteRev = res.remoteStatus.revision;
                if (navRef.current.view !== 'editor' && !hasUnsavedCloudflareChanges()) {
                    isPullingCfRef.current = true;
                    try {
                        const pulled = await pullFromCloudflare();
                        addToast(`Sinkronisasi realtime: data v${pulled.revision} diperbarui.`, 'info');
                    } finally {
                        isPullingCfRef.current = false;
                    }
                } else if (promptedCfRevRef.current < remoteRev) {
                    promptedCfRevRef.current = remoteRev;
                    showConfirm({
                        title: "Perubahan Baru dari Perangkat Lain",
                        content: `Cloudflare D1 mencatat revisi baru (v${remoteRev}) dari "${res.remoteStatus.updatedByName || 'Perangkat lain'}". Muat perubahan terbaru sekarang?`,
                        confirmLabel: "Muat Sekarang",
                        confirmVariant: "primary",
                        onConfirm: async () => {
                            try {
                                const pulled = await pullFromCloudflare();
                                addToast(`Berhasil memuat revisi v${pulled.revision}.`, 'success');
                            } catch {
                                addToast('Gagal memuat pembaruan Cloudflare.', 'error');
                            }
                        }
                    });
                }
            } catch {
                // Ignore transient poll errors
            }
        };

        const pollSeconds = Math.max(5, getCloudflareConfig().pollIntervalSec || 15);
        const pollTimer = window.setInterval(checkRealtimeCfUpdates, pollSeconds * 1000);

        const onVisibility = () => {
            if (document.visibilityState === 'visible') {
                checkRealtimeCfUpdates();
            }
        };

        window.addEventListener('soalgenius:local-change', handleLocalChange);
        window.addEventListener('focus', checkRealtimeCfUpdates);
        window.addEventListener('online', checkRealtimeCfUpdates);
        document.addEventListener('visibilitychange', onVisibility);

        return () => {
            if (debounceTimer) clearTimeout(debounceTimer);
            window.clearInterval(pollTimer);
            window.removeEventListener('soalgenius:local-change', handleLocalChange);
            window.removeEventListener('focus', checkRealtimeCfUpdates);
            window.removeEventListener('online', checkRealtimeCfUpdates);
            document.removeEventListener('visibilitychange', onVisibility);
        };
    }, [isMigrating, addToast, showConfirm]);

    // --- Unsaved Changes Guard (Before Unload) ---
    useEffect(() => {
        const handleBeforeUnload = (e: BeforeUnloadEvent) => {
            if (hasAnyUnsavedCloudChanges()) {
                e.preventDefault();
                e.returnValue = ''; 
                return '';
            }
        };

        window.addEventListener('beforeunload', handleBeforeUnload);
        return () => window.removeEventListener('beforeunload', handleBeforeUnload);
    }, []);
    
    // --- PWA Auto-Updater (Memastikan pengguna lama & terinstal otomatis mendapat versi terbaru) ---
    useEffect(() => {
        return initPwaAutoUpdater({
            isBusyEditing: () => navRef.current.view === 'editor',
            onUpdating: () => {
                addToast('Memperbarui aplikasi SoalGenius ke versi terbaru...', 'info');
            },
            onUpdateWaiting: (applyUpdate) => {
                showConfirm({
                    title: "Pembaruan Aplikasi Tersedia",
                    content: "Versi terbaru SoalGenius sudah diunduh. Muat ulang sekarang agar pembaruan dan perbaikan langsung aktif?",
                    confirmLabel: "Perbarui Sekarang",
                    onConfirm: applyUpdate,
                });
            },
        });
    }, [addToast, showConfirm]);

    // --- Anonymous Per-Open Active Telemetry (Web, PWA, & Native-ready) ---
    useEffect(() => {
        if (isMigrating) return;

        let localChangeTimer: ReturnType<typeof setTimeout> | null = null;
        const bootTimer = setTimeout(() => {
            void sendAppOpenPing({ reason: 'boot' });
        }, 2500);

        const handleOnline = () => {
            void sendAppOpenPing({ reason: 'online' });
        };

        const handleVisibility = () => {
            if (document.visibilityState === 'visible') {
                void sendAppOpenPing({ reason: 'resume' });
            }
        };

        const handleLocalSettingsChange = () => {
            if (localChangeTimer) clearTimeout(localChangeTimer);
            localChangeTimer = setTimeout(() => {
                void sendAppOpenPing({ reason: 'institution_change' });
            }, 5000);
        };

        const unregisterNative = registerNativeTelemetryLifecycle(() => {
            void sendAppOpenPing({ reason: 'resume' });
        });

        window.addEventListener('online', handleOnline);
        document.addEventListener('visibilitychange', handleVisibility);
        window.addEventListener('soalgenius:local-change', handleLocalSettingsChange);

        return () => {
            clearTimeout(bootTimer);
            if (localChangeTimer) clearTimeout(localChangeTimer);
            unregisterNative();
            window.removeEventListener('online', handleOnline);
            document.removeEventListener('visibilitychange', handleVisibility);
            window.removeEventListener('soalgenius:local-change', handleLocalSettingsChange);
        };
    }, [isMigrating]);

    // Helper untuk push history — update state secara atomik
    const pushViewHistory = useCallback((targetView: View, extra: Partial<Omit<NavState, 'view'>> = {}) => {
        const newNav: NavState = {
            view: targetView,
            examId: extra.examId ?? null,
            settingsTab: extra.settingsTab ?? 'general',
        };
        const historyState: HistoryState = { view: targetView, examId: newNav.examId, settingsTab: newNav.settingsTab };
        window.history.pushState(historyState, '', '');
        setNav(newNav);
    }, []);

    const handleNavigate = useCallback((newView: View) => {
        pushViewHistory(newView);
    }, [pushViewHistory]);

    const handleEditExam = useCallback((id: string) => { 
        pushViewHistory('editor', { examId: id });
    }, [pushViewHistory]);

    const handlePreviewExam = useCallback((id: string) => { 
        pushViewHistory('preview', { examId: id });
    }, [pushViewHistory]);
    
    // Special handler to jump to Cloud Settings
    const handleOpenCloudSettings = useCallback(() => {
        pushViewHistory('settings', { settingsTab: 'cloud' });
    }, [pushViewHistory]);

    const handleCreateExam = useCallback(async () => {
        const newExam: Exam = {
            id: crypto.randomUUID(),
            title: 'Ujian Baru Tanpa Judul',
            subject: '',
            class: '',
            date: new Date().toISOString().split('T')[0],
            waktuUjian: '90 Menit',
            keterangan: '',
            instructions: '1. Berdoalah sebelum mengerjakan soal.\n2. Jawablah pertanyaan dengan jujur dan teliti.',
            sections: [{
                id: crypto.randomUUID(),
                instructions: 'I. (Instruksi akan muncul di sini saat soal pertama ditambahkan)',
                questions: []
            }],
            status: 'draft',
            direction: 'ltr',
            layoutColumns: 1,
        };
        try {
            await saveExam(newExam);
            addToast('Ujian baru berhasil dibuat.', 'success');
            pushViewHistory('editor', { examId: newExam.id });
        } catch (error) {
            console.error("Gagal membuat ujian baru:", error);
            addToast('Gagal membuat ujian baru.', 'error');
        }
    }, [addToast, pushViewHistory]);

    const handleCreateExamFromBank = useCallback(async (newExam: Exam) => {
        try {
            await saveExam(newExam);
            addToast('Naskah ujian berhasil dibuat dari Bank Soal!', 'success');
            pushViewHistory('editor', { examId: newExam.id });
        } catch (error) {
            console.error("Gagal membuat ujian dari Bank Soal:", error);
            addToast('Gagal membuat ujian dari Bank Soal.', 'error');
        }
    }, [addToast, pushViewHistory]);

    const handleBackToArchive = useCallback(() => {
        // Panggil history.back() — akan memicu popstate yang handle state secara atomik
        window.history.back();
    }, []);

    if (isMigrating) {
        return (
            <div className="flex h-screen w-screen items-center justify-center bg-[var(--bg-primary)] text-[var(--text-primary)]">
                <div className="text-center">
                    <div className="text-2xl font-bold">Soal<span className="text-[var(--text-accent)]">Genius</span></div>
                    <p className="mt-2 text-sm text-[var(--text-secondary)]">Mempersiapkan data Anda...</p>
                </div>
            </div>
        );
    }
    
    if (nav.view === 'editor' && nav.examId) {
        return <EditorView examId={nav.examId} onBack={handleBackToArchive} onPreview={() => handlePreviewExam(nav.examId!)} />;
    }
    
    if (nav.view === 'preview' && nav.examId) {
        return <PreviewView examId={nav.examId} onBack={handleBackToArchive} />;
    }
    
    return (
        <MainLayout 
            currentView={nav.view} 
            onNavigate={handleNavigate}
            onOpenCloudSettings={handleOpenCloudSettings}
        >
            {nav.view === 'archive' && <ArchiveView onEditExam={handleEditExam} onCreateExam={handleCreateExam} onPreviewExam={handlePreviewExam} />}
            {nav.view === 'settings' && <SettingsView initialTab={nav.settingsTab} />}
            {nav.view === 'bank' && (
                <QuestionBankView 
                    onNavigateToCommunity={() => handleNavigate('community')} 
                    onCreateExam={handleCreateExamFromBank}
                />
            )}
            {nav.view === 'community' && <CommunityView onEditExam={handleEditExam} onNavigateToBank={() => handleNavigate('bank')} />}
            {nav.view === 'help' && <HelpView onNavigate={handleNavigate} />}
        </MainLayout>
    );
}

interface ErrorBoundaryProps {
    children?: React.ReactNode;
}

interface ErrorBoundaryState {
    hasError: boolean;
    error: Error | null;
}

class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
    state: ErrorBoundaryState = { hasError: false, error: null };
    props: ErrorBoundaryProps;

    constructor(props: ErrorBoundaryProps) {
        super(props);
        this.state = { hasError: false, error: null };
    }

    static getDerivedStateFromError(error: Error): ErrorBoundaryState {
        return { hasError: true, error };
    }

    componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
        console.error("Uncaught application error:", error, errorInfo);
    }

    handleReload = () => {
        window.location.reload();
    };

    render() {
        if (this.state.hasError) {
            return (
                <div className="flex h-screen w-screen items-center justify-center bg-[var(--bg-primary)] p-4 text-[var(--text-primary)]">
                    <div className="max-w-md rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-secondary)] p-6 text-center shadow-lg">
                        <div className="text-xl font-bold text-red-500">Terjadi Kesalahan</div>
                        <p className="mt-2 text-sm text-[var(--text-secondary)]">
                            {this.state.error?.message || "Aplikasi mengalami kendala saat memuat komponen."}
                        </p>
                        <button
                            onClick={this.handleReload}
                            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
                        >
                            Muat Ulang Aplikasi
                        </button>
                    </div>
                </div>
            );
        }
        return this.props.children;
    }
}

export default function App() {
    return (
        <ErrorBoundary>
            <ThemeProvider>
                <ModalProvider>
                    <ToastProvider>
                        <AppContent />
                    </ToastProvider>
                </ModalProvider>
            </ThemeProvider>
        </ErrorBoundary>
    );
}
