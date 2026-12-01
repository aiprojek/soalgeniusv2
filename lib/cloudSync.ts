import {
    isDropboxConnected,
    hasUnsavedLocalChanges as hasDropboxUnsaved,
    uploadToDropbox,
    downloadFromDropbox,
} from './dropbox';
import {
    isWebDavConnected,
    hasUnsavedWebDavChanges,
    uploadToWebDav,
    downloadFromWebDav,
} from './webdav';
import {
    isCloudflareConnected,
    hasUnsavedCloudflareChanges,
    pushToCloudflare,
    pullFromCloudflare,
} from './cloudflareSync';

export type CloudProviderId = 'cloudflare' | 'webdav' | 'dropbox';

export interface ActiveCloudProviders {
    cloudflare: boolean;
    webdav: boolean;
    dropbox: boolean;
    anyConnected: boolean;
}

export const getActiveCloudProviders = (): ActiveCloudProviders => {
    const cloudflare = isCloudflareConnected();
    const webdav = isWebDavConnected();
    const dropbox = isDropboxConnected();
    return {
        cloudflare,
        webdav,
        dropbox,
        anyConnected: cloudflare || webdav || dropbox,
    };
};

export const hasAnyUnsavedCloudChanges = (): boolean => {
    return (
        hasDropboxUnsaved() ||
        hasUnsavedWebDavChanges() ||
        hasUnsavedCloudflareChanges()
    );
};

export const uploadToAllConnectedClouds = async (): Promise<{
    succeeded: string[];
    failed: string[];
}> => {
    const active = getActiveCloudProviders();
    const succeeded: string[] = [];
    const failed: string[] = [];

    if (active.cloudflare) {
        try {
            await pushToCloudflare(true);
            succeeded.push('Cloudflare R2 + D1');
        } catch (err: any) {
            failed.push(`Cloudflare: ${err?.message || 'Gagal'}`);
        }
    }

    if (active.webdav) {
        try {
            await uploadToWebDav();
            succeeded.push('WebDAV');
        } catch (err: any) {
            failed.push(`WebDAV: ${err?.message || 'Gagal'}`);
        }
    }

    if (active.dropbox) {
        try {
            await uploadToDropbox();
            succeeded.push('Dropbox');
        } catch (err: any) {
            failed.push(`Dropbox: ${err?.message || 'Gagal'}`);
        }
    }

    return { succeeded, failed };
};

export const downloadFromPrimaryCloud = async (): Promise<string> => {
    const active = getActiveCloudProviders();
    if (active.cloudflare) {
        await pullFromCloudflare();
        return 'Cloudflare R2 + D1';
    }
    if (active.webdav) {
        await downloadFromWebDav();
        return 'WebDAV';
    }
    if (active.dropbox) {
        await downloadFromDropbox();
        return 'Dropbox';
    }
    throw new Error('Tidak ada layanan sinkronisasi cloud yang terhubung.');
};
