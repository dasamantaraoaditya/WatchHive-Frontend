import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
    buildAndroidIntentUrl,
    buildCustomSchemeUrl,
    openNativeApp,
} from './appReachability';
import { IOS_STORE_URL } from './seo';

describe('App Reachability & Dynamic Sitemap Guard', () => {
    const originalLocation = window.location;

    beforeEach(() => {
        vi.useFakeTimers();
        Object.defineProperty(window, 'location', {
            configurable: true,
            value: { href: 'https://www.watchershive.com/' },
        });
    });

    afterEach(() => {
        vi.useRealTimers();
        Object.defineProperty(window, 'location', {
            configurable: true,
            value: originalLocation,
        });
    });

    it('builds Android Intent URI targeting verified www.watchershive.com host', () => {
        expect(buildAndroidIntentUrl('/watch-hive/details/movie/550')).toBe(
            'intent://www.watchershive.com/watch-hive/details/movie/550#Intent;scheme=https;package=com.watchhive.watchhive_mobile;end'
        );
    });

    it('builds custom scheme URL without leading slash', () => {
        expect(buildCustomSchemeUrl('/watch-hive/profile/u123')).toBe(
            'watchershive://watch-hive/profile/u123'
        );
    });

    it('redirects iOS Safari to App Store when fallbackToStore=true and app does not background tab', () => {
        Object.defineProperty(document, 'visibilityState', {
            configurable: true,
            value: 'visible',
        });

        openNativeApp({
            rawPath: '/watch-hive/details/movie/550',
            isAndroid: false,
            isIOS: true,
            fallbackToStore: true,
        });

        expect(window.location.href).toBe('watchershive://watch-hive/details/movie/550');

        vi.advanceTimersByTime(1400);
        expect(window.location.href).toBe(IOS_STORE_URL);
    });

    it('cancels iOS App Store fallback when native app opens and hides document', () => {
        Object.defineProperty(document, 'visibilityState', {
            configurable: true,
            value: 'visible',
        });

        openNativeApp({
            rawPath: '/watch-hive/details/movie/550',
            isAndroid: false,
            isIOS: true,
            fallbackToStore: true,
        });

        Object.defineProperty(document, 'visibilityState', {
            configurable: true,
            value: 'hidden',
        });
        document.dispatchEvent(new Event('visibilitychange'));

        vi.advanceTimersByTime(1500);
        expect(window.location.href).toBe('watchershive://watch-hive/details/movie/550');
    });

    it('does not keep a static public/sitemap.xml that shadows /api/sitemap rewrite', () => {
        const staticSitemapPath = path.resolve(process.cwd(), 'public/sitemap.xml');
        expect(fs.existsSync(staticSitemapPath)).toBe(false);
    });
});
