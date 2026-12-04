import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { YearEndReviewSlideshow } from './YearEndReviewSlideshow';
import { YearReviewData } from '../../services/yearReview.service';

const mockReviewData: YearReviewData = {
    year: 2026,
    availableYears: [2026, 2025],
    user: {
        id: 'u1',
        username: 'aditya',
        displayName: 'Aditya D',
        profilePictureUrl: null,
        level: 12,
        xp: 5100,
        watchStreak: 9,
    },
    summary: {
        totalWatches: 28,
        moviesCount: 20,
        tvShowsCount: 8,
        rewatchesCount: 3,
        ratedCount: 25,
        averageRating: 8.6,
        activeMonths: 10,
        topMonth: { month: 'Nov', count: 6 },
    },
    influencers: {
        totalSuggestionsReceived: 12,
        totalSuggestionsWatched: 7,
        mostSuggestedBy: {
            userId: 'f1',
            username: 'karan_m',
            displayName: 'Karan Mehta',
            profilePictureUrl: null,
            suggestedCount: 6,
            watchedCount: 3,
            conversionRate: 50,
            avgRating: 8.2,
            trustScore: 71,
            badge: '✨ Top Recommender',
            sampleTitles: ['Arrival'],
            bestPick: { tmdbId: 329865, title: 'Arrival', mediaType: 'movie', rating: 8.8, posterPath: null },
        },
        bestSuggester: {
            userId: 'f2',
            username: 'maya_chen',
            displayName: 'Maya Chen',
            profilePictureUrl: null,
            suggestedCount: 4,
            watchedCount: 4,
            conversionRate: 100,
            avgRating: 9.5,
            trustScore: 95,
            badge: '🏆 Golden Compass',
            sampleTitles: ['Past Lives', 'Silo'],
            bestPick: { tmdbId: 666277, title: 'Past Lives', mediaType: 'movie', rating: 9.8, posterPath: null },
        },
        topInfluencers: [],
    },
    genres: {
        favoriteGenres: [
            { name: 'Sci-Fi', count: 14, percentage: 50, avgRating: 9.1 },
            { name: 'Drama', count: 10, percentage: 36, avgRating: 8.7 },
            { name: 'Thriller', count: 6, percentage: 21, avgRating: 8.4 },
        ],
        allGenres: [
            { name: 'Sci-Fi', count: 14, percentage: 50, avgRating: 9.1 },
            { name: 'Drama', count: 10, percentage: 36, avgRating: 8.7 },
            { name: 'Thriller', count: 6, percentage: 21, avgRating: 8.4 },
            { name: 'Comedy', count: 4, percentage: 14, avgRating: 7.9 },
        ],
    },
    favorites: {
        topRatedOverall: [
            {
                id: 'e1',
                tmdbId: 693134,
                title: 'Dune: Part Two',
                type: 'MOVIE',
                mediaType: 'movie',
                rating: 9.8,
                posterPath: null,
                backdropPath: null,
                review: 'Mind-blowing',
                isRewatch: false,
                watchedAt: '2026-04-01T12:00:00Z',
                releaseYear: '2026',
                suggestedByUsername: 'maya_chen',
            },
        ],
        topMovies: [
            {
                id: 'e1',
                tmdbId: 693134,
                title: 'Dune: Part Two',
                type: 'MOVIE',
                mediaType: 'movie',
                rating: 9.8,
                posterPath: null,
                backdropPath: null,
                review: 'Mind-blowing',
                isRewatch: false,
                watchedAt: '2026-04-01T12:00:00Z',
                releaseYear: '2026',
                suggestedByUsername: 'maya_chen',
            },
        ],
        topShows: [
            {
                id: 'e2',
                tmdbId: 125988,
                title: 'Silo',
                type: 'TV_SHOW',
                mediaType: 'tv',
                rating: 9.4,
                posterPath: null,
                backdropPath: null,
                review: null,
                isRewatch: false,
                watchedAt: '2026-06-01T12:00:00Z',
                releaseYear: '2026',
                suggestedByUsername: null,
            },
        ],
    },
    shareToken: 'mock-token-1234',
};

describe('YearEndReviewSlideshow', () => {
    it('walks through Overview, Top Influencers, Genres, Top-Rated Favorites, and Share Card', () => {
        render(
            <MemoryRouter>
                <YearEndReviewSlideshow data={mockReviewData} />
            </MemoryRouter>
        );

        // Slide 1: Overview
        expect(screen.getByText(/Aditya D’s 2026 in Cinema/i)).toBeInTheDocument();
        expect(screen.getByText('28')).toBeInTheDocument();

        // Slide 2: Top Influencers
        fireEvent.click(screen.getByRole('tab', { name: /Top Influencers/i }));
        expect(screen.getByText('Karan Mehta')).toBeInTheDocument();
        expect(screen.getByText('Maya Chen')).toBeInTheDocument();
        expect(screen.getByText(/Past Lives/i)).toBeInTheDocument();

        // Slide 3: Favorite Genres & All Genres
        fireEvent.click(screen.getByRole('tab', { name: /Genres & Taste/i }));
        expect(screen.getAllByText('Sci-Fi').length).toBeGreaterThanOrEqual(1);
        expect(screen.getByText('Comedy')).toBeInTheDocument();

        // Slide 4: Top Rated
        fireEvent.click(screen.getByRole('tab', { name: /Top-Rated Picks/i }));
        expect(screen.getAllByText('Dune: Part Two').length).toBeGreaterThanOrEqual(1);
        fireEvent.click(screen.getByRole('button', { name: /Series \(1\)/i }));
        expect(screen.getAllByText('Silo').length).toBeGreaterThanOrEqual(1);

        // Slide 5: Share Studio
        fireEvent.click(screen.getByRole('tab', { name: /Share Card/i }));
        expect(screen.getByText(/Share Your 2026 Review/i)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Share Instagram Story Card/i })).toBeInTheDocument();
    });
});
