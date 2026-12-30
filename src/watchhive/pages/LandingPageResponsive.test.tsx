import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LandingPage } from './LandingPage';
import { DonationButton } from '../components/common/DonationButton';

vi.mock('../contexts', () => ({
    useUI: () => ({ isModalOpen: false }),
}));

describe('LandingPage & public chrome mobile responsiveness', () => {
    beforeEach(() => {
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
        globalThis.IntersectionObserver = class {
            observe() {}
            unobserve() {}
            disconnect() {}
        } as unknown as typeof IntersectionObserver;
        localStorage.clear();
    });

    it('offsets fixed navigation below install banner and protects mobile compact controls', () => {
        const { container } = render(
            <MemoryRouter>
                <LandingPage />
            </MemoryRouter>
        );

        const nav = container.querySelector('nav');
        expect(nav).not.toBeNull();
        expect(nav?.style.top).toBe('var(--wh-install-banner-h, 0px)');

        const replyInput = screen.getByPlaceholderText('Write a friendly reply...');
        expect(replyInput.className).toContain('min-w-0');

        const replyButton = screen.getByRole('button', { name: 'Reply' });
        expect(replyButton.className).toContain('!min-h-0');

        const stepOnePill = screen.getByRole('button', { name: '01 Log & Rate' });
        expect(stepOnePill.className).toContain('!min-h-0');
        expect(stepOnePill.className).toContain('!min-w-0');

        const heroCtaGroup = screen.getByRole('link', { name: /Get Started Free/i }).parentElement;
        expect(heroCtaGroup?.className).toContain('sm:max-w-none');

        const playStoreLink = screen.getByRole('link', { name: /Get it on Google Play/i });
        expect(playStoreLink).toHaveAttribute(
            'href',
            'https://play.google.com/store/apps/details?id=com.watchhive.watchhive_mobile'
        );

        const iosLink = screen.getByRole('link', { name: /Join iOS Beta/i });
        expect(iosLink).toHaveAttribute('href', 'https://testflight.apple.com/join/XDsKTjPz');
    });

    it('hides DonationButton on mobile when hideOnMobile is true', () => {
        const { container, rerender } = render(<DonationButton hideOnMobile />);
        const wrapperHidden = container.querySelector('.donation-wrapper');
        expect(wrapperHidden).not.toBeNull();
        expect(wrapperHidden?.className).toContain('donation-wrapper--hide-mobile');

        rerender(<DonationButton />);
        const wrapperVisible = container.querySelector('.donation-wrapper');
        expect(wrapperVisible?.className).not.toContain('donation-wrapper--hide-mobile');
    });
});
