import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LoginPage } from './LoginPage';
import { VerifyEmailPage } from './VerifyEmailPage';

vi.mock('../contexts', () => ({
    useAuth: () => ({
        googleLogin: vi.fn(),
        requestEmailOtp: vi.fn(),
        verifyEmailOtp: vi.fn(),
        verifyEmail: vi.fn(),
        resendVerification: vi.fn(),
    }),
}));

vi.mock('../components/auth', () => ({
    GoogleSignInButton: () => <button type="button">Continue with Google</button>,
}));

describe('Web Auth Mobile Thumb-Zone Layout', () => {
    beforeEach(() => {
        localStorage.clear();
    });

    it('LoginPage renders mobile bottom-anchored action dock while preserving centered desktop card classes', () => {
        render(
            <MemoryRouter>
                <LoginPage />
            </MemoryRouter>
        );

        const dock = screen.getByTestId('auth-action-dock');
        expect(dock.className).toContain('mt-auto');
        expect(dock.className).toContain('sm:mt-0');
        expect(dock.className).toContain('rounded-t-[32px]');
        expect(dock.className).toContain('sm:rounded-[32px]');

        expect(screen.getByPlaceholderText('you@example.com')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Continue with Email Code/i })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Continue with Google/i })).toBeInTheDocument();
    });

    it('VerifyEmailPage renders mobile bottom-anchored verification dock with 6 OTP inputs', () => {
        const { container } = render(
            <MemoryRouter initialEntries={['/watch-hive/verify-email?email=bee%40watchershive.com']}>
                <VerifyEmailPage />
            </MemoryRouter>
        );

        const dock = screen.getByTestId('verify-action-dock');
        expect(dock.className).toContain('mt-auto');
        expect(dock.className).toContain('sm:mt-0');
        expect(dock.className).toContain('rounded-t-[32px]');

        const otpInputs = container.querySelectorAll('input[inputmode="numeric"]');
        expect(otpInputs.length).toBe(6);
        expect(screen.getByRole('button', { name: /Verify & Enter Hive/i })).toBeInTheDocument();
    });
});
