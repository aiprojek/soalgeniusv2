export const BUILD_VERSION: string = (import.meta as any).env?.VITE_APP_BUILD_VERSION || '';

export const getOfflineCacheName = (): string => {
    return BUILD_VERSION ? `soalgenius-cache-${BUILD_VERSION}` : 'soalgenius-cache-v13-auto-update';
};

export const isDevOrPreviewHost = (): boolean => {
    if (typeof window === 'undefined') return true;
    const host = window.location.hostname;
    return (
        Boolean((import.meta as any).env?.DEV) ||
        host.includes('ais-dev') ||
        host === 'localhost' ||
        host === '127.0.0.1'
    );
};

export interface VersionCheckResult {
    hasUpdate: boolean;
    currentVersion: string;
    remoteVersion?: string;
    builtAt?: string;
}

const RELOAD_GUARD_KEY = 'soalgenius_pwa_reloaded_version';

const performSafeReload = (targetVersion: string) => {
    try {
        const lastReloaded = sessionStorage.getItem(RELOAD_GUARD_KEY);
        const reloadTag = targetVersion || 'sw-update';
        if (lastReloaded === reloadTag) {
            return false;
        }
        sessionStorage.setItem(RELOAD_GUARD_KEY, reloadTag);
    } catch {
        // Ignore sessionStorage errors
    }
    window.location.reload();
    return true;
};

export const purgeOldAppCaches = async (keepCurrent: boolean = false): Promise<void> => {
    if (typeof window === 'undefined' || !('caches' in window)) return;
    try {
        const currentCache = getOfflineCacheName();
        const keys = await caches.keys();
        await Promise.all(
            keys.map((key) => {
                if (key.startsWith('soalgenius-cache-') && (!keepCurrent || key !== currentCache)) {
                    return caches.delete(key);
                }
                return Promise.resolve(false);
            })
        );
    } catch {
        // Ignore cache purge failure
    }
};

export const checkAppVersionFromServer = async (): Promise<VersionCheckResult> => {
    const currentVersion = BUILD_VERSION;
    if (!currentVersion || isDevOrPreviewHost()) {
        return { hasUpdate: false, currentVersion };
    }

    try {
        const res = await fetch(`./version.json?t=${Date.now()}`, {
            cache: 'no-store',
            headers: {
                'Cache-Control': 'no-cache, no-store, must-revalidate',
                Pragma: 'no-cache',
            },
        });
        if (!res.ok) {
            return { hasUpdate: false, currentVersion };
        }
        const contentType = res.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) {
            return { hasUpdate: false, currentVersion };
        }
        const data = await res.json();
        const remoteVersion = typeof data?.version === 'string' ? data.version.trim() : '';
        if (!remoteVersion) {
            return { hasUpdate: false, currentVersion };
        }

        return {
            hasUpdate: remoteVersion !== currentVersion,
            currentVersion,
            remoteVersion,
            builtAt: data?.builtAt,
        };
    } catch {
        return { hasUpdate: false, currentVersion };
    }
};

export interface PwaAutoUpdaterOptions {
    onUpdating?: (version?: string) => void;
    onUpdateWaiting?: (applyUpdate: () => void) => void;
    isBusyEditing?: () => boolean;
}

export const initPwaAutoUpdater = (options: PwaAutoUpdaterOptions = {}): (() => void) => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
        return () => {};
    }

    if (isDevOrPreviewHost()) {
        navigator.serviceWorker
            .getRegistrations()
            .then((registrations) => {
                for (const reg of registrations) {
                    reg.unregister().catch(() => {});
                }
            })
            .catch(() => {});
        purgeOldAppCaches(false).catch(() => {});
        return () => {};
    }

    let isDisposed = false;
    let isReloading = false;
    let registrationRef: ServiceWorkerRegistration | null = null;
    let lastCheckTime = 0;

    const triggerUpdateApply = (targetVersion = '') => {
        if (isDisposed || isReloading) return;

        if (options.isBusyEditing?.() && options.onUpdateWaiting) {
            options.onUpdateWaiting(() => {
                isReloading = true;
                options.onUpdating?.(targetVersion);
                performSafeReload(targetVersion || String(Date.now()));
            });
            return;
        }

        isReloading = true;
        options.onUpdating?.(targetVersion);
        setTimeout(() => {
            performSafeReload(targetVersion || String(Date.now()));
        }, 350);
    };

    const activateWaitingWorker = (worker: ServiceWorker | null) => {
        if (!worker) return;
        try {
            worker.postMessage({ type: 'SKIP_WAITING' });
        } catch {
            // Ignore postMessage errors
        }
    };

    const checkForUpdates = async (force = false) => {
        if (isDisposed || !navigator.onLine) return;
        const now = Date.now();
        if (!force && now - lastCheckTime < 15000) return;
        lastCheckTime = now;

        try {
            if (registrationRef) {
                await registrationRef.update().catch(() => {});
                if (registrationRef.waiting) {
                    activateWaitingWorker(registrationRef.waiting);
                    return;
                }
            }

            const versionCheck = await checkAppVersionFromServer();
            if (versionCheck.hasUpdate && versionCheck.remoteVersion) {
                if (registrationRef) {
                    await registrationRef.update().catch(() => {});
                    if (registrationRef.waiting) {
                        activateWaitingWorker(registrationRef.waiting);
                        return;
                    }
                }
                // Fallback when SW script update is delayed by browser/CDN cache
                await purgeOldAppCaches(false);
                triggerUpdateApply(versionCheck.remoteVersion);
            }
        } catch {
            // Ignore transient network errors
        }
    };

    const handleControllerChange = () => {
        triggerUpdateApply(BUILD_VERSION ? `${BUILD_VERSION}-sw` : String(Date.now()));
    };

    const handleSwMessage = (event: MessageEvent) => {
        if (event.data?.type === 'SW_UPDATED') {
            const incomingVersion = typeof event.data.version === 'string' ? event.data.version : '';
            if (incomingVersion && !incomingVersion.startsWith('__') && incomingVersion !== BUILD_VERSION) {
                triggerUpdateApply(incomingVersion);
            }
        }
    };

    const handleVisibilityChange = () => {
        if (document.visibilityState === 'visible') {
            checkForUpdates(false);
        }
    };

    const handleFocus = () => {
        checkForUpdates(false);
    };

    const handleOnline = () => {
        checkForUpdates(true);
    };

    navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange);
    navigator.serviceWorker.addEventListener('message', handleSwMessage);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('online', handleOnline);

    const intervalId = window.setInterval(() => {
        checkForUpdates(false);
    }, 15 * 60 * 1000);

    (async () => {
        try {
            const registration = await navigator.serviceWorker.register('./sw.js', {
                updateViaCache: 'none',
            });
            if (isDisposed) return;
            registrationRef = registration;

            // If an update was downloaded in background on a previous session, activate immediately
            if (registration.waiting) {
                activateWaitingWorker(registration.waiting);
            }

            registration.addEventListener('updatefound', () => {
                const installingWorker = registration.installing;
                if (!installingWorker) return;
                installingWorker.addEventListener('statechange', () => {
                    if (installingWorker.state === 'installed' && navigator.serviceWorker.controller) {
                        activateWaitingWorker(installingWorker);
                    }
                });
            });

            // Proactive initial update check
            await checkForUpdates(true);
        } catch (error) {
            console.warn('Service worker registration note:', error);
        }
    })();

    return () => {
        isDisposed = true;
        window.clearInterval(intervalId);
        navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange);
        navigator.serviceWorker.removeEventListener('message', handleSwMessage);
        document.removeEventListener('visibilitychange', handleVisibilityChange);
        window.removeEventListener('focus', handleFocus);
        window.removeEventListener('online', handleOnline);
    };
};

export const forceCheckForAppUpdate = async (): Promise<{
    status: 'updated' | 'up_to_date' | 'preview' | 'unsupported' | 'offline';
    currentVersion: string;
    remoteVersion?: string;
}> => {
    const currentVersion = BUILD_VERSION || 'dev';
    if (isDevOrPreviewHost()) {
        return { status: 'preview', currentVersion };
    }
    if (!navigator.onLine) {
        return { status: 'offline', currentVersion };
    }

    try {
        let foundWaiting = false;
        if ('serviceWorker' in navigator) {
            const reg = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
            await reg.update().catch(() => {});
            if (reg.waiting) {
                foundWaiting = true;
                reg.waiting.postMessage({ type: 'SKIP_WAITING' });
            } else if (reg.installing) {
                foundWaiting = true;
            }
        }

        const versionCheck = await checkAppVersionFromServer();
        if (foundWaiting || (versionCheck.hasUpdate && versionCheck.remoteVersion)) {
            await purgeOldAppCaches(false);
            setTimeout(() => {
                try {
                    sessionStorage.removeItem(RELOAD_GUARD_KEY);
                } catch {}
                window.location.reload();
            }, 600);
            return {
                status: 'updated',
                currentVersion,
                remoteVersion: versionCheck.remoteVersion,
            };
        }

        return {
            status: 'up_to_date',
            currentVersion,
            remoteVersion: versionCheck.remoteVersion,
        };
    } catch {
        return { status: 'up_to_date', currentVersion };
    }
};
