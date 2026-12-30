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
    Skeleton: ({ className }: { className?: string }) => (
        <div data-testid="skeleton-box" className={className} />
    ),
}));

vi.mock('../entries/EntryForm', () => ({
    EntryForm: () => <div>EntryForm</div>,
}));

describe('SmartSuggestDeckModal', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('renders the movie title on the white card surface outside the poster frame with high-contrast charcoal text', async () => {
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
        const posterFrame = screen.getByTestId('smartsuggest-poster-frame');

        expect(posterFrame.contains(heading)).toBe(false);
        expect(heading.className).toContain('text-[#2D2926]');
        expect(heading.className).not.toContain('text-white');
    });

    it('renders WatchersHive skeleton loaders while fetching recommendations', () => {
        vi.mocked(suggestionsApi.getSmartSuggestions).mockReturnValue(new Promise(() => {}));

        render(
            <MemoryRouter>
                <SmartSuggestDeckModal isOpen={true} onClose={vi.fn()} />
            </MemoryRouter>
        );

        expect(screen.getByTestId('smartsuggest-skeleton')).toBeInTheDocument();
        expect(screen.getAllByTestId('skeleton-box').length).toBeGreaterThan(0);
    });
});
