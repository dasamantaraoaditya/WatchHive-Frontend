import apiClient from './api';

const API_BASE_URL = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL) || 'http://localhost:5001/api/v1';

export interface YearReviewInfluencer {
    userId: string;
    username: string;
    displayName: string | null;
    profilePictureUrl: string | null;
    suggestedCount: number;
    watchedCount: number;
    conversionRate: number;
    avgRating: number | null;
    trustScore: number;
    badge: string;
    sampleTitles: string[];
    bestPick: {
        tmdbId: number;
        title: string;
        mediaType: 'movie' | 'tv';
        rating: number | null;
        posterPath: string | null;
    } | null;
}

export interface YearReviewGenreStat {
    name: string;
    count: number;
    percentage: number;
    avgRating: number | null;
}

export interface YearReviewFavoriteItem {
    id: string;
    tmdbId: number;
    title: string;
    type: 'MOVIE' | 'TV_SHOW' | 'EPISODE';
    mediaType: 'movie' | 'tv';
    rating: number | null;
    posterPath: string | null;
    backdropPath: string | null;
    review: string | null;
    isRewatch: boolean;
    watchedAt: string;
    releaseYear: string | null;
    suggestedByUsername: string | null;
}

export interface YearReviewData {
    year: number;
    availableYears: number[];
    user: {
        id: string;
        username: string;
        displayName: string | null;
        profilePictureUrl: string | null;
        level: number;
        xp: number;
        watchStreak: number;
    };
    summary: {
        totalWatches: number;
        moviesCount: number;
        tvShowsCount: number;
        rewatchesCount: number;
        ratedCount: number;
        averageRating: number;
        activeMonths: number;
        topMonth: { month: string; count: number } | null;
    };
    influencers: {
        totalSuggestionsReceived: number;
        totalSuggestionsWatched: number;
        mostSuggestedBy: YearReviewInfluencer | null;
        bestSuggester: YearReviewInfluencer | null;
        topInfluencers: YearReviewInfluencer[];
    };
    genres: {
        favoriteGenres: YearReviewGenreStat[];
        allGenres: YearReviewGenreStat[];
    };
    favorites: {
        topRatedOverall: YearReviewFavoriteItem[];
        topMovies: YearReviewFavoriteItem[];
        topShows: YearReviewFavoriteItem[];
    };
    shareToken?: string;
}

export const yearReviewService = {
    getMyYearReview: async (year?: number): Promise<YearReviewData> => {
        const query = year ? `?year=${year}` : '';
        return await apiClient.get<YearReviewData>(`/stats/year-review${query}`, { noCache: true } as any);
    },

    getPublicYearReview: async (identifier: string, year?: number, token?: string): Promise<YearReviewData> => {
        const params = new URLSearchParams();
        if (year) params.set('year', String(year));
        if (token) params.set('token', token);
        const qs = params.toString() ? `?${params.toString()}` : '';
        return await apiClient.get<YearReviewData>(`/stats/year-review/public/${encodeURIComponent(identifier)}${qs}`, { noCache: true } as any);
    },

    getPosterProxyUrl: (posterPath: string | null | undefined, size: 'w185' | 'w342' | 'w500' = 'w342'): string | null => {
        if (!posterPath || !posterPath.trim()) return null;
        const normalized = posterPath.startsWith('/') ? posterPath.trim() : `/${posterPath.trim()}`;
        return `${API_BASE_URL.replace(/\/$/, '')}/tmdb/poster-proxy?path=${encodeURIComponent(normalized)}&size=${size}`;
    },

    buildShareUrl: (data: YearReviewData): string => {
        const origin = typeof window !== 'undefined' ? window.location.origin : 'https://www.watchershive.com';
        const tokenPart = data.shareToken ? `?token=${encodeURIComponent(data.shareToken)}` : '';
        return `${origin}/watch-hive/year-review/${data.year}/${encodeURIComponent(data.user.username)}${tokenPart}`;
    },
};

export default yearReviewService;
