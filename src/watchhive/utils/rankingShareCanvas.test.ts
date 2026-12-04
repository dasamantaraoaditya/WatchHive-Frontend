import { describe, it, expect } from 'vitest';
import {
    buildRankingShareUrl,
    buildLeaderboardShareText,
    computeCollageRows,
} from './rankingShareCanvas';
import type { ListItem } from '../services/lists.service';

const makeItem = (idx: number, overrides: Partial<ListItem> = {}): ListItem => ({
    id: `item-${idx}`,
    listId: 'stack-1',
    tmdbId: 100 + idx,
    mediaType: 'tv',
    orderIndex: idx - 1,
    addedAt: '2026-01-01T00:00:00Z',
    title: `Anime Title ${idx}`,
    releaseDate: '2023-04-01',
    localRating: 10 - idx * 0.5,
    posterPath: `/poster-${idx}.jpg`,
    ...overrides,
});

describe('rankingShareCanvas helpers', () => {
    it('builds user-scoped stack URL when userId is present', () => {
        const url = buildRankingShareUrl('user-123', 'stack-abc', 'https://watchershive.com');
        expect(url).toBe('https://watchershive.com/watch-hive/profile/user-123?tab=rankings&stackId=stack-abc');
    });

    it('falls back to /watch-hive/rankings/:stackId when userId is missing', () => {
        const url = buildRankingShareUrl(undefined, 'stack-abc', 'https://watchershive.com');
        expect(url).toBe('https://watchershive.com/watch-hive/rankings/stack-abc');
    });

    it('formats leaderboard share text with medals, ratings, and link', () => {
        const items = [makeItem(1), makeItem(2), makeItem(3), makeItem(4)];
        const text = buildLeaderboardShareText('Top Anime', items, 'https://watchershive.com/link', {
            displayName: 'Aditya',
            username: 'aditya',
        });
        expect(text).toContain('Aditya\'s "Top Anime" Rankings on WatchersHive');
        expect(text).toContain('🥇 #1 Anime Title 1 (2023) (★ 9.5)');
        expect(text).toContain('🥈 #2 Anime Title 2 (2023) (★ 9.0)');
        expect(text).toContain('🥉 #3 Anime Title 3 (2023) (★ 8.5)');
        expect(text).toContain('#4 #4 Anime Title 4 (2023) (★ 8.0)');
        expect(text).toContain('View full stack: https://watchershive.com/link');
    });

    it('computes balanced collage rows for 1..10 items without dropping items', () => {
        for (let count = 1; count <= 10; count++) {
            const input = Array.from({ length: count }, (_, i) => i + 1);
            const rows = computeCollageRows(input);
            const flattened = rows.flat();
            expect(flattened).toEqual(input);
            expect(rows.length).toBeGreaterThanOrEqual(1);
            expect(rows.length).toBeLessThanOrEqual(3);
        }
    });
});
