import apiClient from './api.js';

export interface SuggestedUser {
    id: string;
    username: string;
    displayName: string | null;
    profilePictureUrl: string | null;
}

export interface WatchBuddy {
    id: string;
    username: string;
    displayName: string | null;
    profilePictureUrl: string | null;
}

// Entry types
export interface Entry {
    id: string;
    userId: string;
    suggestedByUserId?: string | null;
    suggestedByUser?: SuggestedUser | null;
    tmdbId: number;
    title: string;
    type: 'MOVIE' | 'TV_SHOW' | 'EPISODE';
    watchedAt?: string | null;
    unspecifiedDate?: boolean;
    rating: number | null;
    review: string | null;
    tags: string[];
    isRewatch: boolean;
    isWatching?: boolean;
    startedAt?: string;
    completedAt?: string;
    currentSeason?: number | null;
    seasons?: number[] | null;
    currentEpisode?: number | null;
    totalEpisodesWatched?: number;
    totalEpisodesCount?: number | null;
    progressSeconds?: number | null;
    totalRuntimeSeconds?: number | null;
    watchLocation: string | null;
    watchBuddies?: WatchBuddy[];
    postToFeed?: boolean;
    loggedAt?: string;
    createdAt: string;
    updatedAt: string;
    user: {
        id: string;
        username: string;
        displayName: string | null;
        profilePictureUrl: string | null;
    };
    _count: {
        likes: number;
        comments: number;
    };
}

export interface CreateEntryData {
    tmdbId: number;
    title: string;
    type: 'MOVIE' | 'TV_SHOW' | 'EPISODE';
    watchedAt?: string | null;
    unspecifiedDate?: boolean;
    rating?: number;
    review?: string;
    tags?: string[];
    isRewatch?: boolean;
    isWatching?: boolean;
    startedAt?: string;
    completedAt?: string;
    watchLocation?: string;
    watchBuddyIds?: string[];
    suggestedByUserId?: string | null;
    postToFeed?: boolean;
    currentSeason?: number | null;
    seasons?: number[] | null;
    currentEpisode?: number | null;
    progressSeconds?: number | null;
    totalRuntimeSeconds?: number | null;
}

export interface UpdateEntryData {
    title?: string;
    type?: 'MOVIE' | 'TV_SHOW' | 'EPISODE';
    watchedAt?: string | null;
    unspecifiedDate?: boolean;
    rating?: number;
    review?: string;
    tags?: string[];
    isRewatch?: boolean;
    isWatching?: boolean;
    startedAt?: string;
    completedAt?: string;
    watchLocation?: string;
    watchBuddyIds?: string[];
    suggestedByUserId?: string | null;
    postToFeed?: boolean;
    currentSeason?: number | null;
    seasons?: number[] | null;
    currentEpisode?: number | null;
    progressSeconds?: number | null;
    totalRuntimeSeconds?: number | null;
}

export interface GetEntriesParams {
    userId?: string;
    tmdbId?: number;
    type?: 'MOVIE' | 'TV_SHOW' | 'EPISODE';
    rating?: number;
    tag?: string;
    isWatching?: boolean;
    watchedWithUserId?: string;
    suggestedByUserId?: string;
    suggestedOnly?: boolean;
    search?: string;
    limit?: number; // Default should be 10
    offset?: number;
    sortBy?: 'loggedAt' | 'completedAt' | 'watchedAt' | 'createdAt' | 'rating' | 'title';
    order?: 'asc' | 'desc';
}

export interface EntriesResponse {
    entries: Entry[];
    pagination: {
        total: number;
        limit: number;
        offset: number;
        hasMore: boolean;
    };
}

export interface EntryStats {
    totalEntries: number;
    movieCount: number;
    tvShowCount: number;
    episodeCount: number;
    averageRating: number;
    totalWatchTime: number;
}

// Entry API functions
export const entriesApi = {
    // Create a new entry
    createEntry: async (data: CreateEntryData): Promise<Entry> => {
        const response: any = await apiClient.post('/entries', data);
        return response?.entry || response;
    },

    // Get all entries with filters
    getEntries: async (params?: GetEntriesParams): Promise<EntriesResponse> => {
        return await apiClient.get<EntriesResponse>('/entries', { params });
    },

    // Get a single entry
    getEntry: async (id: string): Promise<Entry> => {
        const response: any = await apiClient.get(`/entries/${id}`);
        return response?.entry || response;
    },

    // Update an entry
    updateEntry: async (id: string, data: UpdateEntryData): Promise<Entry> => {
        const response: any = await apiClient.put(`/entries/${id}`, data);
        return response?.entry || response;
    },

    // Save or clear playback timestamp ("where I left off")
    updateProgress: async (
        id: string,
        data: {
            progressSeconds: number | null;
            totalRuntimeSeconds?: number | null;
            currentSeason?: number | null;
            currentEpisode?: number | null;
        }
    ): Promise<Entry> => {
        const response: any = await apiClient.patch(`/entries/${id}/progress`, data);
        return response?.entry || response;
    },

    // Delete an entry
    deleteEntry: async (id: string): Promise<void> => {
        await apiClient.delete(`/entries/${id}`);
    },

    // Get entry statistics
    getStats: async (): Promise<EntryStats> => {
        return await apiClient.get<EntryStats>('/entries/stats/summary');
    },

    // Get social entries for media (current user's entry and followed friends' entries)
    getMediaSocial: async (tmdbId: number): Promise<{ userEntry: Entry | null; friendsEntries: Entry[] }> => {
        return await apiClient.get<{ userEntry: Entry | null; friendsEntries: Entry[] }>(`/entries/media/${tmdbId}/social`);
    },
};

export default entriesApi;
