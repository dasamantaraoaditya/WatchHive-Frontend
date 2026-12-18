import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { EntryForm } from './EntryForm';
import apiClient from '../../services/api.js';

vi.mock('../../services/api.js', () => ({
    default: {
        get: vi.fn(),
        post: vi.fn(),
        put: vi.fn(),
    },
}));

vi.mock('../../contexts/AuthContext', () => ({
    useAuth: () => ({
        user: {
            id: 'u-1',
            username: 'aditya',
            displayName: 'Aditya D',
            profilePictureUrl: null,
        },
    }),
}));

vi.mock('../../services/userService', () => ({
    userService: {
        getTaggableFriends: vi.fn().mockResolvedValue([]),
        getFollowers: vi.fn().mockResolvedValue([]),
        getUser: vi.fn().mockResolvedValue(null),
    },
}));

vi.mock('../../services/suggestions.service', () => ({
    suggestionsApi: {
        getMySuggestions: vi.fn().mockResolvedValue([]),
    },
}));

describe('EntryForm TV series selection & season visibility', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        (apiClient.get as any).mockImplementation((url: string) => {
            if (url.startsWith('/tmdb/search/multi')) {
                return Promise.resolve({
                    results: [
                        {
                            id: 125988,
                            name: 'Silo',
                            media_type: 'tv',
                            first_air_date: '2023-05-05',
                            overview: 'In a ruined and toxic future, thousands live in a giant silo.',
                            poster_path: '/silo.jpg',
                            vote_average: 8.2,
                        },
                    ],
                });
            }
            if (url === '/tmdb/tv/125988') {
                return Promise.resolve({
                    id: 125988,
                    number_of_seasons: 2,
                    seasons: [
                        { season_number: 1 },
                        { season_number: 2 },
                    ],
                });
            }
            if (url.startsWith('/entries/check/')) {
                return Promise.resolve({ hasWatched: false, existingEntry: null });
            }
            return Promise.resolve({});
        });
    });

    it('keeps the selected series preview card and season picker in view and allows selecting seasons immediately', async () => {
        const scrollCalls: Array<{ testId: string | null; options: any }> = [];
        Element.prototype.scrollIntoView = vi.fn(function (this: Element, options?: any) {
            scrollCalls.push({
                testId: this.getAttribute('data-testid'),
                options,
            });
        });

        render(
            <MemoryRouter>
                <EntryForm />
            </MemoryRouter>
        );

        const searchInput = screen.getByPlaceholderText(/Search movies or TV shows/i);
        fireEvent.change(searchInput, { target: { value: 'Silo' } });

        await waitFor(() => {
            expect(screen.getByText('Silo')).toBeInTheDocument();
        }, { timeout: 2000 });

        fireEvent.click(screen.getByText('Silo').closest('button')!);

        await waitFor(() => {
            expect(screen.getByTestId('selected-media-card')).toBeInTheDocument();
        });

        const selectedCard = screen.getByTestId('selected-media-card');
        expect(selectedCard).toHaveTextContent('Silo');
        expect(selectedCard).toHaveTextContent('TV Show');
        expect(selectedCard).toHaveTextContent('Seasons:');

        await waitFor(() => {
            expect(screen.getByRole('button', { name: 'S1' })).toBeInTheDocument();
            expect(screen.getByRole('button', { name: 'S2' })).toBeInTheDocument();
        });

        fireEvent.click(screen.getByRole('button', { name: 'S1' }));
        expect(selectedCard).toHaveTextContent('Selected: S1');

        await waitFor(() => {
            expect(scrollCalls.some((c) => c.testId === 'selected-media-card')).toBe(true);
        });
    });
});
