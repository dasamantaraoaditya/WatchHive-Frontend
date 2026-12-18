import axios, { AxiosInstance, AxiosError, InternalAxiosRequestConfig, AxiosRequestConfig } from 'axios';

const API_BASE_URL = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL) || 'http://localhost:5001/api/v1';

interface TmdbCacheEntry {
    data: unknown;
    expiresAt: number;
}

const MAX_TMDB_CACHE_SIZE = 500;

function getTmdbTtlMs(url: string): number {
    const cleanUrl = url.toLowerCase();
    if (cleanUrl.includes('/season/')) {
        return 24 * 60 * 60 * 1000; // 24 hours for TV seasons
    }
    if (cleanUrl.includes('/movie/') || cleanUrl.includes('/tv/')) {
        return 6 * 60 * 60 * 1000; // 6 hours for movie/tv metadata
    }
    if (cleanUrl.includes('/trending') || cleanUrl.includes('/popular')) {
        return 30 * 60 * 1000; // 30 minutes for trending/popular lists
    }
    if (cleanUrl.includes('/search') || cleanUrl.includes('/discover')) {
        return 10 * 60 * 1000; // 10 minutes for search & discover
    }
    return 15 * 60 * 1000; // 15 minutes default
}

function buildCacheKey(url: string, params?: unknown): string {
    if (!params || typeof params !== 'object') return url;
    try {
        const sortedParams = Object.keys(params as Record<string, unknown>)
            .sort()
            .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(String((params as Record<string, unknown>)[k]))}`)
            .join('&');
        if (!sortedParams) return url;
        return url.includes('?') ? `${url}&${sortedParams}` : `${url}?${sortedParams}`;
    } catch {
        return url;
    }
}

export interface RequestConfigWithCache extends AxiosRequestConfig {
    noCache?: boolean;
}

export const SESSION_EXPIRED_EVENT = 'wh:session-expired';
export const TOKENS_REFRESHED_EVENT = 'wh:tokens-refreshed';

function parseJwtExpMs(token: string | null): number | null {
    if (!token) return null;
    try {
        const parts = token.split('.');
        if (parts.length !== 3) return null;
        const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
        const json = atob(base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '='));
        const payload = JSON.parse(json) as { exp?: unknown };
        return typeof payload.exp === 'number' ? payload.exp * 1000 : null;
    } catch {
        return null;
    }
}

function isTerminalAuthError(err: unknown): boolean {
    if (!axios.isAxiosError(err)) return false;
    const status = err.response?.status;
    return status === 400 || status === 401 || status === 403 || status === 404;
}

export class ApiClient {
    public client: AxiosInstance;
    private accessToken: string | null = null;
    private refreshToken: string | null = null;

    private isRefreshing = false;
    private failedQueue: Array<{
        resolve: (token: string) => void;
        reject: (error: unknown) => void;
    }> = [];

    // TMDb Cache & In-Flight Request Deduplication (prevents redundant API calls)
    private tmdbCache = new Map<string, TmdbCacheEntry>();
    private inFlightRequests = new Map<string, Promise<unknown>>();

    private processQueue(error: unknown, token: string | null = null) {
        this.failedQueue.forEach((prom) => {
            if (error) {
                prom.reject(error);
            } else if (token) {
                prom.resolve(token);
            }
        });
        this.failedQueue = [];
    }

    constructor() {
        this.client = axios.create({
            baseURL: API_BASE_URL,
            headers: {
                'Content-Type': 'application/json',
            },
            withCredentials: true,
            timeout: 20000,
        });

        // Load tokens from localStorage
        this.loadTokens();

        // Keep in-memory tokens synced when another tab refreshes or logs out
        if (typeof window !== 'undefined') {
            window.addEventListener('storage', (event) => {
                if (event.key === 'accessToken' || event.key === 'refreshToken') {
                    this.loadTokens();
                }
            });
            document.addEventListener('visibilitychange', () => {
                if (document.visibilityState === 'visible') {
                    void this.ensureFreshTokenIfNeeded();
                }
            });
        }

        // Request interceptor to add auth token (always synced with storage)
        this.client.interceptors.request.use(
            async (config: InternalAxiosRequestConfig) => {
                this.loadTokens();
                const isRefreshCall = config.url?.includes('/auth/refresh');
                if (!isRefreshCall && this.accessToken) {
                    const expMs = parseJwtExpMs(this.accessToken);
                    if (expMs !== null && expMs - Date.now() <= 60_000) {
                        await this.ensureFreshTokenIfNeeded();
                    }
                }
                if (this.accessToken && config.headers) {
                    config.headers.Authorization = `Bearer ${this.accessToken}`;
                }
                return config;
            },
            (error) => Promise.reject(error)
        );

        // Response interceptor to handle token refresh
        this.client.interceptors.response.use(
            (response) => response,
            async (error: AxiosError) => {
                const originalRequest = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;

                // If error is 401 and request wasn't already retried and not the refresh endpoint itself
                if (
                    error.response?.status === 401 &&
                    originalRequest &&
                    !originalRequest._retry &&
                    !originalRequest.url?.includes('/auth/refresh')
                ) {
                    if (this.isRefreshing) {
                        return new Promise((resolve, reject) => {
                            this.failedQueue.push({
                                resolve: (token: string) => {
                                    if (originalRequest.headers) {
                                        originalRequest.headers.Authorization = `Bearer ${token}`;
                                    }
                                    resolve(this.client(originalRequest));
                                },
                                reject: (err: unknown) => {
                                    reject(err);
                                },
                            });
                        });
                    }

                    originalRequest._retry = true;
                    try {
                        const newAccessToken = await this.performTokenRefresh();
                        if (originalRequest.headers) {
                            originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
                        }
                        return this.client(originalRequest);
                    } catch (refreshError) {
                        return Promise.reject(refreshError);
                    }
                }

                return Promise.reject(error);
            }
        );
    }

    private async performTokenRefresh(): Promise<string> {
        this.loadTokens();
        const currentRefreshToken = this.refreshToken;
        this.isRefreshing = true;

        try {
            // Send body token when present, and always pass cookies so HttpOnly refresh cookies also work
            const payload = currentRefreshToken ? { refreshToken: currentRefreshToken } : {};
            const response = await axios.post(
                `${API_BASE_URL}/auth/refresh`,
                payload,
                { withCredentials: true, timeout: 15000 }
            );

            const { accessToken, refreshToken } = response.data;
            this.setTokens(accessToken, refreshToken);
            this.processQueue(null, accessToken);
            return accessToken;
        } catch (refreshError) {
            this.processQueue(refreshError, null);
            // Only log out / clear session if backend explicitly rejected the refresh token.
            // Preserve session tokens on transient network drops, sleep wakeups, 429, or 5xx errors.
            if (isTerminalAuthError(refreshError)) {
                this.clearSession();
                if (
                    typeof window !== 'undefined' &&
                    !window.location.pathname.includes('/login')
                ) {
                    window.location.href = '/watch-hive/login';
                }
            }
            throw refreshError;
        } finally {
            this.isRefreshing = false;
        }
    }

    /**
     * Proactively refreshes an expired or soon-to-expire access token when a tab
     * wakes up or before dispatching an API request, preventing transient 401 bursts.
     */
    async ensureFreshTokenIfNeeded(): Promise<void> {
        this.loadTokens();
        if (!this.accessToken && !this.refreshToken) return;
        if (this.isRefreshing) return;

        const expMs = parseJwtExpMs(this.accessToken);
        const needsRefresh =
            (!this.accessToken && !!this.refreshToken) ||
            (expMs !== null && expMs - Date.now() <= 60_000);

        if (!needsRefresh) return;
        try {
            await this.performTokenRefresh();
        } catch {
            // Error handling (terminal logout vs transient preserve) is handled inside performTokenRefresh
        }
    }

    private loadTokens() {
        this.accessToken = localStorage.getItem('accessToken');
        this.refreshToken = localStorage.getItem('refreshToken');
    }

    setTokens(accessToken: string, refreshToken: string) {
        this.accessToken = accessToken;
        this.refreshToken = refreshToken;
        localStorage.setItem('accessToken', accessToken);
        localStorage.setItem('refreshToken', refreshToken);
        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent(TOKENS_REFRESHED_EVENT, { detail: { accessToken } }));
        }
    }

    clearTokens() {
        this.accessToken = null;
        this.refreshToken = null;
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
    }

    clearSession() {
        this.clearTokens();
        localStorage.removeItem('user');
        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT));
        }
    }

    getAccessToken() {
        return this.accessToken;
    }

    getRefreshToken() {
        return this.refreshToken;
    }

    /**
     * Clear all cached TMDb responses in memory.
     */
    clearTmdbCache() {
        this.tmdbCache.clear();
        this.inFlightRequests.clear();
    }

    // HTTP methods
    async get<T>(url: string, config: RequestConfigWithCache = {}): Promise<T> {
        const isTmdb = url.includes('/tmdb/') || url.startsWith('tmdb/') || url.startsWith('/tmdb');
        const bypassCache = config.noCache || config.headers?.['Cache-Control'] === 'no-cache';

        // Direct pass-through for non-TMDb routes (user, feeds, comments, notifications are ALWAYS fresh)
        if (!isTmdb) {
            const response = await this.client.get<T>(url, config);
            return response.data;
        }

        const cacheKey = buildCacheKey(url, config.params);
        const now = Date.now();

        // 1. Return cached entry if fresh and not bypassed
        if (!bypassCache) {
            const cached = this.tmdbCache.get(cacheKey);
            if (cached && cached.expiresAt > now) {
                return cached.data as T;
            }
        }

        // 2. Single-flight request deduplication: reuse in-flight promise if identical request is pending
        const pending = this.inFlightRequests.get(cacheKey);
        if (pending) {
            return (await pending) as T;
        }

        // 3. Initiate network request with single-flight memoization
        const fetchPromise = (async () => {
            try {
                const response = await this.client.get<T>(url, config);
                const ttl = getTmdbTtlMs(url);

                // Evict oldest entry if cache exceeds bounds
                if (this.tmdbCache.size >= MAX_TMDB_CACHE_SIZE) {
                    const oldestKey = this.tmdbCache.keys().next().value;
                    if (oldestKey) {
                        this.tmdbCache.delete(oldestKey);
                    }
                }

                this.tmdbCache.set(cacheKey, {
                    data: response.data,
                    expiresAt: Date.now() + ttl,
                });

                return response.data;
            } catch (error) {
                // Graceful degradation: if network fails, use expired cache if available
                const stale = this.tmdbCache.get(cacheKey);
                if (stale && stale.data !== undefined) {
                    return stale.data as T;
                }
                throw error;
            } finally {
                this.inFlightRequests.delete(cacheKey);
            }
        })();

        this.inFlightRequests.set(cacheKey, fetchPromise);
        return (await fetchPromise) as T;
    }

    async post<T>(url: string, data?: unknown, config = {}) {
        const response = await this.client.post<T>(url, data, config);
        return response.data;
    }

    async put<T>(url: string, data?: unknown, config = {}) {
        const response = await this.client.put<T>(url, data, config);
        return response.data;
    }

    async patch<T>(url: string, data?: unknown, config = {}) {
        const response = await this.client.patch<T>(url, data, config);
        return response.data;
    }

    async delete<T>(url: string, config = {}) {
        const response = await this.client.delete<T>(url, config);
        return response.data;
    }
}

export const apiClient = new ApiClient();
export default apiClient;
