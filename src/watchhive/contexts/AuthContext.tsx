import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import axios from 'axios';
import { authService, userService } from '../services';
import apiClient, { SESSION_EXPIRED_EVENT } from '../services/api';
import { AuthContextType, LoginCredentials, RegisterData, AuthResponse } from '../types';

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const [user, setUser] = useState<AuthResponse['user'] | null>(() => {
        try {
            const stored = localStorage.getItem('user');
            return stored ? JSON.parse(stored) : null;
        } catch {
            return null;
        }
    });
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        // Keep React auth state synced when API interceptor or another tab expires/clears the session
        const handleSessionExpired = () => {
            setUser(null);
            localStorage.removeItem('user');
        };
        const handleStorage = (event: StorageEvent) => {
            if (event.key === 'user' && event.newValue === null) {
                setUser(null);
            } else if (
                (event.key === 'accessToken' || event.key === 'refreshToken') &&
                !localStorage.getItem('accessToken') &&
                !localStorage.getItem('refreshToken')
            ) {
                setUser(null);
                localStorage.removeItem('user');
            }
        };

        window.addEventListener(SESSION_EXPIRED_EVENT, handleSessionExpired);
        window.addEventListener('storage', handleStorage);

        // Check if user is already logged in
        const checkAuth = async () => {
            const isAuth = authService.isAuthenticated();
            if (!isAuth) {
                // Never leave stale cached user profile behind when tokens are absent
                apiClient.clearSession();
                setUser(null);
                setIsLoading(false);
                return;
            }

            try {
                await apiClient.ensureFreshTokenIfNeeded();
                // Always sync with backend on load to get fresh stats/data (including hasGoogleLinked/hasPassword)
                const freshUser = await userService.getMe();
                setUser(freshUser);
                localStorage.setItem('user', JSON.stringify(freshUser));
            } catch (error) {
                console.error('Failed to sync user data on load', error);
                const status = axios.isAxiosError(error) ? error.response?.status : undefined;
                if (status === 401 || status === 403) {
                    apiClient.clearSession();
                    setUser(null);
                } else {
                    // Fallback to stored user only on transient network/server errors
                    try {
                        const storedUser = localStorage.getItem('user');
                        if (storedUser) {
                            setUser(JSON.parse(storedUser));
                        }
                    } catch {
                        setUser(null);
                    }
                }
            } finally {
                setIsLoading(false);
            }
        };

        checkAuth();

        return () => {
            window.removeEventListener(SESSION_EXPIRED_EVENT, handleSessionExpired);
            window.removeEventListener('storage', handleStorage);
        };
    }, []);

    const login = async (credentials: LoginCredentials) => {
        const response = await authService.login(credentials);
        setUser(response.user);
        localStorage.setItem('user', JSON.stringify(response.user));
        try {
            const freshUser = await userService.getMe();
            setUser(freshUser);
            localStorage.setItem('user', JSON.stringify(freshUser));
        } catch (_) {}
    };

    const register = async (data: RegisterData) => {
        return authService.register(data);
    };

    const verifyEmail = async (token: string, email?: string) => {
        const response = await authService.verifyEmail(token, email);
        setUser(response.user);
        localStorage.setItem('user', JSON.stringify(response.user));
        try {
            const freshUser = await userService.getMe();
            setUser(freshUser);
            localStorage.setItem('user', JSON.stringify(freshUser));
        } catch (_) {}
        return response;
    };

    const resendVerification = async (email: string) => {
        return authService.resendVerification(email);
    };

    const googleLogin = async (idToken: string) => {
        const response = await authService.googleLogin(idToken);
        setUser(response.user);
        localStorage.setItem('user', JSON.stringify(response.user));
        try {
            const freshUser = await userService.getMe();
            setUser(freshUser);
            localStorage.setItem('user', JSON.stringify(freshUser));
        } catch (_) {}
    };

    const logout = () => {
        authService.logout();
        setUser(null);
        localStorage.removeItem('user');
    };

    const updateUser = (updatedUser: AuthResponse['user']) => {
        setUser(updatedUser);
        localStorage.setItem('user', JSON.stringify(updatedUser));
    };

    /** Set a backup password on a Google-only account */
    const setPassword = async (newPassword: string) => {
        const result = await authService.setPassword(newPassword);
        // Refresh user data to update hasPassword flag
        try {
            const freshUser = await userService.getMe();
            setUser(freshUser);
            localStorage.setItem('user', JSON.stringify(freshUser));
        } catch {
            // Best-effort refresh; if it fails the user can reload
        }
        return result;
    };

    /** Request a password reset email */
    const forgotPassword = async (email: string) => {
        return authService.forgotPassword(email);
    };

    /** Complete a password reset using the token from the reset link */
    const resetPassword = async (token: string, email: string, newPassword: string) => {
        return authService.resetPassword(token, email, newPassword);
    };

    /** Request a passwordless 6-digit sign-in code */
    const requestEmailOtp = async (email: string) => {
        return authService.requestEmailOtp(email);
    };

    /** Verify passwordless 6-digit code and authenticate */
    const verifyEmailOtp = async (email: string, code: string) => {
        const response = await authService.verifyEmailOtp(email, code);
        setUser(response.user);
        localStorage.setItem('user', JSON.stringify(response.user));
        try {
            const freshUser = await userService.getMe();
            setUser(freshUser);
            localStorage.setItem('user', JSON.stringify(freshUser));
        } catch (_) {}
        return response;
    };

    const value: AuthContextType = {
        user,
        isAuthenticated: !!user,
        isLoading,
        login,
        register,
        verifyEmail,
        resendVerification,
        googleLogin,
        logout,
        updateUser,
        setPassword,
        forgotPassword,
        resetPassword,
        requestEmailOtp,
        verifyEmailOtp,
    };

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextType => {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};

export default AuthContext;
