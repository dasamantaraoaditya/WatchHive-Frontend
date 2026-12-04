import { describe, it, expect, beforeEach, vi } from 'vitest';
import apiClient from '../watchhive/services/api';
import {
    feedApi,
    getDismissedEditorialIds,
    dismissEditorialId,
    FeedResponse,
} from '../watchhive/services/feed.service';

describe('feedApi optimistic SWR cache & editorial news helpers', () => {
    beforeEach(() => {
        feedApi.invalidateFeedCache();
        window.sessionStorage.clear();
        window.localStorage.clear();
        vi.restoreAllMocks();
    });

    it('populates and serves optimistic SWR cache for page 1 including NEWS items', async () => {
        const mockFeed: FeedResponse = {
            items: [
                {
                    type: 'NEWS',
                    id: 'news-season-1399-s2',
                    reason: '🆕 New Season Out',
                    newsMeta: {
                        category: 'NEW_SEASON',
                        badgeLabel: '🆕 NEW SEASON',
                        headline: 'Season 2 of Severance is out!',
                        summary: 'You logged Season 1 — Season 2 is ready to watch.',
                        sourceLabel: 'Watch History Update',
                        mediaType: 'tv',
                        tmdbId: 1399,
                        seasonNumber: 2,
                    },
                    data: {
                        id: 1399,
                        tmdbId: 1399,
                        title: 'Severance',
                        media_type: 'tv',
                        type: 'TV_SHOW',
                        poster_path: '/sev.jpg',
                        backdrop_path: '/sev-bg.jpg',
                        vote_average: 8.7,
                        currentSeason: 2,
                    },
                },
            ],
            nextPage: 2,
            hasMore: true,
        };

        const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValueOnce(mockFeed as any);

        expect(feedApi.getCachedFeed()).toBeNull();

        const res = await feedApi.getFeed(1, 10);
        expect(getSpy).toHaveBeenCalledTimes(1);
        expect(res.items[0].type).toBe('NEWS');

        const cached = feedApi.getCachedFeed();
        expect(cached).not.toBeNull();
        expect(cached?.items[0].newsMeta?.headline).toBe('Season 2 of Severance is out!');

        feedApi.invalidateFeedCache();
        expect(feedApi.getCachedFeed()).toBeNull();
    });

    it('persists dismissed editorial news/suggestion IDs optimistically', () => {
        expect(getDismissedEditorialIds().size).toBe(0);

        dismissEditorialId('news-season-1399-s2');
        dismissEditorialId('suggestion-550-p1-1');

        const dismissed = getDismissedEditorialIds();
        expect(dismissed.has('news-season-1399-s2')).toBe(true);
        expect(dismissed.has('suggestion-550-p1-1')).toBe(true);
    });
});
