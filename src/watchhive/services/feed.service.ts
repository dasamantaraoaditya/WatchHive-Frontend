import apiClient from './api';

export type FeedNewsCategory =
    | 'NEW_SEASON'
    | 'NEW_EPISODE'
    | 'UPCOMING_EPISODE'
    | 'SEQUEL_NEWS'
    | 'IN_THEATERS'
    | 'COMING_SOON'
    | 'NOW_AIRING';

export interface NewsMeta {
    category: FeedNewsCategory;
    badgeLabel: string;
    headline: string;
    summary: string;
    sourceLabel?: string;
    releaseDate?: string | null;
    mediaType?: 'movie' | 'tv';
    tmdbId?: number;
    seasonNumber?: number | null;
    episodeNumber?: number | null;
    preferenceTag?: string | null;
}

export interface FeedItem {
    type: 'ENTRY' | 'SUGGESTION' | 'NEWS';
    id: string;
    data: any; // Ideally this should be Entry | TMDbMovie but using any for flexibility
    timestamp?: string;
    reason?: string;
    newsMeta?: NewsMeta;
}

export interface FeedResponse {
    items: FeedItem[];
    nextPage: number | null;
    hasMore: boolean;
}

export interface TrendingItem {
    title: string;
    context: string;
    buzzes: number;
    tmdbId?: number;
}

const FEED_SWR_KEY = 'wh_feed_swr_v1';
const FEED_SWR_TTL_MS = 5 * 60 * 1000;
const DISMISSED_EDITORIAL_KEY = 'wh_dismissed_editorial_v1';
const DISMISSED_TTL_MS = 24 * 60 * 60 * 1000;

let memoryFeedCache: { data: FeedResponse; cachedAt: number } | null = null;

function readStorage(storage: 'session' | 'local', key: string): string | null {
    if (typeof window === 'undefined') return null;
    try {
        const target = storage === 'session' ? window.sessionStorage : window.localStorage;
        return target.getItem(key);
    } catch {
        return null;
    }
}

function writeStorage(storage: 'session' | 'local', key: string, value: string | null): void {
    if (typeof window === 'undefined') return;
    try {
        const target = storage === 'session' ? window.sessionStorage : window.localStorage;
        if (value === null) {
            target.removeItem(key);
        } else {
            target.setItem(key, value);
        }
    } catch {
        // Ignore quota / private browsing errors
    }
}

export function getDismissedEditorialIds(): Set<string> {
    const raw = readStorage('local', DISMISSED_EDITORIAL_KEY);
    if (!raw) return new Set();
    try {
        const parsed = JSON.parse(raw) as Record<string, number>;
        const now = Date.now();
        const ids = new Set<string>();
        for (const [id, ts] of Object.entries(parsed)) {
            if (typeof ts === 'number' && now - ts < DISMISSED_TTL_MS) {
                ids.add(id);
            }
        }
        return ids;
    } catch {
        return new Set();
    }
}

export function dismissEditorialId(id: string): void {
    if (!id) return;
    const raw = readStorage('local', DISMISSED_EDITORIAL_KEY);
    const now = Date.now();
    let active: Record<string, number> = {};
    if (raw) {
        try {
            const parsed = JSON.parse(raw) as Record<string, number>;
            for (const [k, ts] of Object.entries(parsed)) {
                if (typeof ts === 'number' && now - ts < DISMISSED_TTL_MS) {
                    active[k] = ts;
                }
            }
        } catch {
            active = {};
        }
    }
    active[id] = now;
    writeStorage('local', DISMISSED_EDITORIAL_KEY, JSON.stringify(active));
}

export const feedApi = {
    // Return optimistic cached first-page feed synchronously when available
    getCachedFeed: (): FeedResponse | null => {
        const now = Date.now();
        if (memoryFeedCache && now - memoryFeedCache.cachedAt < FEED_SWR_TTL_MS) {
            return memoryFeedCache.data;
        }
        const raw = readStorage('session', FEED_SWR_KEY);
        if (!raw) return null;
        try {
            const parsed = JSON.parse(raw) as { data: FeedResponse; cachedAt: number };
            if (parsed?.data && Array.isArray(parsed.data.items) && now - parsed.cachedAt < FEED_SWR_TTL_MS) {
                memoryFeedCache = parsed;
                return parsed.data;
            }
        } catch {
            return null;
        }
        return null;
    },

    invalidateFeedCache: (): void => {
        memoryFeedCache = null;
        writeStorage('session', FEED_SWR_KEY, null);
    },

    // Fetch paginated feed (populates optimistic SWR cache on page 1)
    getFeed: async (page = 1, limit = 10): Promise<FeedResponse> => {
        // apiClient.get returns response.data directly based on api.ts implementation
        const res = await apiClient.get<FeedResponse>('/feed', { params: { page, limit } }) as unknown as FeedResponse;
        if (page === 1 && res && Array.isArray(res.items)) {
            const entry = { data: res, cachedAt: Date.now() };
            memoryFeedCache = entry;
            writeStorage('session', FEED_SWR_KEY, JSON.stringify(entry));
        }
        return res;
    },
    
    // Fetch trending topics
    getTrending: async (): Promise<{ trending: TrendingItem[] }> => {
        return apiClient.get('/feed/trending');
    }
};

export default feedApi;
