import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { entriesApi, Entry, GetEntriesParams } from '../../services/entries.service';
import apiClient from '../../services/api.js';
import {
    SkeletonCard,
    SkeletonGrid,
    ErrorState,
    FilterBar,
    Modal,
    CardDropdownMenu
} from '../common';
import { EntryForm } from './EntryForm';
import { PlaybackProgressModal } from './PlaybackProgressModal';
import { computePlaybackPercent, formatPlaybackTimestamp } from '../../utils/playbackTime';
import '../profile/Profile.css';
import { useInfiniteScroll } from '../../hooks/useInfiniteScroll';
import { motion, AnimatePresence } from 'framer-motion';
import { TmdbDetails, formatDate, formatLoggedDateTime } from './types';
import { ExpandedCard } from './ExpandedCard';
import { useCustomAlert } from '../../contexts';
import { shareCompletedWatch } from '../../utils/shareHelper';
import { useSuggestors, invalidateSuggestorsCache, mergeSuggestorUsers } from '../../hooks/useSuggestors';

interface EntryListProps {
    onEdit?: (entry: Entry) => void;
    onAddNew?: () => void;
    filters?: GetEntriesParams;
    readOnly?: boolean;
    enableSuggestorFilter?: boolean;
    searchQuery?: string;
    onSearchChange?: (val: string) => void;
}

const tmdbCache = new Map<string, TmdbDetails>();

export const EntryCard: React.FC<{
    entry: Entry;
    onEdit?: (entry: Entry) => void;
    onDelete?: (id: string) => void;
    onComplete?: (entry: Entry) => void;
    onProgressUpdated?: (updated: Entry) => void;
    readOnly?: boolean;
    onClick?: (entry: Entry, details: TmdbDetails | null) => void;
    showWatchingBadge?: boolean;
}> = ({ entry, onEdit, onDelete: _onDelete, onComplete: _onComplete, onProgressUpdated, readOnly = false, onClick, showWatchingBadge = false }) => {
    const navigate = useNavigate();
    const [details, setDetails] = useState<TmdbDetails | null>(null);
    const [imgError, setImgError] = useState(false);
    const [isCompleting, setIsCompleting] = useState(false);
    const [isProgressOpen, setIsProgressOpen] = useState(false);

    const cacheKey = `${entry.type}-${entry.tmdbId}`;

    useEffect(() => {
        if (tmdbCache.has(cacheKey)) {
            setDetails(tmdbCache.get(cacheKey)!);
            return;
        }

        const fetchDetails = async () => {
            try {
                const endpoint = entry.type === 'TV_SHOW' ? 'tv' : 'movie';
                const data: any = await apiClient.get(`/tmdb/${endpoint}/${entry.tmdbId}`);

                const parsed: TmdbDetails = {
                    poster_path: data.poster_path,
                    backdrop_path: data.backdrop_path,
                    overview: data.overview || '',
                    vote_average: data.vote_average || 0,
                    genres: (data.genres || []).map((g: any) => g.name),
                    runtime: data.runtime || null,
                    release_date: data.release_date,
                    first_air_date: data.first_air_date,
                    number_of_seasons: data.number_of_seasons,
                    tagline: data.tagline || '',
                    watch_providers: data['watch/providers']?.results || {},
                };
                tmdbCache.set(cacheKey, parsed);
                setDetails(parsed);
            } catch (err) {
                console.error("Failed fetching entry details:", err);
            }
        };
        fetchDetails();
    }, [cacheKey, entry.tmdbId, entry.type]);

    const posterUrl = details?.poster_path
        ? `https://image.tmdb.org/t/p/w342${details.poster_path}`
        : null;

    const getTypeInfo = (type: string) => {
        switch (type) {
            case 'MOVIE': return { emoji: '🎬', label: 'Movie', color: 'bg-indigo-500' };
            case 'TV_SHOW': return { emoji: '📺', label: 'TV Series', color: 'bg-blue-500' };
            case 'EPISODE': return { emoji: '📼', label: 'Episode', color: 'bg-emerald-500' };
            default: return { emoji: '🎞️', label: type, color: 'bg-gray-500' };
        }
    };

    const ti = getTypeInfo(entry.type);
    const year = details?.release_date?.slice(0, 4) || details?.first_air_date?.slice(0, 4);
    const runtime = details?.runtime ? `${details.runtime}m` : null;
    const primaryGenre = details?.genres?.[0];

    const metaItems = [];
    if (year) metaItems.push(year);
    if (primaryGenre) metaItems.push(primaryGenre);
    if (runtime) metaItems.push(runtime);
    const metadataString = metaItems.join(' • ');

    return (
        <>
            <motion.div
                layoutId={`card-wrapper-${entry.id}`}
                className="watchlist-card group relative cursor-pointer overflow-hidden transform-gpu rounded-3xl"
                onClick={() => {
                    if (onClick) {
                        onClick(entry, details);
                    } else {
                        const mediaType = entry.type === 'TV_SHOW' ? 'tv' : 'movie';
                        navigate(`/watch-hive/details/${mediaType}/${entry.tmdbId}`, {
                            state: { from: window.location.pathname + window.location.search }
                        });
                    }
                }}
                whileHover={{ scale: 0.98, transition: { duration: 0.2 } }}
                whileTap={{ scale: 0.95 }}
            >
                <div className="watchlist-card__poster-wrapper bg-stone-900 rounded-t-xl overflow-hidden relative">
                    {posterUrl && !imgError ? (
                        <motion.img
                            layoutId={`poster-${entry.id}`}
                            src={posterUrl}
                            alt={entry.title}
                            className="watchlist-card__poster object-cover w-full h-full transition-transform duration-700 group-hover:scale-105"
                            loading="lazy"
                            onError={() => setImgError(true)}
                        />
                    ) : (
                        <div className="watchlist-card__no-poster h-full flex items-center justify-center">
                            <span className="material-symbols-outlined text-4xl mb-2 text-[#2D2926]/20">movie</span>
                        </div>
                    )}

                    {/* Overlay shadow for cinematic feel */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

                    {/* Three-dots Context Menu */}
                    {(onEdit || _onDelete || (_onComplete && entry.isWatching)) && (
                        <div className="absolute top-2 right-2 z-30" onClick={(e) => e.stopPropagation()}>
                            <CardDropdownMenu
                                items={[
                                    ...((_onComplete && entry.isWatching)
                                        ? [
                                              {
                                                  label: 'Have Watched',
                                                  icon: 'check_circle',
                                                  iconColor: 'text-emerald-500',
                                                  onClick: () => setIsCompleting(true),
                                              },
                                          ]
                                        : []),
                                    ...((!readOnly && entry.isWatching)
                                        ? [
                                              {
                                                  label: entry.progressSeconds ? 'Update Timestamp' : 'Where I Left Off',
                                                  icon: 'timer',
                                                  iconColor: 'text-amber-500',
                                                  onClick: () => setIsProgressOpen(true),
                                              },
                                          ]
                                        : []),
                                    ...(onEdit
                                        ? [
                                              {
                                                  label: 'Edit Entry',
                                                  icon: 'edit',
                                                  iconColor: 'text-amber-500',
                                                  onClick: () => onEdit(entry),
                                              },
                                          ]
                                        : []),
                                    ...(_onDelete
                                        ? [
                                              {
                                                  label: 'Delete Entry',
                                                  icon: 'delete',
                                                  danger: true,
                                                  onClick: () => _onDelete(entry.id),
                                              },
                                          ]
                                        : []),
                                ]}
                            />
                        </div>
                    )}

                    <div className="absolute top-2 left-2 flex items-center gap-1.5 z-20">
                        <span className={`${ti.color} text-white text-[10px] font-bold px-1.5 py-0.5 rounded shadow-sm opacity-90 select-none`}>
                            {ti.emoji}
                        </span>
                        {entry.isWatching && showWatchingBadge && (
                            <div 
                                className="relative group/watching flex items-center justify-center cursor-pointer"
                                title="Watching"
                            >
                                {/* Animated ping ring behind the icon */}
                                <span className="absolute inline-flex h-full w-full rounded-full bg-[#ffb700] opacity-75 animate-ping" />
                                
                                {/* Animated Watching Badge */}
                                <span className="relative inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#ffb700] text-[#2D2926] shadow-md border border-white/30 backdrop-blur-sm transition-transform duration-300 group-hover/watching:scale-110">
                                    <span className="material-symbols-outlined text-[13px] font-black animate-pulse">play_arrow</span>
                                </span>

                                {/* Tooltip on Hover */}
                                <div className="absolute left-full ml-1.5 top-1/2 -translate-y-1/2 hidden group-hover/watching:flex items-center px-2 py-1 bg-[#2D2926] text-white text-[9px] font-black uppercase tracking-wider rounded-md shadow-xl z-30 pointer-events-none whitespace-nowrap">
                                    <span className="w-1.5 h-1.5 bg-[#ffb700] rounded-full mr-1.5 animate-pulse" />
                                    Watching
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                <motion.div layoutId={`card-content-${entry.id}`} className="watchlist-card__info gap-1 p-4 flex flex-col h-full bg-white">
                    <motion.h4 layoutId={`title-${entry.id}`} className="watchlist-card__title text-[13px] leading-tight font-black text-[#2D2926] truncate" title={entry.title}>
                        {entry.title}
                    </motion.h4>
                    {entry.type === 'TV_SHOW' && entry.currentSeason && (
                        <div className="flex items-center gap-1.5 my-1">
                            <span className="px-1.5 py-0.5 rounded-md bg-[#ffb700]/20 text-[#2D2926] font-black text-[9px] uppercase tracking-wider">
                                {entry.isWatching && entry.currentEpisode ? `S${entry.currentSeason} • E${entry.currentEpisode}` : `Season ${entry.currentSeason}`}
                            </span>
                            {entry.isWatching && entry.totalEpisodesCount ? (
                                <span className="text-[9px] font-bold text-slate-400">
                                    {Math.round(((entry.totalEpisodesWatched || 0) / entry.totalEpisodesCount) * 100)}%
                                </span>
                            ) : null}
                        </div>
                    )}
                    <div className="flex flex-col gap-0.5 mb-1.5">
                        <div className="text-[10px] text-[#2D2926]/65 font-bold flex items-center justify-between gap-2">
                            <span className="flex items-center gap-1 min-w-0">
                                <span
                                    className="material-symbols-outlined text-[12px] text-[#2D2926]/55 shrink-0"
                                    aria-hidden="true"
                                >
                                    {entry.isWatching ? 'play_circle' : 'event_available'}
                                </span>
                                <span className="truncate">
                                    {entry.isWatching
                                        ? (entry.startedAt ? `Started ${formatDate(entry.startedAt)}` : 'Currently Watching')
                                        : ((entry.completedAt || entry.watchedAt)
                                            ? `Completed ${formatDate(entry.completedAt || entry.watchedAt)}`
                                            : 'Watch date not set')}
                                </span>
                            </span>
                            {entry.watchLocation && (
                                <span className="flex items-center gap-0.5 px-1.5 py-0.5 bg-[#ffb700]/10 text-[#2D2926] border border-[#ffb700]/30 rounded-md font-black uppercase text-[8px] tracking-wider select-none shrink-0" title={entry.watchLocation}>
                                    <span className="material-symbols-outlined text-[10px] font-bold">location_on</span>
                                    <span className="truncate max-w-[80px]">{entry.watchLocation}</span>
                                </span>
                            )}
                        </div>
                        <div className="text-[10px] text-[#2D2926]/45 font-semibold flex items-center gap-1" title="Logged date and time">
                            <span className="material-symbols-outlined text-[11px] opacity-70 shrink-0" aria-hidden="true">schedule</span>
                            <span className="truncate">Logged {formatLoggedDateTime(entry.loggedAt, entry.createdAt)}</span>
                        </div>
                    </div>
                    {details?.overview && (
                        <p className="text-[11px] text-[#2D2926]/60 line-clamp-2 leading-relaxed mb-2 mt-0.5">
                            {details.overview}
                        </p>
                    )}
                    <div className="watchlist-card__meta text-[11px] font-bold mt-auto text-[#2D2926]/60 flex items-center justify-between w-full">
                        <span className="truncate flex-1">{metadataString || '-'}</span>
                        {entry.rating != null && Number(entry.rating) > 0 && (
                            <span className="watchlist-card__rating text-[#ffb700] flex items-center gap-1 shrink-0 ml-2">
                                ⭐ {Number(entry.rating).toFixed(1)}
                            </span>
                        )}
                    </div>
                    {entry.isWatching && (entry.progressSeconds || !readOnly) && (() => {
                        const runtimeSecs = entry.totalRuntimeSeconds || (details?.runtime ? details.runtime * 60 : null);
                        const pct = computePlaybackPercent(entry.progressSeconds, runtimeSecs);
                        return (
                            <div className="mt-2 pt-2 border-t border-black/5 flex flex-col gap-1.5" onClick={(e) => e.stopPropagation()}>
                                <div className="flex items-center justify-between gap-2">
                                    {!readOnly ? (
                                        <button
                                            type="button"
                                            onClick={() => setIsProgressOpen(true)}
                                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black transition-all cursor-pointer ${
                                                entry.progressSeconds && entry.progressSeconds > 0
                                                    ? 'bg-[#FFB700] hover:bg-[#E59700] text-[#262626] shadow-2xs'
                                                    : 'bg-[#FFF9F0] hover:bg-[#FFF3E0] text-[#2D2926] border border-[#FFB700]/35'
                                            }`}
                                        >
                                            <span className="material-symbols-outlined text-[12px]">timer</span>
                                            <span>
                                                {entry.progressSeconds && entry.progressSeconds > 0
                                                    ? `Left at ${formatPlaybackTimestamp(entry.progressSeconds)}`
                                                    : '+ Save Time'}
                                            </span>
                                        </button>
                                    ) : entry.progressSeconds && entry.progressSeconds > 0 ? (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFF3E0] text-[#2D2926] text-[10px] font-black">
                                            <span className="material-symbols-outlined text-[12px] text-[#E59700]">timer</span>
                                            <span>Left at {formatPlaybackTimestamp(entry.progressSeconds)}</span>
                                        </span>
                                    ) : null}
                                    {pct !== null && (
                                        <span className="text-[10px] font-extrabold text-[#525252]">
                                            {pct}%
                                        </span>
                                    )}
                                </div>
                                {pct !== null && (
                                    <div className="w-full bg-[#FFF3E0] rounded-full h-1.5 overflow-hidden border border-[#FFB700]/20">
                                        <div
                                            className="bg-[#FFB700] h-full rounded-full transition-all duration-300"
                                            style={{ width: `${pct}%` }}
                                        />
                                    </div>
                                )}
                            </div>
                        );
                    })()}
                </motion.div>
            </motion.div>

            <PlaybackProgressModal
                isOpen={isProgressOpen}
                onClose={() => setIsProgressOpen(false)}
                title={entry.title}
                subtitle={
                    entry.type === 'TV_SHOW' && entry.currentSeason
                        ? `S${entry.currentSeason}${entry.currentEpisode ? ` E${entry.currentEpisode}` : ''}`
                        : undefined
                }
                initialSeconds={entry.progressSeconds}
                totalRuntimeSeconds={entry.totalRuntimeSeconds || (details?.runtime ? details.runtime * 60 : null)}
                onSave={async (nextSeconds) => {
                    const runtimeSecs = entry.totalRuntimeSeconds || (details?.runtime ? details.runtime * 60 : null);
                    const updated = await entriesApi.updateProgress(entry.id, {
                        progressSeconds: nextSeconds,
                        totalRuntimeSeconds: runtimeSecs,
                    });
                    if (onProgressUpdated) {
                        onProgressUpdated({ ...entry, ...updated });
                    }
                }}
            />

            {isCompleting && (
                <Modal
                    isOpen={isCompleting}
                    onClose={() => setIsCompleting(false)}
                    title="Log your watch"
                    maxWidth="max-w-4xl"
                >
                    <EntryForm
                        isModal={true}
                        entry={{
                            ...entry,
                            isWatching: false
                        }}
                        prefillData={{
                            tmdbId: entry.tmdbId,
                            title: entry.title,
                            type: (entry.type === 'EPISODE' ? 'TV_SHOW' : entry.type) as 'MOVIE' | 'TV_SHOW',
                            posterPath: (entry as any).posterPath || null,
                            suggestedByUserId: entry.suggestedByUserId || entry.suggestedByUser?.id || null,
                            suggestedByUser: entry.suggestedByUser || null,
                        }}
                        onSuccess={() => {
                            setIsCompleting(false);
                            if (_onComplete) _onComplete(entry);
                        }}
                        onCancel={() => setIsCompleting(false)}
                    />
                </Modal>
            )}
        </>
    );
};

// ExpandedCard is now a standalone component in ./ExpandedCard.tsx
// It accepts an `actions` render prop for consumer-specific buttons.



export const EntryList: React.FC<EntryListProps> = ({ 
    onEdit,
    onAddNew,
    filters, 
    readOnly,
    enableSuggestorFilter,
    searchQuery, 
    onSearchChange 
}) => {
    const showSuggestorFilter = enableSuggestorFilter ?? !readOnly;
    const navigate = useNavigate();
    const { alert, confirm } = useCustomAlert();
    const [entries, setEntries] = useState<Entry[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [selectedEntry, setSelectedEntry] = useState<{ entry: Entry, details: TmdbDetails | null } | null>(null);
    const [sortBy, setSortBy] = useState<'loggedAt' | 'completedAt' | 'watchedAt' | 'createdAt' | 'rating' | 'title'>('loggedAt');
    const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
    const [typeFilter, setTypeFilter] = useState<string | null>(null);
    const [suggestedByFilter, setSuggestedByFilter] = useState<string | null>(null);
    const {
        suggestorOptions: apiSuggestorOptions,
        isLoading: isSuggestorsLoading,
        refresh: refreshSuggestors,
    } = useSuggestors(filters?.isWatching ? 'watching' : 'history', showSuggestorFilter);
    const suggestorOptions = useMemo(
        () => mergeSuggestorUsers(apiSuggestorOptions, entries.map((e) => e.suggestedByUser)),
        [apiSuggestorOptions, entries]
    );
    const [pagination, setPagination] = useState({
        total: 0,
        limit: 10,
        offset: 0,
        hasMore: false,
    });

    const loadEntries = useCallback(async (params?: GetEntriesParams) => {
        try {
            setIsLoading(true);
            setError(null);
            const response = await entriesApi.getEntries({
                limit: 20,
                ...filters,
                type: (typeFilter as any) || undefined,
                suggestedByUserId: showSuggestorFilter ? (suggestedByFilter || undefined) : undefined,
                sortBy,
                order: sortOrder,
                ...params
            });
            if (params?.offset && params.offset > 0) {
                setEntries(prev => [...prev, ...response.entries]);
            } else {
                setEntries(response.entries);
            }
            setPagination(response.pagination);
        } catch (err: any) {
            setError(err.response?.data?.error || 'Failed to load entries');
        } finally {
            setIsLoading(false);
        }
    }, [filters, typeFilter, suggestedByFilter, showSuggestorFilter, sortBy, sortOrder]);

    const handleLoadMore = useCallback(() => {
        if (pagination.hasMore && !isLoading) {
            loadEntries({ offset: pagination.offset + pagination.limit });
        }
    }, [pagination, isLoading, loadEntries]);

    const { observerTarget } = useInfiniteScroll({
        onLoadMore: handleLoadMore,
        hasMore: pagination.hasMore,
        isLoading,
        enabled: !error,
    });

    useEffect(() => {
        loadEntries();
    }, [loadEntries, sortBy, sortOrder]);

    // Push a synthetic history entry when the card opens so the phone's
    // hardware back button closes the card instead of navigating to a previous page.
    useEffect(() => {
        if (!selectedEntry) return;

        history.pushState({ expandedCard: true }, '');

        const handlePopState = () => {
            setSelectedEntry(null);
        };

        window.addEventListener('popstate', handlePopState);
        return () => {
            window.removeEventListener('popstate', handlePopState);
        };
    }, [selectedEntry]);

    const handleDelete = async (id: string) => {
        const confirmed = await confirm('Are you sure you want to delete this entry?', {
            title: 'Delete Entry',
            confirmText: 'Delete',
            severity: 'danger'
        });
        if (!confirmed) return;
        try {
            await entriesApi.deleteEntry(id);
            setEntries((prev) => prev.filter((e) => e.id !== id));
            if (showSuggestorFilter) {
                invalidateSuggestorsCache();
                refreshSuggestors();
            }
            if (selectedEntry?.entry.id === id) {
                setSelectedEntry(null);
                history.back(); // Close expanded card if it was open
            }
        } catch (err: any) {
            await alert(err.response?.data?.error || 'Failed to delete entry', {
                title: 'Error',
                severity: 'error'
            });
        }
    };

    if (isLoading && entries.length === 0) {
        return (
            <div className="w-full flex animate-[fade-in_0.3s_ease-out] flex-col gap-6">
                <FilterBar
                    search={searchQuery}
                    onSearchChange={onSearchChange}
                    placeholder="Search logged movies, TV shows, or ratings..."
                    sortBy={`${sortBy}-${sortOrder}`}
                    onSortChange={(val) => {
                        const [newSort, newOrder] = val.split('-') as [any, any];
                        setSortBy(newSort);
                        setSortOrder(newOrder);
                    }}
                    sortOptions={[
                        { value: 'loggedAt-desc', label: 'Recently Logged' },
                        { value: 'loggedAt-asc', label: 'Oldest Logged' },
                        { value: 'completedAt-desc', label: 'Newly Watched' },
                        { value: 'completedAt-asc', label: 'Oldest Watched' },
                        { value: 'rating-desc', label: 'Highest Rated' },
                        { value: 'rating-asc', label: 'Lowest Rated' },
                        { value: 'title-asc', label: 'Movie: A-Z' },
                        { value: 'title-desc', label: 'Movie: Z-A' }
                    ]}
                    typeFilter={typeFilter}
                    onTypeFilterChange={setTypeFilter}
                    suggestedByFilter={showSuggestorFilter ? suggestedByFilter : undefined}
                    onSuggestedByFilterChange={showSuggestorFilter ? setSuggestedByFilter : undefined}
                    suggestorOptions={showSuggestorFilter ? suggestorOptions : undefined}
                    suggestorsLoading={showSuggestorFilter ? isSuggestorsLoading : undefined}
                    count={0}
                    countLabel="Logged Titles"
                />
                <SkeletonGrid count={8} />
            </div>
        );
    }

    if (error) {
        return (
            <div className="py-12 flex justify-center w-full">
                <ErrorState message={error} onRetry={() => loadEntries()} />
            </div>
        );
    }



    // Extracted to satisfy Rules of Hooks — hooks cannot be called inside render props
    const EntryActionsMenu: React.FC<{
        entry: Entry;
        onClose: () => void;
    }> = ({ entry, onClose: closeCard }) => {
        const [menuOpen, setMenuOpen] = useState(false);
        const [sharedFeedback, setSharedFeedback] = useState(false);
        const hasActions = onEdit || !readOnly;
        if (!hasActions) return null;

        const handleShare = async () => {
            const success = await shareCompletedWatch({
                title: entry.title,
                rating: entry.rating,
                review: entry.review,
                tmdbId: entry.tmdbId,
                mediaType: entry.type === 'TV_SHOW' ? 'tv' : 'movie',
            });
            if (success) {
                setSharedFeedback(true);
                setTimeout(() => setSharedFeedback(false), 2000);
            }
        };

        return (
            <div className="relative flex items-center gap-2">
                {/* Desktop: full buttons */}
                <div className="hidden md:flex items-center gap-2">
                    <motion.button
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: 0.2 }}
                        onClick={handleShare}
                        className={`px-4 py-2 rounded-full bg-white/20 flex items-center gap-2 font-bold text-sm hover:bg-white/30 transition-all cursor-pointer ${sharedFeedback ? 'text-green-500!' : 'text-[#ffb700]'}`}
                        title={sharedFeedback ? 'Shared!' : 'Share Watch'}
                    >
                        <span className="material-symbols-outlined text-[18px]">
                            {sharedFeedback ? 'check_circle' : 'share'}
                        </span>
                        {sharedFeedback ? 'Shared!' : 'Share'}
                    </motion.button>
                    {onEdit && (
                        <motion.button
                            initial={{ opacity: 0, scale: 0.8 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: 0.3 }}
                            onClick={() => { closeCard(); onEdit(entry); }}
                            className="px-4 py-2 rounded-full bg-white/20 flex items-center gap-2 text-[#ffb700] font-bold text-sm hover:bg-white/30 transition-all"
                        >
                            <span className="material-symbols-outlined text-[18px]">edit_note</span>
                            Edit Entry
                        </motion.button>
                    )}
                    {!readOnly && (
                        <motion.button
                            initial={{ opacity: 0, scale: 0.8 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: 0.3 }}
                            onClick={() => handleDelete(entry.id)}
                            className="px-4 py-2 rounded-full bg-white/20 flex items-center gap-2 text-red-400 font-bold text-sm hover:bg-white/30 transition-all"
                        >
                            <span className="material-symbols-outlined text-[18px]">delete</span>
                            Delete
                        </motion.button>
                    )}
                </div>

                {/* Mobile: three-dot toggle menu */}
                <div className="flex md:hidden relative">
                    <motion.button
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: 0.3 }}
                        onClick={() => setMenuOpen(prev => !prev)}
                        className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center text-[#ffb700] hover:bg-white/30 transition-all"
                        title="More options"
                    >
                        <span className="material-symbols-outlined text-[24px]">more_vert</span>
                    </motion.button>

                    {menuOpen && (
                        <motion.div
                            initial={{ opacity: 0, scale: 0.9, y: -8 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.9, y: -8 }}
                            transition={{ duration: 0.15 }}
                            className="absolute top-12 right-0 z-[200] flex flex-col gap-1 bg-white/20 backdrop-blur-2xl border border-white/20 rounded-2xl shadow-xl overflow-hidden min-w-[160px] p-1"
                        >
                            <button
                                onClick={() => { setMenuOpen(false); handleShare(); }}
                                className="flex items-center gap-3 px-4 py-3 text-[#2D2926]/90 font-bold text-sm hover:bg-white/30 active:bg-white/40 transition-all rounded-xl"
                            >
                                <span className="material-symbols-outlined text-[18px] text-[#ffb700]">share</span>
                                Share Watch
                            </button>
                            {onEdit && (
                                <button
                                    onClick={() => { setMenuOpen(false); closeCard(); onEdit(entry); }}
                                    className="flex items-center gap-3 px-4 py-3 text-[#2D2926]/90 font-bold text-sm hover:bg-white/30 active:bg-white/40 transition-all rounded-xl"
                                >
                                    <span className="material-symbols-outlined text-[18px] text-[#ffb700]">edit_note</span>
                                    Edit Entry
                                </button>
                            )}
                            {!readOnly && (
                                <button
                                    onClick={() => { setMenuOpen(false); handleDelete(entry.id); }}
                                    className="flex items-center gap-3 px-4 py-3 text-red-400 font-bold text-sm hover:bg-red-50/20 active:bg-red-50/30 transition-all rounded-xl"
                                >
                                    <span className="material-symbols-outlined text-[18px]">delete</span>
                                    Delete
                                </button>
                            )}
                        </motion.div>
                    )}

                    {menuOpen && (
                        <div className="fixed inset-0 z-[199]" onClick={() => setMenuOpen(false)} />
                    )}
                </div>
            </div>
        );
    };

    const hasSearch = typeof filters?.search === 'string' && !!filters.search;
    const hasFilter = hasSearch || typeFilter !== null || (showSuggestorFilter && suggestedByFilter !== null);

    return (
        <div className="w-full flex animate-[fade-in_0.3s_ease-out] flex-col gap-6">
            <FilterBar
                search={searchQuery}
                onSearchChange={onSearchChange}
                placeholder="Search logged movies, TV shows, or ratings..."
                sortBy={`${sortBy}-${sortOrder}`}
                onSortChange={(val) => {
                    const [newSort, newOrder] = val.split('-') as [any, any];
                    setSortBy(newSort);
                    setSortOrder(newOrder);
                }}
                sortOptions={[
                    { value: 'loggedAt-desc', label: 'Recently Logged' },
                    { value: 'loggedAt-asc', label: 'Oldest Logged' },
                    { value: 'completedAt-desc', label: 'Newly Watched' },
                    { value: 'completedAt-asc', label: 'Oldest Watched' },
                    { value: 'rating-desc', label: 'Highest Rated' },
                    { value: 'rating-asc', label: 'Lowest Rated' },
                    { value: 'title-asc', label: 'Movie: A-Z' },
                    { value: 'title-desc', label: 'Movie: Z-A' }
                ]}
                typeFilter={typeFilter}
                onTypeFilterChange={setTypeFilter}
                suggestedByFilter={showSuggestorFilter ? suggestedByFilter : undefined}
                onSuggestedByFilterChange={showSuggestorFilter ? setSuggestedByFilter : undefined}
                suggestorOptions={showSuggestorFilter ? suggestorOptions : undefined}
                suggestorsLoading={showSuggestorFilter ? isSuggestorsLoading : undefined}
                count={pagination.total}
                countLabel={hasFilter ? "Matching Titles" : "Logged Titles"}
                isLoading={isLoading}
            />

            {error ? (
                <ErrorState 
                    title="The Hive is Currently Down"
                    message="Unable to load your watch history right now. Please check your internet connection or try again later."
                    onRetry={() => loadEntries()}
                />
            ) : entries.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-center px-8 bg-white rounded-[32px] border border-black/5 shadow-sm animate-[fade-in_0.3s_ease-out]">
                    <div className="w-20 h-20 rounded-full bg-slate-50 flex items-center justify-center mb-6 border border-black/5 relative">
                        <span className="absolute -inset-1.5 bg-[#ffb700]/10 rounded-full blur-lg opacity-40"></span>
                        <span className="material-symbols-outlined text-4xl text-slate-300 relative z-10">
                            {hasFilter ? "travel_explore" : "movie"}
                        </span>
                    </div>
                    <h3 className="text-2xl font-black text-[#2D2926] mb-2">
                        {hasFilter ? "No matching entries" : "No entries yet"}
                    </h3>
                    <p className="text-slate-400 font-bold max-w-sm mx-auto leading-relaxed mb-6">
                        {hasSearch && typeFilter
                            ? `No ${typeFilter === 'MOVIE' ? 'movies' : 'TV shows'} found matching "${filters!.search}"`
                            : hasSearch
                                ? `No results found for "${filters!.search}"`
                                : suggestedByFilter
                                    ? 'No entries match this suggestion filter yet.'
                                    : typeFilter
                                        ? `You haven't logged any ${typeFilter === 'MOVIE' ? 'movies' : 'TV shows'} yet.`
                                        : "Start building your cinematic journey — log a movie or show you've watched!"}
                    </p>
                    {hasFilter ? (
                        <button
                            onClick={() => {
                                if (onSearchChange) onSearchChange('');
                                setTypeFilter(null);
                                setSuggestedByFilter(null);
                            }}
                            className="bg-slate-100 hover:bg-slate-200 text-[#2D2926] font-black py-2.5 px-6 rounded-xl text-xs uppercase tracking-wider transition-all cursor-pointer"
                        >
                            Clear All Filters
                        </button>
                    ) : onAddNew ? (
                        <button
                            onClick={onAddNew}
                            className="bg-[#ffb700] hover:brightness-105 text-[#2D2926] font-black py-3.5 px-8 rounded-2xl text-[10px] uppercase tracking-[0.2em] transition-all shadow-lg shadow-[#ffb700]/20 active:scale-95 flex items-center gap-2"
                        >
                            <span className="material-symbols-outlined text-base font-bold">add</span>
                            Log a Watch
                        </button>
                    ) : null}
                </div>
            ) : (
                <div className="watchlist-grid outline-none">
                    {entries.map((entry) => (
                        <EntryCard
                            key={entry.id}
                            entry={entry}
                            showWatchingBadge={true}
                            readOnly={readOnly}
                            onEdit={onEdit}
                            onDelete={readOnly ? undefined : handleDelete}
                            onProgressUpdated={(updated) => {
                                setEntries((prev) => prev.map((it) => (it.id === updated.id ? updated : it)));
                            }}
                            onClick={(entry) => {
                                const mediaType = entry.type === 'TV_SHOW' ? 'tv' : 'movie';
                                navigate(`/watch-hive/details/${mediaType}/${entry.tmdbId}`, {
                                    state: { from: window.location.pathname + window.location.search }
                                });
                            }}
                        />
                    ))}
                </div>
            )}

            {/* Sentinel — always rendered so the callback ref observer always attaches */}
            <div ref={observerTarget} className="h-1 w-full" />

            {/* Loading more skeleton */}
            {isLoading && entries.length > 0 && (
                <div className="watchlist-grid">
                    {[...Array(4)].map((_, i) => (
                        <SkeletonCard key={`more-${i}`} />
                    ))}
                </div>
            )}

            {/* End of list */}
            {!pagination.hasMore && entries.length > 0 && !isLoading && (
                <div className="flex items-center gap-4 py-6">
                    <div className="h-px flex-1 bg-slate-100" />
                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-300 flex items-center gap-1.5">
                        <span>🐝</span> All caught up
                    </span>
                    <div className="h-px flex-1 bg-slate-100" />
                </div>
            )}

            <AnimatePresence>
                {selectedEntry && (
                    <ExpandedCard
                        key="expanded-card"
                        entry={selectedEntry.entry}
                        details={selectedEntry.details}
                        onClose={() => history.back()}
                        actions={({ entry, onClose }) => (
                            <EntryActionsMenu entry={entry} onClose={onClose} />
                        )}
                    />
                )}
            </AnimatePresence>
        </div>
    );
};

export default EntryList;
