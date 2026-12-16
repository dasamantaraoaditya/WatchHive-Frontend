// Shared types used across EntryList, EntryCard and ExpandedCard

export interface TmdbDetails {
    poster_path: string | null;
    backdrop_path: string | null;
    overview: string;
    vote_average: number;
    genres: { name: string }[];
    runtime?: number | null;
    release_date?: string;
    first_air_date?: string;
    number_of_seasons?: number;
    tagline?: string;
    watch_providers?: any;
}

export const formatDate = (dateString?: string | null, fallback = 'Date not set') => {
    if (!dateString) return fallback;
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return fallback;
    return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    });
};

export const formatDateTime = (dateString?: string | null, fallback = '') => {
    if (!dateString) return fallback;
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return fallback;
    const datePart = date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    });
    const timePart = date.toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
    });
    return `${datePart} · ${timePart}`;
};

export const formatLoggedDateTime = (loggedAt?: string | null, createdAt?: string | null) => {
    return formatDateTime(loggedAt || createdAt, 'Recently logged');
};
