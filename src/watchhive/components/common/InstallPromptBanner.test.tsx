import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { InstallPromptBanner } from './InstallPromptBanner';
import { ANDROID_STORE_URL, IOS_TESTFLIGHT_URL } from '../../utils/seo';
import * as swReg from '../../../serviceWorkerRegistration';

vi.mock('../../../serviceWorkerRegistration', () => ({
    isInstallPromptReady: vi.fn(() => true),
    showInstallPrompt: vi.fn(async () => 'dismissed'),
}));

describe('InstallPromptBanner multi-platform install choices', () => {
    beforeEach(() => {
        localStorage.clear();
        vi.clearAllMocks();
        Object.defineProperty(window, 'matchMedia', {
            writable: true,
            value: vi.fn().mockImplementation((query: string) => ({
                matches: false,
                media: query,
                onchange: null,
                addListener: vi.fn(),
                removeListener: vi.fn(),
                addEventListener: vi.fn(),
                removeEventListener: vi.fn(),
                dispatchEvent: vi.fn(),
            })),
        });
    });

    it('lets users choose Android Play Store, iOS TestFlight, or Instant Web App (PWA)', async () => {
        render(<InstallPromptBanner />);

        const banner = screen.getByRole('region', { name: /Install WatchersHive App/i });
        expect(banner).toBeInTheDocument();

        const quickPlay = screen.getByRole('link', { name: /Google Play|Play Store/i });
        expect(quickPlay).toHaveAttribute('href', ANDROID_STORE_URL);

        const quickTestFlight = screen.getByRole('link', { name: /TestFlight/i });
        expect(quickTestFlight).toHaveAttribute('href', IOS_TESTFLIGHT_URL);

        fireEvent.click(screen.getByRole('button', { name: /Get App/i }));

        const dialog = screen.getByRole('dialog');
        expect(dialog).toBeInTheDocument();

        const androidOption = screen.getByRole('link', { name: /Android App/i });
        expect(androidOption).toHaveAttribute('href', ANDROID_STORE_URL);

        const iosOption = screen.getByRole('link', { name: /iOS App/i });
        expect(iosOption).toHaveAttribute('href', IOS_TESTFLIGHT_URL);

        const pwaOption = screen.getByRole('button', { name: /Instant Web App/i });
        fireEvent.click(pwaOption);
        expect(swReg.showInstallPrompt).toHaveBeenCalled();

        fireEvent.keyDown(document, { key: 'Escape' });
        expect(screen.queryByRole('dialog')).toBeNull();
    });
});
