import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ShareRankingModal } from './ShareRankingModal';
import type { List, ListItem } from '../../services/lists.service';

vi.mock('../../services/api', () => ({
    default: { get: vi.fn() },
}));

vi.mock('../common/BeeLoader', () => ({
    BeeLoader: () => <span>Loading...</span>,
}));

vi.mock('../../utils/rankingShareCanvas', () => ({
    buildRankingShareUrl: (userId: string | undefined, stackId: string) =>
        userId ? `https://watchershive.com/watch-hive/profile/${userId}?tab=rankings&stackId=${stackId}` : `https://watchershive.com/watch-hive/rankings/${stackId}`,
    buildLeaderboardShareText: (stackName: string) => `Leaderboard: ${stackName}`,
    renderRankingStoryCanvas: vi.fn().mockResolvedValue(new Blob(['png'], { type: 'image/png' })),
}));

describe('ShareRankingModal', () => {
    const mockStack: List = {
        id: 'stack-123',
        userId: 'user-1',
        name: 'Top Anime',
        type: 'RANKING_STACK',
        isPublic: true,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
    };

    const mockItems: ListItem[] = [
        {
            id: 'i1',
            listId: 'stack-123',
            tmdbId: 1429,
            mediaType: 'tv',
            orderIndex: 0,
            addedAt: '2026-01-01T00:00:00Z',
            title: 'Attack on Titan',
            posterPath: '/poster.jpg',
            localRating: '9.5',
        },
    ];

    beforeEach(() => {
        vi.clearAllMocks();
        (URL as any).createObjectURL = vi.fn(() => 'blob:mock-url');
        (URL as any).revokeObjectURL = vi.fn();
    });

    it('renders modal with Leaderboard and Collage toggles', async () => {
        render(
            <ShareRankingModal
                isOpen={true}
                onClose={vi.fn()}
                stack={mockStack}
                items={mockItems}
                owner={{ id: 'user-1', username: 'testuser' }}
            />
        );

        expect(screen.getByText('Top Anime')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Leaderboard/i })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Collage/i })).toBeInTheDocument();

        await waitFor(() => {
            expect(screen.getByAltText(/Top Anime leaderboard story card/i)).toBeInTheDocument();
        });

        fireEvent.click(screen.getByRole('button', { name: /Collage/i }));
        await waitFor(() => {
            expect(screen.getByAltText(/Top Anime collage story card/i)).toBeInTheDocument();
        });
    });

    it('shows private stack note when stack.isPublic is false', () => {
        render(
            <ShareRankingModal
                isOpen={true}
                onClose={vi.fn()}
                stack={{ ...mockStack, isPublic: false }}
                items={mockItems}
                owner={{ id: 'user-1', username: 'testuser' }}
            />
        );

        expect(screen.getByText(/Private stack:/i)).toBeInTheDocument();
    });
});
