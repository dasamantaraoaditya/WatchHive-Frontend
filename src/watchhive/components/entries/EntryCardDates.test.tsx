import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { EntryCard } from './EntryList';
import { WatchlistCard } from '../profile/WatchlistCard';
import apiClient from '../../services/api.js';

vi.mock('../../services/api.js', () => ({
    default: {
        get: vi.fn().mockResolvedValue({
            poster_path: null,
            backdrop_path: null,
            overview: 'A gripping cinema story.',
            vote_average: 8.6,
            genres: [{ name: 'Drama' }],
            release_date: '2026-02-14',
        }),
    },
}));

vi.mock('../../contexts/WatchlistContext', () => ({
    useWatchlist: () => ({
        removeFromList: vi.fn(),
    }),
}));

vi.mock('../../contexts', () => ({
    useCustomAlert: () => ({
        confirm: vi.fn().mockResolvedValue(false),
        alert: vi.fn(),
    }),
}));

const baseUser = {
    id: 'u1',
    username: 'aditya',
    displayName: 'Aditya D',
    profilePictureUrl: null,
};

describe('EntryCard & WatchlistCard date icons and labels', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        (apiClient.get as any).mockResolvedValue({
            poster_path: null,
            backdrop_path: null,
            overview: 'A gripping cinema story.',
            vote_average: 8.6,
            genres: [{ name: 'Drama' }],
            release_date: '2026-02-14',
        });
    });

    it('renders play_circle + Started date and schedule + Logged date on Currently Watching card', async () => {
        render(
            <MemoryRouter>
                <EntryCard
                    entry={{
                        id: 'e-watch',
                        userId: 'u1',
                        tmdbId: 550,
                        title: 'Fight Club',
                        type: 'MOVIE',
                        isRewatch: false,
                        isWatching: true,
                        startedAt: '2026-04-02T10:00:00.000Z',
                        loggedAt: '2026-04-10T14:30:00.000Z',
                        watchedAt: null,
                        rating: null,
                        review: null,
                        tags: [],
                        watchLocation: null,
                        createdAt: '2026-04-02T10:00:00.000Z',
                        updatedAt: '2026-04-10T14:30:00.000Z',
                        user: baseUser,
                        _count: { likes: 0, comments: 0 },
                    }}
                />
            </MemoryRouter>
        );

        await waitFor(() => expect(screen.getByText('Fight Club')).toBeInTheDocument());
        expect(screen.getByText('play_circle')).toBeInTheDocument();
        expect(screen.getByText(/Started Apr 2, 2026/)).toBeInTheDocument();
        expect(screen.getByText('schedule')).toBeInTheDocument();
        expect(screen.getByText(/Logged Apr 10, 2026/)).toBeInTheDocument();
    });

    it('renders event_available + Completed date and schedule + Logged date on Entries tab card', async () => {
        render(
            <MemoryRouter>
                <EntryCard
                    entry={{
                        id: 'e-done',
                        userId: 'u1',
                        tmdbId: 603,
                        title: 'The Matrix',
                        type: 'MOVIE',
                        isRewatch: false,
                        isWatching: false,
                        completedAt: '2026-05-12T18:00:00.000Z',
                        watchedAt: '2026-05-12T18:00:00.000Z',
                        loggedAt: '2026-05-13T09:15:00.000Z',
                        rating: 9.5,
                        review: null,
                        tags: [],
                        watchLocation: null,
                        createdAt: '2026-05-13T09:15:00.000Z',
                        updatedAt: '2026-05-13T09:15:00.000Z',
                        user: baseUser,
                        _count: { likes: 0, comments: 0 },
                    }}
                />
            </MemoryRouter>
        );

        await waitFor(() => expect(screen.getByText('The Matrix')).toBeInTheDocument());
        expect(screen.getByText('event_available')).toBeInTheDocument();
        expect(screen.getByText(/Completed May 12, 2026/)).toBeInTheDocument();
        expect(screen.getByText('schedule')).toBeInTheDocument();
        expect(screen.getByText(/Logged May 13, 2026/)).toBeInTheDocument();
    });

    it('renders bookmark_added + Added to watchlist date on WatchlistCard', async () => {
        render(
            <MemoryRouter>
                <WatchlistCard
                    tmdbId={157336}
                    mediaType="movie"
                    addedAt="2026-06-20T12:00:00.000Z"
                />
            </MemoryRouter>
        );

        await waitFor(() => expect(screen.getByText('bookmark_added')).toBeInTheDocument());
        expect(screen.getByText(/Added Jun 20, 2026/)).toBeInTheDocument();
    });
});
