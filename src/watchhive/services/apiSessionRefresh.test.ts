import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import axios, { AxiosError, AxiosHeaders } from 'axios';
import { ApiClient, SESSION_EXPIRED_EVENT } from './api';

describe('ApiClient session expiration & refresh resilience', () => {
    const originalLocation = window.location;

    beforeEach(() => {
        localStorage.clear();
        Object.defineProperty(window, 'location', {
            configurable: true,
            value: { ...originalLocation, pathname: '/watch-hive/feed', href: 'http://localhost/watch-hive/feed' },
        });
    });

    afterEach(() => {
        vi.restoreAllMocks();
        Object.defineProperty(window, 'location', {
            configurable: true,
            value: originalLocation,
        });
    });

    it('clears cached user, tokens, and emits session expired when /auth/refresh rejects with 401', async () => {
        const api = new ApiClient();
        api.setTokens('expired-access', 'expired-refresh');
        localStorage.setItem('user', JSON.stringify({ id: 'u1', username: 'test' }));

        const expiredEvents: Event[] = [];
        window.addEventListener(SESSION_EXPIRED_EVENT, (e) => expiredEvents.push(e));

        const refreshErr = new AxiosError(
            'Unauthorized',
            'ERR_BAD_REQUEST',
            undefined,
            undefined,
            {
                status: 401,
                statusText: 'Unauthorized',
                headers: {},
                config: { headers: new AxiosHeaders() },
                data: { error: 'Invalid refresh token' },
            }
        );
        vi.spyOn(axios, 'post').mockRejectedValueOnce(refreshErr);

        const initial401 = new AxiosError(
            'Unauthorized',
            'ERR_BAD_REQUEST',
            { url: '/feed', headers: new AxiosHeaders() },
            undefined,
            {
                status: 401,
                statusText: 'Unauthorized',
                headers: {},
                config: { headers: new AxiosHeaders() },
                data: { error: 'Invalid or expired token' },
            }
        );

        const adapter = vi.fn().mockRejectedValueOnce(initial401);
        api.client.defaults.adapter = adapter;

        await expect(api.get('/feed')).rejects.toBeDefined();

        expect(localStorage.getItem('accessToken')).toBeNull();
        expect(localStorage.getItem('refreshToken')).toBeNull();
        expect(localStorage.getItem('user')).toBeNull();
        expect(expiredEvents.length).toBe(1);
    });

    it('attempts cookie refresh when localStorage refreshToken is absent and clears stale user on 400/401', async () => {
        const api = new ApiClient();
        localStorage.setItem('accessToken', 'expired-access');
        localStorage.setItem('user', JSON.stringify({ id: 'u1', username: 'test' }));

        const postSpy = vi.spyOn(axios, 'post').mockRejectedValueOnce(
            new AxiosError('Bad Request', 'ERR_BAD_REQUEST', undefined, undefined, {
                status: 400,
                statusText: 'Bad Request',
                headers: {},
                config: { headers: new AxiosHeaders() },
                data: { error: 'Refresh token is required' },
            })
        );

        const initial401 = new AxiosError(
            'Unauthorized',
            'ERR_BAD_REQUEST',
            { url: '/users/me', headers: new AxiosHeaders() },
            undefined,
            {
                status: 401,
                statusText: 'Unauthorized',
                headers: {},
                config: { headers: new AxiosHeaders() },
                data: { error: 'Invalid or expired token' },
            }
        );
        api.client.defaults.adapter = vi.fn().mockRejectedValueOnce(initial401);

        await expect(api.get('/users/me')).rejects.toBeDefined();

        expect(postSpy).toHaveBeenCalledWith(
            expect.stringContaining('/auth/refresh'),
            {},
            expect.objectContaining({ withCredentials: true })
        );
        expect(localStorage.getItem('user')).toBeNull();
        expect(localStorage.getItem('accessToken')).toBeNull();
    });

    it('preserves user and tokens when /auth/refresh fails with a transient network drop', async () => {
        const api = new ApiClient();
        api.setTokens('access-1', 'refresh-1');
        localStorage.setItem('user', JSON.stringify({ id: 'u1', username: 'test' }));

        const networkErr = new AxiosError('Network Error', 'ERR_NETWORK');
        vi.spyOn(axios, 'post').mockRejectedValueOnce(networkErr);

        const initial401 = new AxiosError(
            'Unauthorized',
            'ERR_BAD_REQUEST',
            { url: '/feed', headers: new AxiosHeaders() },
            undefined,
            {
                status: 401,
                statusText: 'Unauthorized',
                headers: {},
                config: { headers: new AxiosHeaders() },
                data: { error: 'Invalid or expired token' },
            }
        );
        api.client.defaults.adapter = vi.fn().mockRejectedValueOnce(initial401);

        await expect(api.get('/feed')).rejects.toBeDefined();

        expect(localStorage.getItem('accessToken')).toBe('access-1');
        expect(localStorage.getItem('refreshToken')).toBe('refresh-1');
        expect(localStorage.getItem('user')).not.toBeNull();
    });

    it('proactively refreshes near-expiry JWT and replays or attaches fresh Bearer token', async () => {
        const payloadB64 = btoa(JSON.stringify({ userId: 'u1', exp: Math.floor(Date.now() / 1000) + 10 }))
            .replace(/\+/g, '-')
            .replace(/\//g, '_')
            .replace(/=+$/, '');
        const soonToExpireJwt = `hdr.${payloadB64}.sig`;

        const api = new ApiClient();
        api.setTokens(soonToExpireJwt, 'refresh-1');

        vi.spyOn(axios, 'post').mockResolvedValueOnce({
            data: { accessToken: 'fresh-access', refreshToken: 'fresh-refresh' },
        });

        const adapter = vi.fn().mockImplementation(async (config) => ({
            data: { ok: true },
            status: 200,
            statusText: 'OK',
            headers: {},
            config,
        }));
        api.client.defaults.adapter = adapter;

        const res = await api.get<{ ok: boolean }>('/users/me');
        expect(res.ok).toBe(true);
        expect(localStorage.getItem('accessToken')).toBe('fresh-access');
        expect(localStorage.getItem('refreshToken')).toBe('fresh-refresh');
        expect(adapter.mock.calls[0][0].headers.Authorization).toBe('Bearer fresh-access');
    });
});
