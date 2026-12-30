import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate, useLocation, useSearchParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ErrorState, Avatar, MovieDetailsSkeleton, EpisodeListSkeleton } from '../components/common';
import apiClient from '../services/api';
import { useWatchlist } from '../contexts/WatchlistContext';
import { useAuth } from '../contexts/AuthContext';
import { EntryForm } from '../components/entries/EntryForm';
import { formatLoggedDateTime } from '../components/entries/types';
import { SuggestUserSelector } from '../components/suggestions/SuggestUserSelector';
import { useUI, useCustomAlert } from '../contexts';
import { entriesApi, Entry } from '../services/entries.service';
import { formatUserFriendlyError } from '../utils/errorHandler';
import { shareCompletedWatch } from '../utils/shareHelper';
import { episodesApi, ShowProgress, FriendShowProgress } from '../services/episodes.service';
import { SITE_ORIGIN, useSeoMeta } from '../utils/seo';
import { PlaybackProgressModal } from '../components/entries/PlaybackProgressModal';
import { computePlaybackPercent, formatPlaybackTimestamp } from '../utils/playbackTime';

interface CastMember {
    id: number;
    name: string;
    character?: string;
    profile_path: string | null;
    order?: number;
}

interface SeasonSummary {
    id: number;
    season_number: number;
    name: string;
    episode_count: number;
    poster_path: string | null;
    air_date?: string;
    overview?: string;
}

interface EpisodeItem {
    id: number;
    episode_number: number;
    name: string;
    overview: string;
    still_path: string | null;
    air_date?: string;
    vote_average?: number;
    runtime?: number;
}

interface MovieDetails {
    id: number;
    title?: string;
    name?: string;
    overview: string;
    poster_path: string | null;
    backdrop_path: string | null;
    release_date?: string;
    first_air_date?: string;
    vote_average: number;
    genres: { id: number; name: string }[];
    runtime?: number;
    episode_run_time?: number[];
    number_of_seasons?: number;
    number_of_episodes?: number;
    seasons?: SeasonSummary[];
    tagline?: string;
    status?: string;
    original_language?: string;
    origin_country?: string[];
    credits?: {
        cast: CastMember[];
    };
    aggregate_credits?: {
        cast: CastMember[];
    };
    awards?: string | null;
    critic_ratings?: { Source: string; Value: string }[];
    box_office?: string | null;
    'watch/providers'?: {
        results: Record<string, {
            link?: string;
            flatrate?: { logo_path: string; provider_id: number; provider_name: string; display_priority: number }[];
            rent?: { logo_path: string; provider_id: number; provider_name: string; display_priority: number }[];
            buy?: { logo_path: string; provider_id: number; provider_name: string; display_priority: number }[];
            free?: { logo_path: string; provider_id: number; provider_name: string; display_priority: number }[];
        }>;
    };
}

const getFormatCategory = (details: MovieDetails, mediaType: 'movie' | 'tv') => {
    const genreNames = (details.genres || []).map(g => g.name.toLowerCase());
    const isAnimation = genreNames.includes('animation') || details.genres?.some(g => g.id === 16);
    const isDoc = genreNames.includes('documentary') || details.genres?.some(g => g.id === 99);
    const lang = (details.original_language || '').toLowerCase();
    const countries = details.origin_country || [];

    if (isDoc) {
        return { label: 'Documentary', icon: '📽️', color: 'bg-amber-500/10 text-amber-700 border-amber-500/30' };
    }

    if (isAnimation && (lang === 'ja' || countries.includes('JP'))) {
        return { label: 'Anime', icon: '🎌', color: 'bg-rose-500/10 text-rose-700 border-rose-500/30' };
    }

    if (mediaType === 'tv' && (lang === 'ko' || countries.includes('KR'))) {
        return { label: 'K-Drama', icon: '🇰🇷', color: 'bg-indigo-500/10 text-indigo-700 border-indigo-500/30' };
    }

    if (mediaType === 'tv' && (lang === 'ja' || countries.includes('JP')) && !isAnimation) {
        return { label: 'J-Drama', icon: '🇯🇵', color: 'bg-purple-500/10 text-purple-700 border-purple-500/30' };
    }

    if (mediaType === 'tv') {
        if (details.number_of_seasons === 1) {
            return { label: 'Miniseries / Limited Series', icon: '⚡', color: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/30' };
        }
        return { label: 'TV Series', icon: '📺', color: 'bg-blue-500/10 text-blue-700 border-blue-500/30' };
    }

    return { label: 'Feature Film', icon: '🎬', color: 'bg-amber-400/10 text-amber-700 border-amber-400/30' };
};

import { getDirectProviderLink } from '../utils/providerLinks';

const getDirectLink = (providerName: string, fallbackLink: string, title: string) => {
    return getDirectProviderLink(providerName, fallbackLink, title);
};

export const MovieDetailsPage: React.FC = () => {
    const { mediaType: paramMediaType, tmdbId: paramTmdbId } = useParams<{ mediaType: string; tmdbId: string }>();
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const location = useLocation();
    const { setPageTitle, setPageIcon } = useUI();
    const { alert, confirm } = useCustomAlert();
    const { watchlist, promptAddToWatchlist, removeFromList, isInWatchlist } = useWatchlist();
    const { user, isAuthenticated } = useAuth();

    const mediaType = (paramMediaType === 'tv' ? 'tv' : 'movie') as 'movie' | 'tv';
    const tmdbId = paramTmdbId ? parseInt(paramTmdbId, 10) : null;

    const [details, setDetails] = useState<MovieDetails | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [userEntry, setUserEntry] = useState<Entry | null>(null);
    const [friendsEntries, setFriendsEntries] = useState<Entry[]>([]);
    const [showFriendsModal, setShowFriendsModal] = useState(false);

    const [selectedSeasonNumber, setSelectedSeasonNumber] = useState<number | null>(null);
    const [seasonDetails, setSeasonDetails] = useState<{ episodes: EpisodeItem[]; overview?: string; name?: string } | null>(null);
    const [isSeasonLoading, setIsSeasonLoading] = useState(false);
    const [userProgress, setUserProgress] = useState<ShowProgress | null>(null);
    const [friendsProgress, setFriendsProgress] = useState<FriendShowProgress[]>([]);
    const [togglingEpisode, setTogglingEpisode] = useState<string | null>(null);
    const [completedSeasonNumber, setCompletedSeasonNumber] = useState<number | null>(null);
    const [progressModalTarget, setProgressModalTarget] = useState<{
        mode: 'entry' | 'episode';
        title: string;
        subtitle?: string;
        initialSeconds?: number | null;
        totalRuntimeSeconds?: number | null;
        seasonNumber?: number;
        episodeNumber?: number;
    } | null>(null);

    const handleToggleEpisode = async (seasonNum: number, epNum: number, epId?: number, epName?: string) => {
        if (!isAuthenticated) {
            navigate('/watch-hive/signup');
            return;
        }
        if (!tmdbId || togglingEpisode) return;
        const key = `${seasonNum}-${epNum}`;
        setTogglingEpisode(key);

        const isCurrentlyWatched = userProgress?.watchedEpisodes.some(
            w => w.seasonNumber === seasonNum && w.episodeNumber === epNum
        );

        const totalSeasonEps = seasonDetails?.episodes?.length || 0;
        const watchedInSeasonBefore = userProgress?.watchedEpisodes.filter(w => w.seasonNumber === seasonNum && w.episodeNumber !== epNum).length || 0;
        const willCompleteSeason = !isCurrentlyWatched && totalSeasonEps > 0 && (watchedInSeasonBefore + 1) >= totalSeasonEps;

        try {
            const res = await episodesApi.toggleEpisodeWatch(tmdbId, {
                seasonNumber: seasonNum,
                episodeNumber: epNum,
                episodeId: epId,
                episodeName: epName,
                isWatched: !isCurrentlyWatched,
            });
            setUserProgress(res.progress);
            if (willCompleteSeason) {
                setCompletedSeasonNumber(seasonNum);
                setIsCompletingWatch(true);
                setView('log');
            }
        } catch (e) {
            console.error('Failed to toggle episode watch:', e);
            alert('Failed to update episode watch state.', {
                title: 'Error',
                severity: 'error',
            });
        } finally {
            setTogglingEpisode(null);
        }
    };

    const handleCatchUpToEpisode = async (seasonNum: number, epNum: number) => {
        if (!isAuthenticated) {
            navigate('/watch-hive/signup');
            return;
        }
        if (!tmdbId) return;
        const confirmed = await confirm(
            `This will mark all episodes from Season 1 Episode 1 up to S${seasonNum} E${epNum} as watched.`,
            {
                title: `Catch Up to Season ${seasonNum}, Episode ${epNum}?`,
                confirmText: 'Mark All Watched',
                cancelText: 'Cancel',
            }
        );

        if (confirmed) {
            try {
                const res = await episodesApi.batchCatchUp(tmdbId, {
                    upToSeason: seasonNum,
                    upToEpisode: epNum,
                });
                setUserProgress(res.progress);
                const totalSeasonEps = seasonDetails?.episodes?.length || 0;
                const isSeasonDone = totalSeasonEps > 0 && epNum >= totalSeasonEps;
                if (isSeasonDone) {
                    setCompletedSeasonNumber(seasonNum);
                    setIsCompletingWatch(true);
                    setView('log');
                } else {
                    alert(`Marked all episodes up to S${seasonNum} E${epNum} as watched.`, {
                        title: 'Caught Up! 🐝',
                        severity: 'success',
                    });
                }
            } catch (e) {
                console.error('Failed to batch catch up:', e);
                alert('Failed to catch up episodes.', {
                    title: 'Error',
                    severity: 'error',
                });
            }
        }
    };

    useEffect(() => {
        if (details?.seasons && details.seasons.length > 0 && selectedSeasonNumber === null) {
            const firstValid = details.seasons.find(s => s.season_number > 0) || details.seasons[0];
            setSelectedSeasonNumber(firstValid.season_number);
        }
    }, [details, selectedSeasonNumber]);

    useEffect(() => {
        if (mediaType === 'tv' && tmdbId && selectedSeasonNumber !== null) {
            const fetchSeason = async () => {
                setIsSeasonLoading(true);
                try {
                    const data: any = await apiClient.get(`/tmdb/tv/${tmdbId}/season/${selectedSeasonNumber}`);
                    setSeasonDetails(data);
                } catch (e) {
                    console.error('Failed to fetch season details:', e);
                } finally {
                    setIsSeasonLoading(false);
                }
            };
            fetchSeason();
        }
    }, [mediaType, tmdbId, selectedSeasonNumber]);

    const initialAction = searchParams.get('action') || 'details';
    const [view, setView] = useState<'details' | 'log' | 'suggest'>(
        initialAction === 'log' ? 'log' : initialAction === 'suggest' ? 'suggest' : 'details'
    );

    useEffect(() => {
        const action = searchParams.get('action');
        if (action === 'log') {
            setView('log');
        } else if (action === 'suggest') {
            setView('suggest');
        }
    }, [searchParams]);
    const [isTransitioning, setIsTransitioning] = useState(false);
    const [isCompletingWatch, setIsCompletingWatch] = useState(false);
    const [isNavVisible, setIsNavVisible] = useState(true);
    const lastScrollY = useRef(0);

    useEffect(() => {
        setPageTitle(mediaType === 'tv' ? 'TV Details' : 'Movie Details');
        setPageIcon('movie');
    }, [mediaType, setPageTitle, setPageIcon]);

    // Lock body scroll while expanded view is active
    useEffect(() => {
        document.body.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = 'unset';
        };
    }, []);

    const fetchDetails = useCallback(async () => {
        if (!tmdbId) return;
        setLoading(true);
        setError(null);
        try {
            const endpoint = mediaType === 'movie' ? `/tmdb/movie/${tmdbId}` : `/tmdb/tv/${tmdbId}`;
            const [data, socialRes]: [any, any] = await Promise.all([
                apiClient.get(endpoint),
                isAuthenticated
                    ? entriesApi.getMediaSocial(tmdbId).catch(() => ({ userEntry: null, friendsEntries: [] }))
                    : Promise.resolve({ userEntry: null, friendsEntries: [] })
            ]);
            setDetails(data);

            if (isAuthenticated && socialRes?.userEntry) {
                setUserEntry(socialRes.userEntry);
            } else if (isAuthenticated) {
                // Resilient fallback: check user's watch entries directly for this TMDb ID
                try {
                    const checkRes: any = await apiClient.get(`/entries/check/${tmdbId}`);
                    if (checkRes?.hasWatched && checkRes?.existingEntry) {
                        setUserEntry(checkRes.existingEntry);
                    }
                } catch {
                    // Ignore check failure
                }
            }
            if (isAuthenticated && socialRes?.friendsEntries) {
                setFriendsEntries(socialRes.friendsEntries);
            }

            if (isAuthenticated && mediaType === 'tv') {
                try {
                    const [prog, fProg] = await Promise.all([
                        episodesApi.getShowProgress(tmdbId).catch(() => null),
                        episodesApi.getFriendsProgress(tmdbId).catch(() => []),
                    ]);
                    if (prog) setUserProgress(prog);
                    if (fProg) setFriendsProgress(fProg);
                } catch {
                    // Non-fatal
                }
            }
        } catch (err) {
            console.error('Failed to fetch details:', err);
            setError(formatUserFriendlyError(err, {
                resourceType: 'movie',
                defaultMessage: 'Failed to load cinematic details. The hive is a bit busy.'
            }));
        } finally {
            setLoading(false);
        }
    }, [tmdbId, mediaType, isAuthenticated]);

    useEffect(() => {
        fetchDetails();
    }, [fetchDetails]);

    // Handle scroll for sticky navbar hiding/showing
    const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
        const currentY = e.currentTarget.scrollTop;
        if (currentY > lastScrollY.current && currentY > 60) {
            if (isNavVisible) setIsNavVisible(false);
        } else if (currentY < lastScrollY.current) {
            if (!isNavVisible) setIsNavVisible(true);
        }
        lastScrollY.current = currentY;
    };

    const title = details?.title || details?.name || 'Loading...';
    const year = (details?.release_date || details?.first_air_date || '').substring(0, 4);
    const runtime = details?.runtime ? `${details.runtime}m` : details?.episode_run_time?.[0] ? `${details.episode_run_time[0]}m` : null;
    const primaryGenre = details?.genres?.[0]?.name;
    const inWatchlist = tmdbId ? isInWatchlist(tmdbId) : false;
    const watchlistItem = tmdbId ? watchlist?.items?.find((item) => Number(item.tmdbId) === Number(tmdbId)) : undefined;
    const querySuggestedByUserId = searchParams.get('suggestedByUserId') || searchParams.get('suggestedBy') || searchParams.get('ref');
    const querySuggestedByUsername = searchParams.get('suggestedByUsername') || searchParams.get('refUsername');

    const resolvedSuggestedByUser = location.state?.suggestedByUser || watchlistItem?.suggestedByUser || (querySuggestedByUsername ? { id: querySuggestedByUserId || '', username: querySuggestedByUsername } : null);
    const resolvedSuggestedByUserId = location.state?.suggestedByUserId || location.state?.suggestedByUser?.id || watchlistItem?.suggestedByUserId || watchlistItem?.suggestedByUser?.id || querySuggestedByUserId || null;

    const posterUrl = details?.poster_path
        ? `https://image.tmdb.org/t/p/original${details.poster_path}`
        : null;

    const backdropUrl = details?.backdrop_path
        ? `https://image.tmdb.org/t/p/original${details.backdrop_path}`
        : posterUrl;

    const seoOgImage = details?.backdrop_path
        ? `https://image.tmdb.org/t/p/w1280${details.backdrop_path}`
        : details?.poster_path
        ? `https://image.tmdb.org/t/p/w780${details.poster_path}`
        : undefined;

    useSeoMeta(
        details && tmdbId
            ? {
                  title: `${year ? `${title} (${year})` : title} — Ratings, Cast & Where to Watch | WatchersHive`,
                  description:
                      details.overview?.trim().slice(0, 220) ||
                      `Track ${title} on WatchersHive — ratings, reviews, cast, and streaming platforms.`,
                  canonicalPath: `/watch-hive/details/${mediaType}/${tmdbId}`,
                  image: seoOgImage,
                  imageAlt: `${title} on WatchersHive`,
                  ogType: mediaType === 'tv' ? 'video.tv_show' : 'video.movie',
                  keywords: `${title}, ${details.genres?.map((g) => g.name).join(', ') || ''}, WatchersHive, WatchHive, where to watch ${title}`,
                  jsonLd: {
                      '@context': 'https://schema.org',
                      '@type': mediaType === 'tv' ? 'TVSeries' : 'Movie',
                      url: `${SITE_ORIGIN}/watch-hive/details/${mediaType}/${tmdbId}`,
                      name: title,
                      datePublished: details.release_date || details.first_air_date || undefined,
                      description: details.overview || undefined,
                      image: seoOgImage,
                      genre: details.genres?.map((g) => g.name) || [],
                  },
              }
            : null,
        [details, tmdbId, mediaType, title, year, seoOgImage]
    );

    const handleStartWatching = async () => {
        if (!isAuthenticated) {
            navigate('/watch-hive/signup');
            return;
        }
        if (!tmdbId || isTransitioning) return;

        const confirmed = await confirm(
            inWatchlist
                ? `Would you like to move "${title}" to your Currently Watching log?`
                : `Would you like to add "${title}" to your Currently Watching log?`,
            {
                title: 'Log as Currently Watching',
                confirmText: inWatchlist ? 'Move to Currently Watching' : 'Start Watching',
                severity: 'primary',
            }
        );
        if (!confirmed) return;

        setIsTransitioning(true);
        try {
            const apiType = mediaType === 'tv' ? 'TV_SHOW' : 'MOVIE';
            const suggestedByUserId = resolvedSuggestedByUserId;
            const createdEntry = await entriesApi.createEntry({
                tmdbId,
                title,
                type: apiType,
                isWatching: true,
                startedAt: new Date().toISOString(),
                suggestedByUserId: suggestedByUserId || null,
                isRewatch: Boolean(userEntry && !userEntry.isWatching),
            });
            setUserEntry(createdEntry);

            // Remove from watchlist safely if present (non-blocking)
            if (inWatchlist) {
                try {
                    await removeFromList(tmdbId);
                } catch (removeErr) {
                    console.warn('[MovieDetails] Non-blocking watchlist removal failed:', removeErr);
                }
            }

            if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('watchhive:entry-created', { detail: createdEntry }));
            }

            await alert(`"${title}" has been added to your Currently Watching log!`, {
                title: 'Marked as Watching',
                severity: 'success',
                confirmText: 'Done',
                actionText: 'Share',
                actionIcon: 'share',
                onAction: () => {
                    shareCompletedWatch({
                        title,
                        tmdbId,
                        mediaType: mediaType || 'movie',
                        isWatching: true,
                    });
                },
            });
        } catch (err: any) {
            console.error('Failed to add to currently watching log:', err);
            const serverMsg = err?.response?.data?.error || err?.response?.data?.message;
            await alert(serverMsg || `Failed to add "${title}" to currently watching log. Please try again.`, {
                title: 'Error',
                severity: 'error',
            });
        } finally {
            setIsTransitioning(false);
        }
    };

    const handleWatchlistToggle = async () => {
        if (!isAuthenticated) {
            navigate('/watch-hive/signup');
            return;
        }
        if (!tmdbId) return;
        try {
            const suggestedByUserId = resolvedSuggestedByUserId;
            const suggestedByUser = resolvedSuggestedByUser;
            if (inWatchlist) {
                await removeFromList(tmdbId);
            } else {
                promptAddToWatchlist({
                    tmdbId,
                    mediaType,
                    title,
                    posterPath: details?.poster_path,
                    suggestedByUserId,
                    suggestedByUser,
                });
            }
        } catch (err) {
            console.error('Watchlist action failed', err);
        }
    };

    const handleShare = async () => {
        if (!details) return;
        const shareUrl = new URL(window.location.href);
        if (user?.id) {
            shareUrl.searchParams.set('suggestedByUserId', user.id);
            if (user.username) {
                shareUrl.searchParams.set('suggestedByUsername', user.username);
            }
        }
        const finalUrl = shareUrl.toString();
        const shareData = {
            title,
            text: `Check out ${title} on WatchersHive!`,
            url: finalUrl,
        };

        try {
            if (navigator.share) {
                await navigator.share(shareData);
            } else {
                await navigator.clipboard.writeText(finalUrl);
                await alert('Link copied to clipboard!', { title: 'Link Copied', severity: 'success' });
            }
        } catch (err) {
            console.error('Share failed', err);
        }
    };

    const handleBack = () => {
        const fromPath = (location.state as any)?.from;
        if (fromPath) {
            navigate(fromPath);
        } else if (window.history.length > 2) {
            navigate(-1);
        } else {
            navigate(isAuthenticated ? '/watch-hive/entries?tab=watching' : '/watch-hive');
        }
    };

    const formatDate = (dateString?: string) => {
        if (!dateString) return 'TBA';
        const date = new Date(dateString);
        if (isNaN(date.getTime())) return dateString;
        return date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    };

    return (
        <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.35, ease: [0.25, 0.46, 0.45, 0.94] } }}
            exit={{ opacity: 0, y: 0, transition: { duration: 0.35, ease: [0.4, 0, 0.2, 1] } }}
            onScroll={handleScroll}
            className={`fixed inset-y-0 right-0 left-0 ${isAuthenticated ? 'md:left-[256px]' : 'md:left-0'} z-[100] flex flex-col bg-[#FFF9F0] overflow-y-auto no-scrollbar font-display pb-40 md:pb-24`}
        >
            {/* Sticky Navigation Bar — with round arrow_back_ios button */}
            <div
                className={`sticky top-3 md:top-6 z-50 flex justify-between items-start px-4 md:px-6 pointer-events-none w-full max-w-full transition-all duration-300 ease-in-out ${
                    isNavVisible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4'
                }`}
            >
                {/* Back button — exact round arrow_back_ios design from ExpandedCard */}
                <motion.button
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.2 }}
                    onClick={handleBack}
                    className="w-11 h-11 rounded-full bg-white/40 border border-white/30 flex items-center justify-center text-[#ffb700] hover:bg-white/60 active:scale-95 transition-all pointer-events-auto shadow-md backdrop-blur-md"
                    title="Back"
                >
                    <span className="material-symbols-outlined text-[26px] ml-1">arrow_back_ios</span>
                </motion.button>

                {/* Right Action Icons */}
                <div className="flex items-center gap-2 pointer-events-auto">
                    <motion.button
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: 0.2 }}
                        onClick={handleShare}
                        className="w-11 h-11 rounded-full bg-white/40 border border-white/30 flex items-center justify-center text-[#2D2926] hover:bg-white/60 active:scale-95 transition-all pointer-events-auto shadow-md backdrop-blur-md"
                        title="Share"
                    >
                        <span className="material-symbols-outlined text-[20px]">share</span>
                    </motion.button>
                </div>
            </div>

            {loading ? (
                <MovieDetailsSkeleton />
            ) : error ? (
                <div className="py-20 px-6 max-w-md mx-auto">
                    <ErrorState message={error} onRetry={() => window.location.reload()} />
                </div>
            ) : details ? (
                <>
                    {view === 'details' ? (
                        <>
                            {/* Hero Header (Exact ExpandedCard Style) */}
                            <div className="relative w-full h-[60vh] md:h-[70vh] shrink-0 bg-[#FFF9F0] -mt-[56px] md:-mt-[64px]">
                                <picture>
                                    {backdropUrl && <source media="(min-width: 768px)" srcSet={backdropUrl} />}
                                    {posterUrl && (
                                        <img
                                            src={posterUrl}
                                            alt={title}
                                            className="absolute inset-0 w-full h-full object-cover object-top md:object-center"
                                        />
                                    )}
                                </picture>

                                {/* Cinematic Gradient Overlays */}
                                <div className="absolute inset-0 bg-gradient-to-t from-[#FFF9F0] via-[#FFF9F0]/60 to-transparent" />
                                <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-transparent" />

                                {/* Metadata at bottom of Hero */}
                                <div className="absolute bottom-0 left-0 right-0 p-6 md:p-10 flex flex-col gap-3">
                                    {(() => {
                                        const category = getFormatCategory(details, mediaType);
                                        return (
                                            <div className="flex items-center gap-2">
                                                <span className={`px-3.5 py-1 rounded-full text-xs font-black tracking-wide border flex items-center gap-1.5 shadow-md backdrop-blur-md ${category.color}`}>
                                                    <span>{category.icon}</span>
                                                    <span>{category.label}</span>
                                                </span>
                                            </div>
                                        );
                                    })()}
                                    <h1 className="text-4xl md:text-5xl font-black text-[#2D2926] tracking-tight drop-shadow-sm leading-tight">
                                        {title}
                                    </h1>
                                    <div className="flex flex-wrap items-center gap-3 text-[#2D2926]/70 font-bold text-xs md:text-sm uppercase tracking-[0.2em]">
                                        {primaryGenre && <span>{primaryGenre}</span>}
                                        {primaryGenre && year && <span className="opacity-40">•</span>}
                                        {year && <span>{year}</span>}
                                        {year && runtime && <span className="opacity-40">•</span>}
                                        {runtime && <span>{runtime}</span>}
                                    </div>
                                </div>
                            </div>

                            {/* Content Body */}
                            <div className="px-4 sm:px-6 md:px-10 pb-36 md:pb-24 pt-4 flex flex-col gap-8 md:gap-10 w-full relative z-10">
                                {/* Interactive Action Bar */}
                                <div className="flex flex-wrap items-center justify-between gap-4 p-5 bg-white rounded-3xl border border-[#ffb700]/20 shadow-sm">
                                    <div className="flex flex-wrap items-center gap-3 md:gap-4">
                                        <button
                                            onClick={handleWatchlistToggle}
                                            className={`px-5 py-2.5 rounded-2xl text-[11px] font-black uppercase tracking-widest flex items-center gap-2 transition-all shadow-xs ${
                                                inWatchlist
                                                    ? 'bg-[#ffb700] text-[#2D2926]'
                                                    : 'bg-[#FFF9F0] text-[#2D2926] hover:bg-[#ffb700]/10 border border-[#ffb700]/15'
                                            }`}
                                        >
                                            <span className="material-symbols-outlined text-[18px]">
                                                {inWatchlist ? 'bookmark_added' : 'bookmark_add'}
                                            </span>
                                            {inWatchlist ? 'In Watchlist' : 'Add to Watchlist'}
                                        </button>

                                        {!userEntry?.isWatching && (
                                            <button
                                                onClick={handleStartWatching}
                                                disabled={isTransitioning}
                                                className="px-5 py-2.5 rounded-2xl text-[11px] font-black uppercase tracking-widest bg-[#FFF9F0] text-[#2D2926] border border-[#ffb700]/15 hover:bg-[#ffb700]/10 flex items-center gap-2 transition-all shadow-xs cursor-pointer"
                                            >
                                                <span className="material-symbols-outlined text-[18px] text-[#ffb700]">
                                                     visibility
                                                 </span>
                                                 {isTransitioning ? 'Starting...' : 'Log Currently Watching'}
                                            </button>
                                        )}

                                        {userEntry?.isWatching ? (
                                            <button
                                                onClick={() => {
                                                    if (!isAuthenticated) {
                                                        navigate('/watch-hive/signup');
                                                        return;
                                                    }
                                                    setIsCompletingWatch(true);
                                                    setView('log');
                                                }}
                                                className="px-5 py-2.5 rounded-2xl text-[11px] font-black uppercase tracking-widest bg-[#ffb700] text-[#2D2926] hover:brightness-105 flex items-center gap-2 transition-all shadow-md shadow-[#ffb700]/20 cursor-pointer"
                                            >
                                                <span className="material-symbols-outlined text-[18px]">task_alt</span>
                                                Complete Watch
                                            </button>
                                        ) : userEntry ? (
                                            <button
                                                onClick={() => {
                                                    if (!isAuthenticated) {
                                                        navigate('/watch-hive/signup');
                                                        return;
                                                    }
                                                    setIsCompletingWatch(false);
                                                    setView('log');
                                                }}
                                                className="px-5 py-2.5 rounded-2xl text-[11px] font-black uppercase tracking-widest bg-[#FFF9F0] text-[#2D2926] border border-[#ffb700]/30 hover:bg-[#ffb700]/10 flex items-center gap-2 transition-all shadow-xs cursor-pointer"
                                            >
                                                <span className="material-symbols-outlined text-[18px] text-[#ffb700]">edit_note</span>
                                                {userEntry.rating != null && !isNaN(Number(userEntry.rating)) ? `Edit Watch (⭐ ${Number(userEntry.rating).toFixed(1)})` : 'Edit Your Watch ✓'}
                                            </button>
                                        ) : (
                                            <button
                                                onClick={() => {
                                                    if (!isAuthenticated) {
                                                        navigate('/watch-hive/signup');
                                                        return;
                                                    }
                                                    setIsCompletingWatch(false);
                                                    setView('log');
                                                }}
                                                className="px-5 py-2.5 rounded-2xl text-[11px] font-black uppercase tracking-widest bg-[#ffb700] text-[#2D2926] hover:brightness-105 flex items-center gap-2 transition-all shadow-md shadow-[#ffb700]/20 cursor-pointer"
                                            >
                                                <span className="material-symbols-outlined text-[18px]">edit_note</span>
                                                Log Watch
                                            </button>
                                        )}

                                        <button
                                            onClick={() => {
                                                if (!isAuthenticated) {
                                                    navigate('/watch-hive/signup');
                                                    return;
                                                }
                                                setView('suggest');
                                            }}
                                            className="px-5 py-2.5 rounded-2xl text-[11px] font-black uppercase tracking-widest bg-[#FFF9F0] text-[#2D2926] border border-[#ffb700]/15 hover:bg-[#ffb700]/10 flex items-center gap-2 transition-all shadow-xs"
                                        >
                                            <span className="material-symbols-outlined text-[18px] text-[#ffb700]">send</span>
                                            Suggest
                                        </button>
                                    </div>
                                </div>

                                {/* Friends Who Watched Bar (Social Proof) */}
                                {friendsEntries.length > 0 && (
                                    <div
                                        onClick={() => setShowFriendsModal(true)}
                                        className="flex items-center justify-between gap-3 p-4 bg-[#FFF9F0] hover:bg-[#FFF3E0] border border-[#ffb700]/30 rounded-2xl cursor-pointer transition-all shadow-xs group"
                                    >
                                        <div className="flex items-center gap-3 min-w-0">
                                            {/* Overlapping Avatars */}
                                            <div className="flex items-center -space-x-2 shrink-0">
                                                {friendsEntries.slice(0, 3).map((fe) => (
                                                    <div key={fe.id} className="relative ring-2 ring-white rounded-full">
                                                        <Avatar
                                                            src={fe.user?.profilePictureUrl}
                                                            name={fe.user?.displayName || fe.user?.username || 'Friend'}
                                                            size="sm"
                                                        />
                                                    </div>
                                                ))}
                                                {friendsEntries.length > 3 && (
                                                    <div className="relative z-10 w-8 h-8 rounded-full bg-[#ffb700] border-2 border-white flex items-center justify-center text-[10px] font-black text-[#2D2926]">
                                                        +{friendsEntries.length - 3}
                                                    </div>
                                                )}
                                            </div>

                                            {/* Summary text */}
                                            <div className="min-w-0">
                                                <p className="text-sm font-black text-[#2D2926] truncate">
                                                    {friendsEntries.length === 1
                                                        ? `${friendsEntries[0].user?.displayName || friendsEntries[0].user?.username || '1 friend'} watched this`
                                                        : friendsEntries.length === 2
                                                        ? `${friendsEntries[0].user?.displayName || friendsEntries[0].user?.username} and ${friendsEntries[1].user?.displayName || friendsEntries[1].user?.username} watched this`
                                                        : `${friendsEntries[0].user?.displayName || friendsEntries[0].user?.username} and ${friendsEntries.length - 1} others watched this`}
                                                </p>
                                                <p className="text-xs font-semibold text-slate-500">
                                                    Click to view friend reviews & ratings
                                                </p>
                                            </div>
                                        </div>

                                        {/* Trailing Rating Badge & Chevron */}
                                        <div className="flex items-center gap-2 shrink-0">
                                            {(() => {
                                                const rated = friendsEntries.filter(f => f.rating != null && !isNaN(Number(f.rating)) && Number(f.rating) > 0);
                                                if (rated.length === 0) return null;
                                                const avg = (rated.reduce((acc, curr) => acc + (Number(curr.rating) || 0), 0) / rated.length).toFixed(1);
                                                return (
                                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#ffb700]/20 border border-[#ffb700]/40 rounded-xl text-xs font-black text-[#2D2926]">
                                                        ⭐ {avg}
                                                    </span>
                                                );
                                            })()}
                                            <span className="material-symbols-outlined text-slate-400 group-hover:text-[#2D2926] transition-colors">
                                                chevron_right
                                            </span>
                                        </div>
                                    </div>
                                )}

                                {/* Logged Watch Entry & Suggested By Card */}
                                {userEntry && (
                                    <div className="flex flex-col gap-4 p-6 bg-amber-50/70 border border-amber-200/90 rounded-3xl shadow-sm">
                                        <div className="flex flex-wrap items-center justify-between gap-3">
                                            <div className="flex items-center gap-2">
                                                <span className="w-8 h-8 rounded-xl bg-amber-400/20 flex items-center justify-center text-amber-600 text-lg">
                                                    {userEntry.isWatching ? '👁️' : '⭐'}
                                                </span>
                                                <div>
                                                    <h3 className="text-base font-black text-[#2D2926]">
                                                        {userEntry.isWatching ? 'Currently Watching' : 'Your Watch Entry'}
                                                    </h3>
                                                    <p className="text-xs font-bold text-slate-500">
                                                        {userEntry.isWatching
                                                            ? (userEntry.startedAt ? `Started ${formatDate(userEntry.startedAt)}` : 'In your active watching queue')
                                                            : (userEntry.watchedAt ? `Watched ${formatDate(userEntry.watchedAt)}` : 'Watch date not set')}
                                                        {` • Logged ${formatLoggedDateTime(userEntry.loggedAt, userEntry.createdAt)}`}
                                                        {userEntry.rating ? ` • Rated ${userEntry.rating} / 10` : ''}
                                                        {userEntry.isWatching && userEntry.progressSeconds && userEntry.progressSeconds > 0
                                                            ? ` • Left off at ${formatPlaybackTimestamp(userEntry.progressSeconds)}`
                                                            : ''}
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="flex flex-wrap items-center gap-2">
                                                {userEntry.isWatching && (
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            const runtimeSecs =
                                                                userEntry.totalRuntimeSeconds ||
                                                                (details?.runtime ? details.runtime * 60 : details?.episode_run_time?.[0] ? details.episode_run_time[0] * 60 : null);
                                                            setProgressModalTarget({
                                                                mode: 'entry',
                                                                title,
                                                                subtitle:
                                                                    mediaType === 'tv' && userEntry.currentSeason
                                                                        ? `S${userEntry.currentSeason}${userEntry.currentEpisode ? ` E${userEntry.currentEpisode}` : ''}`
                                                                        : undefined,
                                                                initialSeconds: userEntry.progressSeconds,
                                                                totalRuntimeSeconds: runtimeSecs,
                                                            });
                                                        }}
                                                        className={`px-3.5 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 transition-all shadow-xs cursor-pointer ${
                                                            userEntry.progressSeconds && userEntry.progressSeconds > 0
                                                                ? 'bg-[#FFF3E0] border border-[#FFB700] text-[#262626] hover:bg-[#FFB700]/25'
                                                                : 'bg-white/90 border border-amber-200 text-[#2D2926] hover:bg-amber-100/60'
                                                        }`}
                                                    >
                                                        <span className="material-symbols-outlined text-[15px] text-[#E59700]">timer</span>
                                                        {userEntry.progressSeconds && userEntry.progressSeconds > 0
                                                            ? `Left at ${formatPlaybackTimestamp(userEntry.progressSeconds)}`
                                                            : 'Save Time'}
                                                    </button>
                                                )}
                                                {userEntry.isWatching && (
                                                    <button
                                                        onClick={() => {
                                                            setIsCompletingWatch(true);
                                                            setView('log');
                                                        }}
                                                        className="px-3.5 py-1.5 rounded-xl text-xs font-black bg-[#ffb700] text-[#2D2926] hover:brightness-105 flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
                                                    >
                                                        <span className="material-symbols-outlined text-[16px]">task_alt</span>
                                                        Complete Watch
                                                    </button>
                                                )}

                                                <button
                                                    onClick={() => {
                                                        setIsCompletingWatch(false);
                                                        setView('log');
                                                    }}
                                                    className="px-3 py-1.5 rounded-xl text-xs font-bold bg-white/90 border border-amber-200 text-[#2D2926] hover:bg-amber-100/60 flex items-center gap-1.5 transition-all cursor-pointer"
                                                >
                                                    <span className="material-symbols-outlined text-[14px]">edit</span>
                                                    Edit
                                                </button>

                                                {/* Suggested By badge */}
                                                {userEntry.suggestedByUser && (
                                                    <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-amber-100/80 border border-amber-300/80 rounded-2xl text-xs font-black text-amber-900 shadow-2xs">
                                                        <span>💡 Suggested by</span>
                                                        <Avatar 
                                                            src={userEntry.suggestedByUser.profilePictureUrl} 
                                                            name={userEntry.suggestedByUser.displayName || userEntry.suggestedByUser.username} 
                                                            size="xxs" 
                                                        />
                                                        <span className="underline truncate max-w-[150px]" title={`@${userEntry.suggestedByUser.username}`}>
                                                            @{userEntry.suggestedByUser.username.length > 10 ? `${userEntry.suggestedByUser.username.slice(0, 10)}...` : userEntry.suggestedByUser.username}
                                                        </span>
                                                    </div>
                                                )}

                                                {/* Watch Buddies (Watched with) */}
                                                {userEntry.watchBuddies && userEntry.watchBuddies.length > 0 && (
                                                    <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-100/80 border border-amber-300/80 rounded-2xl text-xs font-black text-amber-900 shadow-2xs flex-wrap">
                                                        <span className="flex items-center gap-1 text-[11px] font-bold text-amber-900/80">
                                                            <span className="material-symbols-outlined text-[14px] text-amber-600">group</span>
                                                            {userEntry.isWatching ? 'Watching with' : 'Watched with'}
                                                        </span>
                                                        {userEntry.watchBuddies.map((buddy: any) => (
                                                            <Link
                                                                key={buddy.id}
                                                                to={`/watch-hive/profile/${buddy.id}`}
                                                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-200/80 hover:bg-amber-300 text-[#2D2926] font-bold text-[11px] transition-colors"
                                                                title={`@${buddy.username}`}
                                                            >
                                                                <Avatar
                                                                    src={buddy.profilePictureUrl}
                                                                    name={buddy.displayName || buddy.username}
                                                                    size="xxs"
                                                                />
                                                                <span>@{buddy.username}</span>
                                                            </Link>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        {userEntry.review && (
                                            <p className="text-sm font-medium text-[#2D2926]/90 italic border-l-2 border-amber-400 pl-3 py-0.5">
                                                "{userEntry.review}"
                                            </p>
                                        )}
                                        {userEntry.isWatching && userEntry.progressSeconds && userEntry.progressSeconds > 0 && (() => {
                                            const runtimeSecs =
                                                userEntry.totalRuntimeSeconds ||
                                                (details?.runtime ? details.runtime * 60 : details?.episode_run_time?.[0] ? details.episode_run_time[0] * 60 : null);
                                            const pct = computePlaybackPercent(userEntry.progressSeconds, runtimeSecs);
                                            if (pct === null) return null;
                                            return (
                                                <div className="flex flex-col gap-1 pt-1">
                                                    <div className="flex items-center justify-between text-[11px] font-bold text-[#525252]">
                                                        <span>Paused at {formatPlaybackTimestamp(userEntry.progressSeconds)}</span>
                                                        <span>{pct}% watched</span>
                                                    </div>
                                                    <div className="w-full h-1.5 rounded-full bg-amber-200/60 overflow-hidden">
                                                        <div className="h-full bg-[#FFB700] rounded-full transition-all" style={{ width: `${pct}%` }} />
                                                    </div>
                                                </div>
                                            );
                                        })()}
                                    </div>
                                )}

                                {/* Accolades & Critic Reception Section */}
                                {(details.awards || (details.critic_ratings && details.critic_ratings.length > 0)) && (
                                    <div className="flex flex-col gap-4 bg-gradient-to-r from-amber-500/10 via-amber-400/5 to-white p-6 md:p-8 rounded-3xl border border-amber-400/30 shadow-sm relative overflow-hidden">
                                        <div className="flex items-center gap-3.5">
                                            <span className="w-10 h-10 rounded-2xl bg-amber-400/20 flex items-center justify-center text-2xl shadow-2xs shrink-0">
                                                🏆
                                            </span>
                                            <div className="min-w-0">
                                                <h3 className="text-[#2D2926] text-lg font-black tracking-tight">Accolades & Recognition</h3>
                                                {details.awards && (
                                                    <p className="text-sm font-extrabold text-amber-950 mt-0.5 leading-snug">{details.awards}</p>
                                                )}
                                            </div>
                                        </div>

                                        {details.critic_ratings && details.critic_ratings.length > 0 && (
                                            <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-amber-400/20">
                                                {details.critic_ratings.map((r, idx) => (
                                                    <div key={idx} className="px-4 py-2 bg-white/90 rounded-2xl border border-black/5 shadow-2xs flex items-center gap-2">
                                                        <span className="text-xs font-black text-slate-400">{r.Source}:</span>
                                                        <span className="text-xs font-black text-[#2D2926]">{r.Value}</span>
                                                    </div>
                                                ))}
                                                {details.box_office && (
                                                    <div className="px-4 py-2 bg-white/90 rounded-2xl border border-black/5 shadow-2xs flex items-center gap-2">
                                                        <span className="text-xs font-black text-slate-400">Box Office:</span>
                                                        <span className="text-xs font-black text-emerald-600">{details.box_office}</span>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* Synopsis */}
                                <div className="flex flex-col gap-4">
                                    <h3 className="text-[#ffb700] text-xs font-bold uppercase tracking-[0.3em] flex items-center gap-3">
                                        <span className="w-8 h-[2px] bg-[#ffb700]"></span>
                                        Synopsis
                                    </h3>
                                    <p className="text-[#2D2926]/80 text-lg md:text-xl leading-relaxed font-serif tracking-wide">
                                        {details.overview || 'No synopsis available for this title.'}
                                    </p>
                                </div>

                                {/* Metadata Grid */}
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                    <div className="flex flex-col gap-1 p-5 rounded-3xl bg-white border border-[#ffb700]/20 shadow-sm hover:shadow-md transition-shadow">
                                        <span className="text-[#2D2926]/50 text-[10px] font-bold uppercase tracking-widest">
                                            TMDB Score
                                        </span>
                                        <span className="text-[#2D2926] text-2xl font-black">
                                            {details.vote_average ? `⭐ ${details.vote_average.toFixed(1)}` : '-'}
                                        </span>
                                    </div>
                                    <div className="flex flex-col gap-1 p-5 rounded-3xl bg-white border border-[#ffb700]/20 shadow-sm hover:shadow-md transition-shadow">
                                        <span className="text-[#2D2926]/50 text-[10px] font-bold uppercase tracking-widest">
                                            Release Date
                                        </span>
                                        <span className="text-[#2D2926] text-sm font-bold mt-1 tracking-wide">
                                            {formatDate(details.release_date || details.first_air_date)}
                                        </span>
                                    </div>
                                    <div className="flex flex-col gap-1 p-5 rounded-3xl bg-white border border-[#ffb700]/20 shadow-sm hover:shadow-md transition-shadow">
                                        <span className="text-[#2D2926]/50 text-[10px] font-bold uppercase tracking-widest">
                                            Runtime
                                        </span>
                                        <span className="text-[#2D2926] text-sm font-bold mt-1 tracking-wide">
                                            {runtime || 'N/A'}
                                        </span>
                                    </div>
                                    <div className="flex flex-col gap-1 p-5 rounded-3xl bg-white border border-[#ffb700]/20 shadow-sm hover:shadow-md transition-shadow">
                                        <span className="text-[#2D2926]/50 text-[10px] font-bold uppercase tracking-widest">
                                            Format Category
                                        </span>
                                        <span className="text-[#2D2926] text-sm font-bold mt-1 tracking-wide uppercase flex items-center gap-1">
                                            <span>{getFormatCategory(details, mediaType).icon}</span>
                                            <span>{getFormatCategory(details, mediaType).label}</span>
                                        </span>
                                    </div>
                                </div>

                                {/* Star Cast Carousel */}
                                {(() => {
                                    const castList = details.credits?.cast || details.aggregate_credits?.cast || [];
                                    if (!castList || castList.length === 0) return null;

                                    return (
                                        <div className="flex flex-col gap-4">
                                            <h3 className="text-[#ffb700] text-xs font-bold uppercase tracking-[0.3em] flex items-center gap-3">
                                                <span className="w-8 h-[2px] bg-[#ffb700]"></span>
                                                Cast & Performers ({castList.length})
                                            </h3>
                                            <div className="flex gap-4 overflow-x-auto pb-4 no-scrollbar -mx-6 px-6 md:mx-0 md:px-0">
                                                {castList.slice(0, 15).map(member => (
                                                    <div 
                                                        key={member.id}
                                                        className="w-32 shrink-0 bg-white border border-black/5 rounded-2xl p-3 shadow-2xs flex flex-col items-center text-center group hover:border-[#ffb700]/30 transition-all"
                                                    >
                                                        {member.profile_path ? (
                                                            <img 
                                                                src={`https://image.tmdb.org/t/p/w185${member.profile_path}`} 
                                                                alt={member.name}
                                                                className="w-20 h-20 object-cover rounded-full shadow-xs mb-2 group-hover:scale-105 transition-transform" 
                                                            />
                                                        ) : (
                                                            <div className="w-20 h-20 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-2">
                                                                <span className="material-symbols-outlined text-2xl">person</span>
                                                            </div>
                                                        )}
                                                        <span className="text-xs font-black text-[#2D2926] line-clamp-1 group-hover:text-[#ffb700] transition-colors">
                                                            {member.name}
                                                        </span>
                                                        {member.character && (
                                                            <span className="text-[10px] font-bold text-slate-400 line-clamp-2 mt-0.5">
                                                                {member.character}
                                                            </span>
                                                        )}
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    );
                                })()}

                                {/* Where to Watch (Above Episodes) */}
                                {(() => {
                                    const watchProvidersData = details['watch/providers']?.results;
                                    const localProviders = watchProvidersData
                                        ? watchProvidersData.IN || watchProvidersData.US || Object.values(watchProvidersData)[0]
                                        : null;

                                    if (!localProviders) return null;

                                    const streamingProviders = localProviders.flatrate || localProviders.free || [];
                                    const rentProviders = localProviders.rent || [];
                                    const buyProviders = localProviders.buy || [];

                                    if (!streamingProviders.length && !rentProviders.length && !buyProviders.length) return null;

                                    return (
                                        <div className="flex flex-col gap-4 bg-white p-8 md:p-10 rounded-3xl border border-[#ffb700]/20 shadow-sm relative overflow-hidden group">
                                            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-[#ffb700]/40 via-[#ffb700] to-[#ffb700]/40 opacity-80"></div>
                                            <h3 className="text-[#2D2926]/50 text-xs font-bold uppercase tracking-[0.3em] flex items-center gap-2">
                                                <span>Where to Watch</span>
                                            </h3>
                                            <div className="flex flex-col gap-3">
                                                {streamingProviders.length > 0 && (
                                                    <div className="flex flex-wrap items-center gap-3">
                                                        <span className="text-xs font-bold text-[#2D2926]/60 w-16">Stream:</span>
                                                        {streamingProviders.map((p: any) => (
                                                            <a
                                                                href={getDirectLink(p.provider_name, localProviders.link || '', title)}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                key={p.provider_id}
                                                                className="shrink-0 hover:scale-105 transition-transform duration-200"
                                                                title={p.provider_name}
                                                            >
                                                                <img
                                                                    src={`https://image.tmdb.org/t/p/w92${p.logo_path}`}
                                                                    alt={p.provider_name}
                                                                    className="w-10 h-10 rounded-xl shadow-xs border border-[#2D2926]/5"
                                                                />
                                                            </a>
                                                        ))}
                                                    </div>
                                                )}
                                                {rentProviders.length > 0 && (
                                                    <div className="flex flex-wrap items-center gap-3">
                                                        <span className="text-xs font-bold text-[#2D2926]/60 w-16">Rent:</span>
                                                        {rentProviders.map((p: any) => (
                                                            <a
                                                                href={getDirectLink(p.provider_name, localProviders.link || '', title)}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                key={p.provider_id}
                                                                className="shrink-0 hover:scale-105 transition-transform duration-200"
                                                                title={p.provider_name}
                                                            >
                                                                <img
                                                                    src={`https://image.tmdb.org/t/p/w92${p.logo_path}`}
                                                                    alt={p.provider_name}
                                                                    className="w-10 h-10 rounded-xl shadow-xs border border-[#2D2926]/5"
                                                                />
                                                            </a>
                                                        ))}
                                                    </div>
                                                )}
                                                {buyProviders.length > 0 && (
                                                    <div className="flex flex-wrap items-center gap-3">
                                                        <span className="text-xs font-bold text-[#2D2926]/60 w-16">Buy:</span>
                                                        {buyProviders.map((p: any) => (
                                                            <a
                                                                href={getDirectLink(p.provider_name, localProviders.link || '', title)}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                key={p.provider_id}
                                                                className="shrink-0 hover:scale-105 transition-transform duration-200"
                                                                title={p.provider_name}
                                                            >
                                                                <img
                                                                    src={`https://image.tmdb.org/t/p/w92${p.logo_path}`}
                                                                    alt={p.provider_name}
                                                                    className="w-10 h-10 rounded-xl shadow-xs border border-[#2D2926]/5"
                                                                />
                                                            </a>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })()}

                                {/* Season & Episode Drill Down Accordion */}
                                {mediaType === 'tv' && details.seasons && details.seasons.length > 0 && (
                                    <div className="flex flex-col gap-6 bg-white p-6 md:p-8 rounded-3xl border border-[#ffb700]/20 shadow-sm">
                                        <div className="flex flex-wrap items-center justify-between gap-4">
                                            <div>
                                                <h3 className="text-xl font-black text-[#2D2926] tracking-tight">Seasons & Episode Guide</h3>
                                                <p className="text-xs font-bold text-slate-400 mt-0.5">
                                                    {details.number_of_seasons || details.seasons.length} Season(s) • {details.number_of_episodes || '—'} Total Episodes
                                                </p>
                                            </div>
                                            {userProgress && userProgress.totalEpisodesWatched > 0 && (
                                                <div className="flex items-center gap-2 bg-[#ffb700]/10 border border-[#ffb700]/30 px-3 py-1.5 rounded-2xl">
                                                    <span className="text-xs font-black text-[#2D2926]">
                                                        Overall: {userProgress.totalEpisodesWatched} eps watched ({userProgress.progressPercentage}%)
                                                    </span>
                                                </div>
                                            )}
                                        </div>

                                        {/* Season Selector Tabs */}
                                        <div className="flex gap-3 overflow-x-auto pb-2 no-scrollbar">
                                            {details.seasons.map(s => (
                                                <button
                                                    key={s.id || s.season_number}
                                                    onClick={() => setSelectedSeasonNumber(s.season_number)}
                                                    className={`px-4 py-2.5 rounded-2xl text-xs font-black tracking-wide shrink-0 transition-all cursor-pointer ${
                                                        selectedSeasonNumber === s.season_number
                                                            ? 'bg-[#ffb700] text-[#2D2926] shadow-md shadow-[#ffb700]/20'
                                                            : 'bg-slate-50 text-[#2D2926]/70 hover:bg-slate-100 border border-black/5'
                                                    }`}
                                                >
                                                    {s.name || `Season ${s.season_number}`} ({s.episode_count} eps)
                                                </button>
                                            ))}
                                        </div>

                                        {/* Selected Season Progress Bar */}
                                        {seasonDetails?.episodes && seasonDetails.episodes.length > 0 && selectedSeasonNumber !== null && (() => {
                                            const totalInSeason = seasonDetails.episodes.length;
                                            const watchedInSeason = seasonDetails.episodes.filter(ep =>
                                                userProgress?.watchedEpisodes?.some(w => w.seasonNumber === selectedSeasonNumber && w.episodeNumber === ep.episode_number)
                                            ).length;
                                            const seasonPercentage = totalInSeason > 0 ? Math.round((watchedInSeason / totalInSeason) * 100) : 0;

                                            return (
                                                <div className="flex flex-col gap-2 bg-slate-50/80 p-4 rounded-2xl border border-black/5">
                                                    <div className="flex items-center justify-between text-xs font-black text-[#2D2926]">
                                                        <span>Season {selectedSeasonNumber} Progress</span>
                                                        <span className="text-[#b38000]">{watchedInSeason} / {totalInSeason} eps ({seasonPercentage}%)</span>
                                                    </div>
                                                    <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                                                        <div
                                                            className="bg-[#ffb700] h-full rounded-full transition-all duration-500"
                                                            style={{ width: `${seasonPercentage}%` }}
                                                        />
                                                    </div>
                                                </div>
                                            );
                                        })()}

                                        {/* Selected Season Episodes */}
                                        {isSeasonLoading ? (
                                            <EpisodeListSkeleton />
                                        ) : seasonDetails?.episodes && seasonDetails.episodes.length > 0 ? (
                                            <div className="flex flex-col gap-3 mt-2">
                                                {seasonDetails.episodes.map(ep => {
                                                    const isWatched = userProgress?.watchedEpisodes?.some(
                                                        w => w.seasonNumber === selectedSeasonNumber && w.episodeNumber === ep.episode_number
                                                    );
                                                    const isToggling = togglingEpisode === `${selectedSeasonNumber}-${ep.episode_number}`;

                                                    return (
                                                        <div 
                                                            key={ep.id || ep.episode_number}
                                                            className={`p-4 rounded-2xl border transition-all flex flex-col md:flex-row gap-4 ${
                                                                isWatched
                                                                    ? 'bg-amber-50/30 border-[#ffb700]/30 hover:bg-amber-50/50'
                                                                    : 'bg-slate-50/70 hover:bg-[#ffb700]/5 border-black/5 hover:border-[#ffb700]/30'
                                                            }`}
                                                        >
                                                            {ep.still_path ? (
                                                                <img 
                                                                    src={`https://image.tmdb.org/t/p/w300${ep.still_path}`} 
                                                                    alt={ep.name}
                                                                    className="w-full md:w-40 h-24 object-cover rounded-xl shadow-xs shrink-0"
                                                                />
                                                            ) : (
                                                                <div className="w-full md:w-40 h-24 bg-slate-200 rounded-xl flex items-center justify-center text-slate-400 shrink-0">
                                                                    <span className="material-symbols-outlined text-3xl">tv</span>
                                                                </div>
                                                            )}

                                                            <div className="flex flex-col min-w-0 flex-grow gap-1">
                                                                <div className="flex items-center justify-between gap-2">
                                                                    <div className="flex items-center gap-2 min-w-0">
                                                                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                                                                            isWatched ? 'bg-[#ffb700] text-[#2D2926]' : 'bg-[#ffb700]/10 text-[#ffb700]'
                                                                        }`}>
                                                                            EP {ep.episode_number}
                                                                        </span>
                                                                        <h4 className="text-sm font-black text-[#2D2926] truncate">
                                                                            {ep.name}
                                                                        </h4>
                                                                    </div>
                                                                    {ep.vote_average && ep.vote_average > 0 && (
                                                                        <span className="text-xs font-black text-amber-500 flex items-center gap-0.5 shrink-0">
                                                                            ⭐ {ep.vote_average.toFixed(1)}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                <div className="flex items-center gap-3 text-[11px] font-bold text-slate-400">
                                                                    {ep.air_date && <span>Aired: {formatDate(ep.air_date)}</span>}
                                                                    {ep.runtime && <span>• {ep.runtime}m</span>}
                                                                </div>
                                                                <p className="text-xs text-slate-600 font-medium line-clamp-2 mt-1">
                                                                    {ep.overview || 'No episode synopsis available.'}
                                                                </p>
                                                            </div>

                                                            {/* Episode Action Controls */}
                                                            <div className="flex items-center gap-2 shrink-0 self-start md:self-center mt-2 md:mt-0">
                                                                {!isWatched && selectedSeasonNumber !== null && (() => {
                                                                    const isPausedHere =
                                                                        userProgress?.pausedSeason === selectedSeasonNumber &&
                                                                        userProgress?.pausedEpisode === ep.episode_number &&
                                                                        Boolean(userProgress?.pausedAtSeconds && userProgress.pausedAtSeconds > 0);
                                                                    return (
                                                                        <button
                                                                            type="button"
                                                                            title={isPausedHere ? `Paused at ${formatPlaybackTimestamp(userProgress?.pausedAtSeconds)}` : `Save where you left off in S${selectedSeasonNumber} E${ep.episode_number}`}
                                                                            onClick={(e) => {
                                                                                e.stopPropagation();
                                                                                if (!isAuthenticated) {
                                                                                    navigate('/watch-hive/signup');
                                                                                    return;
                                                                                }
                                                                                const epRuntimeSecs = ep.runtime ? ep.runtime * 60 : (details?.episode_run_time?.[0] ? details.episode_run_time[0] * 60 : null);
                                                                                setProgressModalTarget({
                                                                                    mode: 'episode',
                                                                                    title,
                                                                                    subtitle: `S${selectedSeasonNumber} • E${ep.episode_number} — ${ep.name}`,
                                                                                    initialSeconds: isPausedHere ? userProgress?.pausedAtSeconds : 0,
                                                                                    totalRuntimeSeconds: epRuntimeSecs,
                                                                                    seasonNumber: selectedSeasonNumber,
                                                                                    episodeNumber: ep.episode_number,
                                                                                });
                                                                            }}
                                                                            className={`px-2.5 py-1.5 rounded-xl text-xs font-black flex items-center gap-1 transition-all cursor-pointer ${
                                                                                isPausedHere
                                                                                    ? 'bg-[#FFF3E0] border border-[#FFB700] text-[#262626]'
                                                                                    : 'bg-[#FFF9F0] hover:bg-[#FFF3E0] border border-black/5 text-[#525252] hover:text-[#2D2926]'
                                                                            }`}
                                                                        >
                                                                            <span className="material-symbols-outlined text-[15px] text-[#E59700]">timer</span>
                                                                            <span>{isPausedHere ? formatPlaybackTimestamp(userProgress?.pausedAtSeconds) : 'Time'}</span>
                                                                        </button>
                                                                    );
                                                                })()}
                                                                <button
                                                                    type="button"
                                                                    disabled={isToggling}
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        if (selectedSeasonNumber !== null) {
                                                                            handleToggleEpisode(selectedSeasonNumber, ep.episode_number, ep.id, ep.name);
                                                                        }
                                                                    }}
                                                                    className={`px-3 py-1.5 rounded-xl font-black text-xs flex items-center gap-1.5 transition-all cursor-pointer ${
                                                                        isWatched
                                                                            ? 'bg-[#ffb700] hover:bg-rose-500 hover:text-white text-[#2D2926] shadow-xs'
                                                                            : 'bg-slate-100 hover:bg-[#ffb700] text-[#2D2926] border border-black/5'
                                                                    }`}
                                                                >
                                                                    <span className="material-symbols-outlined text-[15px]">
                                                                        {isToggling ? 'refresh' : isWatched ? 'check' : 'add'}
                                                                    </span>
                                                                    <span>{isToggling ? '...' : isWatched ? 'Watched' : 'Mark Watched'}</span>
                                                                </button>

                                                                {!isWatched && selectedSeasonNumber !== null && (
                                                                    <button
                                                                        type="button"
                                                                        title={`Mark all episodes up to S${selectedSeasonNumber} E${ep.episode_number} as watched`}
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            handleCatchUpToEpisode(selectedSeasonNumber, ep.episode_number);
                                                                        }}
                                                                        className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-[#2D2926] text-xs font-bold transition-all cursor-pointer"
                                                                    >
                                                                        <span className="material-symbols-outlined text-sm" title="Catch up to here">fast_forward</span>
                                                                    </button>
                                                                )}
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        ) : (
                                            <div className="py-8 text-center text-slate-400 text-xs font-bold">
                                                Select a season above to inspect episodes.
                                            </div>
                                        )}

                                        {/* Friends Progress Section */}
                                        {friendsProgress.length > 0 && (
                                            <div className="mt-4 pt-4 border-t border-black/5">
                                                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                                                    🐝 Friends Watching This Show
                                                </span>
                                                <div className="flex flex-wrap gap-2.5 mt-2.5">
                                                    {friendsProgress.map(fp => (
                                                        <div key={fp.user.id} className="flex items-center gap-2 bg-slate-50 border border-black/5 px-2.5 py-1.5 rounded-xl">
                                                            <Avatar src={fp.user.avatarUrl} name={fp.user.displayName || fp.user.username} size="sm" />
                                                            <span className="text-xs font-black text-[#2D2926]">{fp.user.displayName || fp.user.username}</span>
                                                            {fp.currentSeason ? (
                                                                <span className="text-[10px] font-black bg-[#ffb700]/20 text-[#2D2926] px-1.5 py-0.5 rounded-md">
                                                                    S{fp.currentSeason} E{fp.currentEpisode}
                                                                </span>
                                                            ) : (
                                                                <span className="text-[10px] font-bold text-slate-400">Watching</span>
                                                            )}
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </>
                    ) : view === 'log' ? (
                        <div className="p-6 md:p-10 animate-[fade-in_0.3s_ease-out] relative z-10">
                            <div className="flex items-center gap-4 mb-8">
                                <button
                                    onClick={() => setView('details')}
                                    className="w-10 h-10 rounded-full flex items-center justify-center bg-white/20 border border-white/20 text-[#ffb700] hover:bg-white/30 transition-colors"
                                >
                                    <span className="material-symbols-outlined text-[26px] ml-1">arrow_back_ios</span>
                                </button>
                                <div>
                                    <h3 className="text-2xl font-black text-[#2D2926]">
                                        {isCompletingWatch
                                            ? 'Complete Your Watch'
                                            : userEntry
                                            ? 'Edit Your Watch'
                                            : 'Log Your Watch'}
                                    </h3>
                                    <p className="text-xs font-bold text-[#2D2926]/40 uppercase tracking-widest">
                                        {isCompletingWatch
                                            ? `Complete watch entry for ${title}`
                                            : `Adding entry for ${title}`}
                                    </p>
                                </div>
                            </div>

                            <EntryForm
                                key={userEntry ? `edit-${userEntry.id}-${isCompletingWatch ? 'complete' : 'edit'}` : `new-${tmdbId}`}
                                entry={userEntry || undefined}
                                prefillData={{
                                    tmdbId: tmdbId!,
                                    title,
                                    type: mediaType === 'tv' ? 'TV_SHOW' : 'MOVIE',
                                    posterPath: details.poster_path,
                                    overview: details.overview,
                                    suggestedByUserId: resolvedSuggestedByUserId,
                                    suggestedByUser: resolvedSuggestedByUser,
                                    currentSeason: completedSeasonNumber || undefined,
                                }}
                                defaultIsWatching={isCompletingWatch ? false : undefined}
                                isModal={false}
                                onSuccess={(updated) => {
                                    if (updated) {
                                        setUserEntry(updated);
                                    } else {
                                        fetchDetails();
                                    }
                                    setIsCompletingWatch(false);
                                    setCompletedSeasonNumber(null);
                                    setView('details');
                                }}
                                onCancel={() => {
                                    setIsCompletingWatch(false);
                                    setCompletedSeasonNumber(null);
                                    setView('details');
                                }}
                            />
                        </div>
                    ) : (
                        <div className="p-6 md:p-10 animate-[fade-in_0.3s_ease-out] relative z-10">
                            <SuggestUserSelector
                                tmdbId={tmdbId!}
                                mediaType={mediaType}
                                title={title}
                                onBack={() => setView('details')}
                                onSuccess={async () => {
                                    await alert(`Suggestion for ${title} sent!`, {
                                        title: 'Suggestion Sent',
                                        severity: 'success',
                                    });
                                    setView('details');
                                }}
                            />
                        </div>
                    )}

                    {/* Playback Timestamp Bookmark Modal */}
                    {progressModalTarget && (
                        <PlaybackProgressModal
                            isOpen={Boolean(progressModalTarget)}
                            onClose={() => setProgressModalTarget(null)}
                            title={progressModalTarget.title}
                            subtitle={progressModalTarget.subtitle}
                            initialSeconds={progressModalTarget.initialSeconds}
                            totalRuntimeSeconds={progressModalTarget.totalRuntimeSeconds}
                            onSave={async (nextSeconds) => {
                                if (progressModalTarget.mode === 'episode' && tmdbId) {
                                    const res = await episodesApi.saveEpisodeBookmark(tmdbId, {
                                        seasonNumber: progressModalTarget.seasonNumber,
                                        episodeNumber: progressModalTarget.episodeNumber,
                                        progressSeconds: nextSeconds,
                                        totalRuntimeSeconds: progressModalTarget.totalRuntimeSeconds ?? null,
                                        title,
                                        posterPath: details?.poster_path || null,
                                        backdropPath: details?.backdrop_path || null,
                                    });
                                    setUserProgress(res.progress);
                                    await fetchDetails();
                                } else if (userEntry) {
                                    const updated = await entriesApi.updateProgress(userEntry.id, {
                                        progressSeconds: nextSeconds,
                                        totalRuntimeSeconds: progressModalTarget.totalRuntimeSeconds ?? null,
                                    });
                                    setUserEntry({ ...userEntry, ...updated });
                                }
                            }}
                        />
                    )}

                    {/* Friends Who Watched Modal */}
                    {showFriendsModal && (
                        <div
                            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-[fade-in_0.2s_ease-out]"
                            onClick={() => setShowFriendsModal(false)}
                        >
                            <div
                                className="bg-[#FFF9F0] border border-[#ffb700]/30 rounded-3xl max-w-lg w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden"
                                onClick={(e) => e.stopPropagation()}
                            >
                                {/* Header */}
                                <div className="flex items-center justify-between p-5 border-b border-black/5 bg-white/70">
                                    <div className="flex items-center gap-2.5">
                                        <span className="w-8 h-8 rounded-xl bg-[#ffb700]/20 flex items-center justify-center text-[#2D2926]">
                                            🐝
                                        </span>
                                        <div>
                                            <h3 className="text-base font-black text-[#2D2926]">
                                                Friends Who Watched
                                            </h3>
                                            <p className="text-xs font-bold text-slate-400 truncate max-w-[240px]">
                                                {title}
                                            </p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => setShowFriendsModal(false)}
                                        className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
                                    >
                                        <span className="material-symbols-outlined text-[20px]">close</span>
                                    </button>
                                </div>

                                {/* Friends Reviews List */}
                                <div className="p-5 overflow-y-auto space-y-4">
                                    {friendsEntries.map((fe) => (
                                        <div
                                            key={fe.id}
                                            className="p-4 bg-white rounded-2xl border border-black/5 shadow-xs flex flex-col gap-2.5"
                                        >
                                            <div className="flex items-center justify-between">
                                                <div
                                                    className="flex items-center gap-2.5 cursor-pointer"
                                                    onClick={() => {
                                                        setShowFriendsModal(false);
                                                        navigate(`/profile/${fe.user?.username || fe.user?.id}`);
                                                    }}
                                                >
                                                    <Avatar
                                                        src={fe.user?.profilePictureUrl}
                                                        name={fe.user?.displayName || fe.user?.username || 'Friend'}
                                                        size="sm"
                                                    />
                                                    <div>
                                                        <p className="text-xs font-black text-[#2D2926] hover:underline">
                                                            {fe.user?.displayName || fe.user?.username}
                                                        </p>
                                                        <p className="text-[10px] font-semibold text-slate-400">
                                                            @{fe.user?.username} {fe.watchedAt ? `• Watched ${formatDate(fe.watchedAt)}` : ''} {fe.loggedAt || fe.createdAt ? `• Logged ${formatLoggedDateTime(fe.loggedAt, fe.createdAt)}` : ''}
                                                        </p>
                                                    </div>
                                                </div>

                                                {fe.rating && fe.rating > 0 ? (
                                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#ffb700]/20 border border-[#ffb700]/40 rounded-xl text-xs font-black text-[#2D2926]">
                                                        ⭐ {fe.rating}
                                                    </span>
                                                ) : null}
                                            </div>

                                            {fe.review && (
                                                <p className="text-xs font-medium text-[#2D2926]/90 italic border-l-2 border-[#ffb700] pl-3 py-0.5">
                                                    "{fe.review}"
                                                </p>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}
                </>
            ) : null}
        </motion.div>
    );
};

export default MovieDetailsPage;
