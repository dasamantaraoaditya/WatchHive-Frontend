import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { SmartSuggestDeckModal } from './SmartSuggestDeckModal';
import { suggestionsApi } from '../../services/suggestions.service';

vi.mock('../../services/suggestions.service', () => ({
    suggestionsApi: {
        getSmartSuggestions: vi.fn(),
    },
}));

vi.mock('../common', () => ({
    WatchlistButton: () => <button type="button">Watchlist</button>,
}));

vi.mock('../entries/EntryForm', () => ({
    EntryForm: () => <div>EntryForm</div>,
}));

describe('SmartSuggestDeckModal', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('renders the suggested movie title with explicit white text over dark poster scrim', async () => {
        vi.mocked(suggestionsApi.getSmartSuggestions).mockResolvedValue({
            mode: 'social',
            items: [
                {
                    tmdbId: 27205,
                    mediaType: 'movie',
                    title: 'Inception',
                    posterPath: '/poster.jpg',
                    backdropPath: null,
                    releaseDate: '2010-07-16',
                    genreNames: ['Sci-Fi', 'Thriller'],
                    voteAverage: 8.4,
                    voteCount: 35000,
                    overview: 'A thief enters dreams.',
                    score: 94,
                    badges: [{ type: 'taste_match', label: 'High Taste Match' }],
                },
            ],
        });

        render(
            <MemoryRouter>
                <SmartSuggestDeckModal isOpen={true} onClose={vi.fn()} />
            </MemoryRouter>
        );

        const heading = await waitFor(() =>
            screen.getByRole('heading', { level: 4, name: 'Inception' })
        );

        expect(heading.className).toContain('text-white');
    });
});
