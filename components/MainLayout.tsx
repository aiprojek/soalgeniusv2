import React, { useState, useEffect, useRef, useCallback } from 'react';
import type { View } from '../App';
import { useModal } from '../contexts/ModalContext';
import { useToast } from '../contexts/ToastContext';
import {
    getActiveCloudProviders,
    uploadToAllConnectedClouds,
    downloadFromPrimaryCloud,
    ActiveCloudProviders
} from '../lib/cloudSync';
import { getCloudflareConfig } from '../lib/cloudflareSync';
import { 
    ArchiveIcon, BankIcon, SettingsIcon, HelpIcon, GlobeIcon,
    CloudUploadIcon, CloudDownloadIcon, DropboxIcon, CloudCheckIcon, LightningIcon
} from './Icons';

const MainLayout: React.FC<{
    children: React.ReactNode;
    currentView: View;
    onNavigate: (view: View) => void;
    onOpenCloudSettings?: () => void;
}> = ({ children, currentView, onNavigate, onOpenCloudSettings }) => {
    const [activeClouds, setActiveClouds] = useState<ActiveCloudProviders>(() => getActiveCloudProviders());
    const [isCfRealtime, setIsCfRealtime] = useState(false);
    const [isSyncBusy, setIsSyncBusy] = useState(false);
    
    // Cloud Menu State
    const [isCloudMenuOpen, setIsCloudMenuOpen] = useState(false);
    const cloudMenuRef = useRef<HTMLDivElement>(null);

    const { showConfirm } = useModal();
    const { addToast } = useToast();

    const refreshCloudStatus = useCallback(() => {
        const providers = getActiveCloudProviders();
        setActiveClouds(providers);
        setIsCfRealtime(providers.cloudflare && getCloudflareConfig().realtimeEnabled);
    }, []);

    // Check cloud provider status on mount, navigation, and sync events
    useEffect(() => {
        refreshCloudStatus();
    }, [currentView, isCloudMenuOpen, refreshCloudStatus]);

    useEffect(() => {
        const handleSyncEvent = () => refreshCloudStatus();
        window.addEventListener('soalgenius:cloud-pulled', handleSyncEvent);
        window.addEventListener('soalgenius:cloud-config-changed', handleSyncEvent);
        return () => {
            window.removeEventListener('soalgenius:cloud-pulled', handleSyncEvent);
            window.removeEventListener('soalgenius:cloud-config-changed', handleSyncEvent);
        };
    }, [refreshCloudStatus]);

    // Handle Click Outside for Cloud Menu
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (cloudMenuRef.current && !cloudMenuRef.current.contains(event.target as Node)) {
                setIsCloudMenuOpen(false);
            }
        };
        if (isCloudMenuOpen) {
            document.addEventListener("mousedown", handleClickOutside);
        }
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, [isCloudMenuOpen]);

    const connectedNames: string[] = [];
    if (activeClouds.cloudflare) connectedNames.push('Cloudflare R2+D1');
    if (activeClouds.webdav) connectedNames.push('WebDAV');
    if (activeClouds.dropbox) connectedNames.push('Dropbox');

    // --- Unified Cloud Actions ---
    const handleCloudUpload = async () => {
        setIsCloudMenuOpen(false);
        showConfirm({
            title: "Sinkronkan ke Cloud (Upload)",
            content: `Ini akan mengunggah data terbaru ke ${connectedNames.join(', ')}. Lanjutkan?`,
            confirmLabel: "Upload Sekarang",
            onConfirm: async () => {
                setIsSyncBusy(true);
                try {
                    addToast('Mengunggah data ke cloud...', 'info');
                    const { succeeded, failed } = await uploadToAllConnectedClouds();
                    if (succeeded.length > 0) {
                        addToast(`Berhasil sinkron ke ${succeeded.join(', ')}.`, 'success');
                    }
                    if (failed.length > 0) {
                        addToast(`Sebagian gagal: ${failed.join(' | ')}`, 'error');
                    }
                } catch (error: any) {
                    addToast(error?.message || 'Gagal upload ke cloud.', 'error');
                } finally {
                    setIsSyncBusy(false);
                }
            }
        });
    };

    const handleCloudDownload = async () => {
        setIsCloudMenuOpen(false);
        const primaryName = connectedNames[0] || 'Cloud';
        showConfirm({
            title: `Restore dari ${primaryName}`,
            content: `PERINGATAN: Semua data di perangkat ini akan DITIMPA dengan data terbaru dari ${primaryName}. Pastikan Anda sudah backup jika diperlukan.`,
            confirmVariant: 'danger',
            confirmLabel: "Unduh & Timpa",
            onConfirm: async () => {
                setIsSyncBusy(true);
                try {
                    addToast(`Mengunduh data dari ${primaryName}...`, 'info');
                    const providerName = await downloadFromPrimaryCloud();
                    addToast(`Data berhasil dipulihkan dari ${providerName}.`, 'success');
                } catch (error: any) {
                    addToast(error?.message || 'Gagal memulihkan data dari cloud.', 'error');
                } finally {
                    setIsSyncBusy(false);
                }
            }
        });
    };
    
    const handleOpenCloudSettingsClick = () => {
        setIsCloudMenuOpen(false);
        if (onOpenCloudSettings) onOpenCloudSettings();
    };
    
    const handleHelp = () => {
        onNavigate('help');
    };

    const sidebarItems = [
        { id: 'archive', label: 'Arsip Soal', icon: ArchiveIcon, action: () => onNavigate('archive') },
        { id: 'bank', label: 'Bank Soal', icon: BankIcon, action: () => onNavigate('bank') },
        { id: 'community', label: 'Pusat Berbagi MGMP', icon: GlobeIcon, action: () => onNavigate('community') },
        { id: 'settings', label: 'Pengaturan', icon: SettingsIcon, action: () => onNavigate('settings') },
        { id: 'help', label: 'Bantuan', icon: HelpIcon, action: handleHelp },
    ];

    return (
        <div className="app-shell-page min-h-screen flex flex-col">
            {/* Main Page Content */}
            <div className="flex flex-col flex-grow">
                {/* Changed z-10 to z-20 to stack above page content sticky headers */}
                <header className="sticky top-0 z-20 border-b border-[var(--border-primary)] bg-[color:color-mix(in_srgb,var(--bg-secondary)_88%,transparent)] backdrop-blur-md">
                    <div className="mx-auto flex w-full max-w-7xl 2xl:max-w-[1536px] justify-between items-center gap-2 px-2.5 py-2.5 sm:gap-3 sm:px-4 sm:py-3 md:px-5 lg:px-6 2xl:px-8">
                        <div className="min-w-0">
                            <h1 className="text-lg font-bold tracking-tight text-[var(--text-primary)] sm:text-xl md:text-2xl">
                                Soal<span className="text-[var(--text-accent)]">Genius</span>
                            </h1>
                            <p className="hidden sm:block text-xs text-[var(--text-secondary)]">
                                Editor soal yang ringan, dan fokus
                            </p>
                        </div>
                        
                        <div className="flex items-center gap-2">
                            {/* Desktop Header Navigation (Moved here to group with icons) */}
                            <nav className="hidden md:flex items-center space-x-1 mr-2">
                                {sidebarItems.map(item => (
                                    <div key={item.id} className="relative group">
                                        <button 
                                            onClick={item.action} 
                                            className={`p-3 rounded-full transition-colors duration-200 ${currentView === item.id ? 'bg-blue-100 dark:bg-blue-900/50 text-blue-600 dark:text-blue-300' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'}`}
                                            aria-label={item.label}
                                            aria-current={currentView === item.id ? 'page' : undefined}
                                        >
                                            <item.icon className="text-xl" />
                                        </button>
                                        <div className="absolute top-full right-1/2 translate-x-1/2 mt-2 w-max bg-[var(--bg-secondary)] text-[var(--text-primary)] text-xs rounded py-1 px-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none z-50 shadow-lg border border-[var(--border-primary)]">
                                            {item.label}
                                        </div>
                                    </div>
                                ))}
                            </nav>

                            {/* Cloud Sync Header Button */}
                            <div className="relative" ref={cloudMenuRef}>
                                <button 
                                    onClick={() => activeClouds.anyConnected ? setIsCloudMenuOpen(!isCloudMenuOpen) : handleOpenCloudSettingsClick()}
                                    disabled={isSyncBusy}
                                    className={`app-control relative p-2 transition-colors sm:p-2.5 ${activeClouds.anyConnected ? 'text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20' : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'}`}
                                    title={activeClouds.anyConnected ? `Cloud Sync (${connectedNames.join(', ')})` : "Atur Sinkronisasi Cloud"}
                                >
                                    {activeClouds.anyConnected ? <CloudCheckIcon className="text-lg sm:text-xl" /> : <DropboxIcon className="text-lg sm:text-xl" />}
                                    {activeClouds.anyConnected && (
                                        <span className={`absolute top-1 right-1 w-2 h-2 rounded-full border border-white dark:border-slate-800 ${isCfRealtime ? 'bg-emerald-500 animate-pulse' : 'bg-green-500'}`}></span>
                                    )}
                                </button>

                                {/* Dropdown Menu */}
                                {isCloudMenuOpen && activeClouds.anyConnected && (
                                    <div className="absolute right-0 mt-2 w-72 bg-[var(--bg-secondary)] rounded-2xl border border-[var(--border-primary)] z-20 overflow-hidden" style={{ boxShadow: 'var(--shadow-soft)' }}>
                                        <div className="p-3 border-b border-[var(--border-primary)] bg-[var(--bg-tertiary)] space-y-1.5">
                                            <div className="flex items-center justify-between gap-2">
                                                <div className="flex items-center gap-2">
                                                    <CloudCheckIcon className="text-green-600" />
                                                    <span className="text-sm font-semibold text-[var(--text-primary)]">Sinkronisasi Cloud Aktif</span>
                                                </div>
                                                {isCfRealtime && (
                                                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                                                        <LightningIcon className="text-[10px]" />
                                                        Realtime
                                                    </span>
                                                )}
                                            </div>
                                            <div className="flex flex-wrap gap-1">
                                                {connectedNames.map((name) => (
                                                    <span key={name} className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[var(--bg-secondary)] border border-[var(--border-primary)] text-[var(--text-secondary)]">
                                                        {name}
                                                    </span>
                                                ))}
                                            </div>
                                        </div>
                                        <div className="p-2 space-y-1">
                                            <button onClick={handleCloudUpload} disabled={isSyncBusy} className="w-full text-left flex items-center gap-3 px-3 py-2 text-sm text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] rounded-md disabled:opacity-50">
                                                <CloudUploadIcon className="text-blue-500" />
                                                <div className="flex flex-col">
                                                    <span className="font-medium text-[var(--text-primary)]">Sinkronkan ke Cloud</span>
                                                    <span className="text-[10px] text-[var(--text-muted)]">Upload ke semua layanan terhubung</span>
                                                </div>
                                            </button>
                                            <button onClick={handleCloudDownload} disabled={isSyncBusy} className="w-full text-left flex items-center gap-3 px-3 py-2 text-sm text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] rounded-md disabled:opacity-50">
                                                <CloudDownloadIcon className="text-green-500" />
                                                <div className="flex flex-col">
                                                    <span className="font-medium text-[var(--text-primary)]">Pulihkan dari Cloud</span>
                                                    <span className="text-[10px] text-[var(--text-muted)]">Ambil dari {connectedNames[0]}</span>
                                                </div>
                                            </button>
                                        </div>
                                        <div className="border-t border-[var(--border-primary)] p-2">
                                            <button onClick={handleOpenCloudSettingsClick} className="w-full text-center text-xs font-semibold text-[var(--text-accent)] hover:underline py-1">
                                                Pengaturan Cloud Lengkap
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>

                        </div>
                    </div>
                </header>
                <main className="mx-auto w-full max-w-7xl 2xl:max-w-[1536px] flex-grow px-2.5 py-3 sm:px-4 sm:py-4 md:px-5 md:py-6 lg:px-6 2xl:px-8 app-bottom-safe transition-all">
                    {children}
                </main>
                <footer className="text-center py-4 px-4 text-xs sm:text-sm text-[var(--text-secondary)] bg-[var(--bg-tertiary)] border-t border-[var(--border-primary)] mb-14 md:mb-0">
                    © {new Date().getFullYear()} SoalGenius. Dibuat dengan ❤️ untuk para pendidik.
                </footer>

                <nav className="app-mobile-nav fixed inset-x-0 bottom-0 z-20 border-t border-[var(--border-primary)] bg-[color:color-mix(in_srgb,var(--bg-secondary)_92%,transparent)] backdrop-blur-md md:hidden">
                    <div className="grid grid-cols-5 gap-0.5 px-1 py-1.5 sm:px-2 sm:py-2">
                        {sidebarItems.map(item => {
                            const isActive = currentView === item.id;
                            return (
                                <button
                                    key={item.id}
                                    onClick={item.action}
                                    className={`app-control flex flex-col items-center justify-center gap-0.5 px-0.5 py-1.5 text-[9px] font-medium transition-colors sm:gap-1 sm:px-1.5 sm:py-2 sm:text-[11px] ${
                                        isActive
                                            ? 'bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300'
                                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                                    }`}
                                    aria-current={isActive ? 'page' : undefined}
                                >
                                    <item.icon className="text-base sm:text-lg" />
                                    <span className="truncate max-w-full">{item.label.replace('Arsip ', '').replace('Bank ', 'Bank ').replace('Pusat Berbagi MGMP', 'MGMP')}</span>
                                </button>
                            );
                        })}
                    </div>
                </nav>
            </div>
        </div>
    );
};

export default MainLayout;
