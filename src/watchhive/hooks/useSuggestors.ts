import { useState, useEffect, useMemo, useCallback } from 'react';
import { suggestionsApi, SuggestorSummary } from '../services/suggestions.service';
import type { SuggestorFilterOption } from '../components/common/FilterBar';

export type SuggestorScope = 'watching' | 'history' | 'watchlist' | 'suggestions' | 'total';

let cachedSuggestors: SuggestorSummary[] | null = null;
let cachedAt = 0;
let inFlightSuggestors: Promise<SuggestorSummary[]> | null = null;
const CACHE_TTL_MS = 30_000;

export function invalidateSuggestorsCache(): void {
    cachedSuggestors = null;
    cachedAt = 0;
}

async function fetchSuggestorsCached(force = false): Promise<SuggestorSummary[]> {
    const now = Date.now();
    if (!force && cachedSuggestors && now - cachedAt < CACHE_TTL_MS) {
        return cachedSuggestors;
    }
    if (!force && inFlightSuggestors) {
        return inFlightSuggestors;
    }
    inFlightSuggestors = suggestionsApi
        .getSuggestors()
        .then((list) => {
            cachedSuggestors = list;
            cachedAt = Date.now();
            return list;
        })
        .finally(() => {
            inFlightSuggestors = null;
        });
    return inFlightSuggestors;
}

/**
 * Fetches users who have suggested titles to the signed-in user across Entries,
 * Watchlist, and Suggestions, mapped with counts for the requested tab scope.
 */
export function useSuggestors(scope: SuggestorScope = 'total', enabled = true) {
    const [rawSuggestors, setRawSuggestors] = useState<SuggestorSummary[]>(cachedSuggestors || []);
    const [isLoading, setIsLoading] = useState<boolean>(enabled && !cachedSuggestors);

    const refresh = useCallback(async (force = true) => {
        if (!enabled) return;
        setIsLoading(true);
        try {
            const list = await fetchSuggestorsCached(force);
            setRawSuggestors(list);
        } catch {
            // Non-blocking: filter still allows "All Suggestions" or client-derived list
        } finally {
            setIsLoading(false);
        }
    }, [enabled]);

    useEffect(() => {
        if (!enabled) return;
        let cancelled = false;
        fetchSuggestorsCached(false)
            .then((list) => {
                if (!cancelled) {
                    setRawSuggestors(list);
                    setIsLoading(false);
                }
            })
            .catch(() => {
                if (!cancelled) setIsLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [enabled]);

    const suggestorOptions: SuggestorFilterOption[] = useMemo(() => {
        return rawSuggestors
            .filter((s) => s.user?.id)
            .map((s) => ({
                id: s.user.id,
                username: s.user.username,
                displayName: s.user.displayName,
                profilePictureUrl: s.user.profilePictureUrl,
                count: scope === 'total' ? s.counts.total : (s.counts[scope] ?? 0),
                totalCount: s.counts.total,
                isFollowing: s.isFollowing,
                isFriend: s.isFriend,
            }))
            .sort((a, b) => {
                if (b.count !== a.count) return b.count - a.count;
                if (b.totalCount !== a.totalCount) return b.totalCount - a.totalCount;
                if (Boolean(a.isFollowing) !== Boolean(b.isFollowing)) return a.isFollowing ? -1 : 1;
                return (a.displayName || a.username).localeCompare(b.displayName || b.username);
            });
    }, [rawSuggestors, scope]);

    return { suggestorOptions, isLoading, refresh };
}

export function mergeSuggestorUsers(
    apiOptions: SuggestorFilterOption[],
    users: Array<{
        id?: string | null;
        username?: string | null;
        displayName?: string | null;
        profilePictureUrl?: string | null;
    } | null | undefined>
): SuggestorFilterOption[] {
    const map = new Map<string, SuggestorFilterOption>();
    for (const s of apiOptions) {
        map.set(s.id, { ...s });
    }
    for (const u of users) {
        const id = u?.id?.trim();
        if (!id || map.has(id)) continue;
        map.set(id, {
            id,
            username: u?.username || '',
            displayName: u?.displayName || null,
            profilePictureUrl: u?.profilePictureUrl || null,
            count: 1,
            totalCount: 1,
        });
    }
    return Array.from(map.values()).sort((a, b) => {
        if (b.count !== a.count) return b.count - a.count;
        if ((b.totalCount ?? 0) !== (a.totalCount ?? 0)) return (b.totalCount ?? 0) - (a.totalCount ?? 0);
        return (a.displayName || a.username).localeCompare(b.displayName || b.username);
    });
}
