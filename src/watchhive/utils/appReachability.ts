import { ANDROID_PACKAGE, IOS_STORE_URL, SITE_ORIGIN } from './seo';

export const CANONICAL_APP_HOST = new URL(SITE_ORIGIN).host; // www.watchershive.com

export function normalizeAppPath(rawPath: string): string {
    return (rawPath || '').replace(/^\/+/, '');
}

export function buildAndroidIntentUrl(rawPath: string): string {
    const cleanPath = normalizeAppPath(rawPath);
    return `intent://${CANONICAL_APP_HOST}/${cleanPath}#Intent;scheme=https;package=${ANDROID_PACKAGE};end`;
}

export function buildCustomSchemeUrl(rawPath: string): string {
    const cleanPath = normalizeAppPath(rawPath);
    return `watchershive://${cleanPath}`;
}

export interface OpenNativeAppOptions {
    rawPath: string;
    isAndroid: boolean;
    isIOS: boolean;
    /** When true, redirects iOS Safari to App Store if the custom scheme did not background the tab. */
    fallbackToStore?: boolean;
}

/**
 * Attempts to open the native WatchersHive mobile app for the current deep-link path.
 * Uses verified www.watchershive.com Android App Links Intent and iOS custom scheme
 * with optional App Store fallback.
 */
export function openNativeApp({
    rawPath,
    isAndroid,
    isIOS,
    fallbackToStore = false,
}: OpenNativeAppOptions): void {
    if (typeof window === 'undefined') return;

    if (isAndroid) {
        window.location.href = buildAndroidIntentUrl(rawPath);
        setTimeout(() => {
            window.location.href = buildCustomSchemeUrl(rawPath);
        }, 800);
        return;
    }

    const customUrl = buildCustomSchemeUrl(rawPath);
    if (isIOS && fallbackToStore) {
        let appOpened = false;
        const markOpened = () => {
            if (document.visibilityState === 'hidden') {
                appOpened = true;
            }
        };
        const markPageHide = () => {
            appOpened = true;
        };

        document.addEventListener('visibilitychange', markOpened);
        window.addEventListener('pagehide', markPageHide);

        window.location.href = customUrl;

        setTimeout(() => {
            document.removeEventListener('visibilitychange', markOpened);
            window.removeEventListener('pagehide', markPageHide);
            if (!appOpened && document.visibilityState === 'visible') {
                window.location.href = IOS_STORE_URL;
            }
        }, 1400);
        return;
    }

    window.location.href = customUrl;
}
