import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { GroupedSuggestion, suggestionsApi } from '../../services/suggestions.service';
import { entriesApi } from '../../services/entries.service';
import apiClient from '../../services/api.js';
import { SkeletonCard, Modal, CardDropdownMenu, Avatar } from '../common';
import { EntryForm } from '../entries/EntryForm';
import '../profile/Profile.css';
import { useCustomAlert } from '../../contexts';
import { shareCompletedWatch } from '../../utils/shareHelper';
import { useWatchlist } from '../../contexts/WatchlistContext';

interface SuggestionCardProps {
    group: GroupedSuggestion;
    onStatusChange?: () => void;
    onLogEntry?: (prefill: { tmdbId: number; title: string; type: 'MOVIE' | 'TV_SHOW'; posterPath?: string | null; suggestedByUserId?: string | null; suggestionIds?: string[] }) => void;
    preloadedDetails?: {
        title: string;
        overview: string;
        poster_path: string | null;
    };
    isSent?: boolean;
}

interface TmdbDetails {
    title: string;
    name?: string;
    poster_path: string | null;
    overview: string;
    vote_average: number;
    release_date?: string;
    first_air_date?: string;
    genres: string[];
}

export const SuggestionCard: React.FC<SuggestionCardProps> = ({ group, onStatusChange, preloadedDetails, isSent = false }) => {
    const navigate = useNavigate();
    const [details, setDetails] = useState<TmdbDetails | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isDismissing, setIsDismissing] = useState(false);
    const [showEntryForm, setShowEntryForm] = useState(false);
    const { confirm, alert } = useCustomAlert();
    const { isInWatchlist, addToList, removeFromList } = useWatchlist();

    useEffect(() => {
        if (preloadedDetails) {
            setDetails({
                title: preloadedDetails.title,
                poster_path: preloadedDetails.poster_path,
                overview: preloadedDetails.overview,
                vote_average: 0,
                genres: []
            });
            setIsLoading(false);
            return;
        }

        const fetchDetails = async () => {
            try {
                const endpoint = group.mediaType === 'tv' ? 'tv' : 'movie';
                const data: any = await apiClient.get(`/tmdb/${endpoint}/${group.tmdbId}`);
                setDetails({
                    title: data.title || data.name,
                    name: data.name,
                    poster_path: data.poster_path,
                    overview: data.overview,
                    vote_average: data.vote_average,
                    release_date: data.release_date,
                    first_air_date: data.first_air_date,
                    genres: (data.genres || []).map((g: any) => g.name)
                });
            } catch (err) {
                console.error('Failed to fetch TMDb details', err);
            } finally {
                setIsLoading(false);
            }
        };
        fetchDetails();
    }, [group.tmdbId, group.mediaType, preloadedDetails]);

    // De-duplicate suggestors
    const uniqueSuggestors = (group.suggestors || []).reduce((acc: any[], current) => {
        if (!acc.find(s => s.id === current.id)) acc.push(current);
        return acc;
    }, []);

    // De-duplicate recipients (for sent suggestions)
    const uniqueRecipients = (group.recipients || []).reduce((acc: any[], current) => {
        if (!acc.find(s => s.id === current.id)) acc.push(current);
        return acc;
    }, []);

    // Extract non-empty suggestion messages with their respective author or recipient
    const suggestionMessages = group.suggestions
        .filter(s => s.message && s.message.trim().length > 0)
        .map(s => {
            const author = isSent
                ? (s.recipient || uniqueRecipients.find(u => u.id === s.toUserId) || uniqueRecipients[0])
                : (group.suggestors?.find(u => u.id === s.fromUserId) || uniqueSuggestors[0]);
            return {
                id: s.id,
                message: s.message!.trim(),
                author,
                createdAt: s.createdAt,
            };
        });

    const handleAddToWatching = async (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (isDismissing) return;

        let resolvedTitle = details?.name || details?.title;
        if (!resolvedTitle) {
            try {
                const endpoint = group.mediaType === 'tv' ? 'tv' : 'movie';
                const data: any = await apiClient.get(`/tmdb/${endpoint}/${group.tmdbId}`);
                resolvedTitle = data?.name || data?.title;
            } catch (e) {
                console.warn('Failed to fetch details before adding to watching', e);
            }
        }
        const title = resolvedTitle || (group.mediaType === 'tv' ? 'TV Show' : 'Movie');
        const confirmed = await confirm(`Would you like to move "${title}" to your Currently Watching log?`, {
            title: 'Log as Currently Watching',
            confirmText: 'Move to Currently Watching',
            severity: 'primary'
        });
        if (!confirmed) return;

        setIsDismissing(true);
        try {
            const apiType = group.mediaType === 'tv' ? 'TV_SHOW' : 'MOVIE';
            const suggestorId = uniqueSuggestors[0]?.id;
            await entriesApi.createEntry({
                tmdbId: group.tmdbId,
                title,
                type: apiType,
                isWatching: true,
                startedAt: new Date().toISOString(),
                suggestedByUserId: suggestorId
            });
            await Promise.all(group.suggestions.map(s => suggestionsApi.deleteSuggestion(s.id)));
            await alert(`"${title}" has been added to your Currently Watching log!`, {
                title: 'Marked as Watching',
                severity: 'success',
                confirmText: 'Done',
                actionText: 'Share',
                actionIcon: 'share',
                onAction: () => {
                    shareCompletedWatch({
                        title,
                        tmdbId: group.tmdbId,
                        mediaType: group.mediaType === 'tv' ? 'tv' : 'movie',
                        isWatching: true,
                    });
                },
            });
            onStatusChange?.();
        } catch (err: any) {
            console.error('Failed to move item to currently watching', err);
            const serverMsg = err?.response?.data?.error || err?.response?.data?.message;
            await alert(serverMsg || `Failed to add "${title}" to currently watching log. Please try again.`, {
                title: 'Error',
                severity: 'error'
            });
        } finally {
            setIsDismissing(false);
        }
    };

    const handleMarkAsWatched = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setShowEntryForm(true);
    };

    const handleDelete = async (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (isDismissing) return;
        
        const title = details?.name || details?.title || 'this suggestion';
        const confirmed = await confirm(`Delete ${isSent ? 'sent ' : ''}suggestions for "${title}"?`, {
            title: isSent ? 'Delete Sent Suggestion' : 'Delete Suggestion',
            confirmText: 'Delete',
            severity: 'warning'
        });
        if (!confirmed) return;

        setIsDismissing(true);
        try {
            // Delete all suggestions in this group
            await Promise.all(group.suggestions.map(s => suggestionsApi.deleteSuggestion(s.id)));
            onStatusChange?.();
        } catch (err) {
            console.error('Failed to delete suggestions', err);
        } finally {
            setIsDismissing(false);
        }
    };

    if (isLoading) {
        return <SkeletonCard />;
    }

    const posterUrl = details?.poster_path ? `https://image.tmdb.org/t/p/w342${details.poster_path}` : null;
    const title = details?.title || details?.name || 'Untitled';

    return (
        <>
            <div 
                className="watchlist-card group relative flex flex-col h-full bg-white rounded-3xl border border-[#ffb700]/10 overflow-hidden shadow-sm hover:shadow-md transition-all cursor-pointer"
                onClick={() => {
                    navigate(`/watch-hive/details/${group.mediaType}/${group.tmdbId}`, { 
                        state: { 
                            suggestedByUserId: isSent ? null : uniqueSuggestors[0]?.id,
                            suggestedByUser: isSent ? null : uniqueSuggestors[0],
                            from: window.location.pathname + window.location.search 
                        } 
                    });
                }}
            >
                {/* Poster Wrapper */}
                <div className="watchlist-card__poster-wrapper aspect-[2/3] relative overflow-hidden bg-stone-900">
                    {posterUrl ? (
                        <img src={posterUrl} alt={title} className="watchlist-card__poster w-full h-full object-cover transition-transform group-hover:scale-105" />
                    ) : (
                        <div className="w-full h-full bg-[#FFF9F0] flex items-center justify-center">
                            <span className="material-symbols-outlined text-[#2D2926]/20 text-5xl">movie</span>
                        </div>
                    )}
                    
                    {/* Standardized Action Overlay */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

                    {/* Three-dots Context Menu */}
                    <div className="absolute top-2 right-2 z-30" onClick={(e) => e.stopPropagation()}>
                        <CardDropdownMenu
                            items={[
                                {
                                    label: 'Log as Watching',
                                    icon: 'play_arrow',
                                    iconColor: 'text-sky-500',
                                    disabled: isDismissing,
                                    onClick: handleAddToWatching,
                                },
                                {
                                    label: 'Mark as Watched',
                                    icon: 'check_circle',
                                    iconColor: 'text-emerald-500',
                                    disabled: isDismissing,
                                    onClick: handleMarkAsWatched,
                                },
                                {
                                    label: isInWatchlist(group.tmdbId) ? 'Remove from Watchlist' : 'Add to Watchlist',
                                    icon: isInWatchlist(group.tmdbId) ? 'bookmark_added' : 'bookmark_add',
                                    iconColor: 'text-amber-500',
                                    disabled: isDismissing,
                                    onClick: async () => {
                                        if (isInWatchlist(group.tmdbId)) {
                                            await removeFromList(group.tmdbId);
                                        } else {
                                            await addToList(group.tmdbId, group.mediaType as any, uniqueSuggestors[0]?.id);
                                        }
                                    },
                                },
                                {
                                    label: 'Delete Suggestion',
                                    icon: 'delete',
                                    danger: true,
                                    disabled: isDismissing,
                                    onClick: handleDelete,
                                },
                            ]}
                        />
                    </div>

                    {/* Badge Overlay */}
                    <div className="absolute top-2 left-2 flex flex-col gap-2 z-10">
                        <span className="bg-[#ffb700] text-[#2D2926] text-[10px] font-black px-2 py-1 rounded shadow-sm uppercase tracking-wider opacity-90">
                            {isSent
                                ? (group.suggestions.length > 1 ? `Sent to ${group.suggestions.length}` : 'Suggested')
                                : (group.suggestions.length > 1 ? `${group.suggestions.length} Suggestions` : 'Suggested')
                            }
                        </span>
                    </div>
                </div>

                {/* Info Section */}
                <div className="p-4 flex flex-col flex-1 gap-1">
                    <h4 className="text-[13px] leading-tight font-black text-[#2D2926] truncate" title={title}>
                        {title}
                    </h4>
                    <p className="text-[11px] text-[#2D2926]/60 line-clamp-2 leading-snug mt-1 italic">
                        {details?.overview || 'No description available'}
                    </p>

                    {/* Recommendation Comment / Note */}
                    {suggestionMessages.length > 0 && (
                        <div className="mt-2 p-2.5 rounded-2xl bg-amber-50/90 border border-amber-200/70 text-[#2D2926] text-[11px] leading-relaxed shadow-xs">
                            <div className="flex items-start gap-1.5">
                                <span className="material-symbols-outlined text-amber-500 text-sm shrink-0 select-none mt-0.5">format_quote</span>
                                <div className="flex-1 min-w-0">
                                    <p className="italic text-[#2D2926]/90 line-clamp-2 font-medium">
                                        "{suggestionMessages[0].message}"
                                    </p>
                                    <div className="flex items-center justify-between gap-1 mt-1">
                                        {suggestionMessages[0].author && (() => {
                                            const authorUser = suggestionMessages[0].author;
                                            const rawName = authorUser.username || authorUser.displayName || '';
                                            const formattedName = rawName.length > 10 ? `${rawName.slice(0, 10)}...` : rawName;
                                            return (
                                                <span className="text-[10px] font-bold text-amber-800/80 truncate" title={`${isSent ? 'To: ' : '— '}@${rawName}`}>
                                                    {isSent ? 'To: ' : '— '}@{formattedName}
                                                </span>
                                            );
                                        })()}
                                        {suggestionMessages.length > 1 && (
                                            <span className="text-[9px] font-bold text-amber-700 bg-amber-100/80 px-1.5 py-0.5 rounded-full shrink-0">
                                                +{suggestionMessages.length - 1} more note{suggestionMessages.length > 2 ? 's' : ''}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                    
                    <div className="mt-auto pt-3 border-t border-[#ffb700]/10">
                        <div className="flex flex-col gap-2">
                            <span className="text-[9px] font-black uppercase tracking-widest text-[#2D2926]/40">
                                {isSent ? 'Suggested to' : 'From your Hive'}
                            </span>
                            <div className="flex -space-x-2 overflow-hidden">
                                {(isSent ? uniqueRecipients : uniqueSuggestors).slice(0, 4).map(s => (
                                    <Avatar
                                        key={s.id}
                                        src={s.profilePictureUrl || `https://ui-avatars.com/api/?name=${s.displayName || s.username}&background=ffb700&color=fff`}
                                        name={s.displayName || s.username}
                                        size="xs"
                                    />
                                ))}
                                {(isSent ? uniqueRecipients : uniqueSuggestors).length > 4 && (
                                    <div className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 text-[9px] font-bold text-[#2D2926] ring-2 ring-white">
                                        +{(isSent ? uniqueRecipients : uniqueSuggestors).length - 4}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {showEntryForm && (
                <Modal
                    isOpen={showEntryForm}
                    onClose={() => setShowEntryForm(false)}
                    title="Log your watch"
                    maxWidth="max-w-4xl"
                >
                    <EntryForm
                        isModal={true}
                        prefillData={{
                            tmdbId: group.tmdbId,
                            title: details?.title || details?.name || preloadedDetails?.title || 'Untitled',
                            type: group.mediaType?.toLowerCase().includes('tv') ? 'TV_SHOW' : 'MOVIE',
                            posterPath: details?.poster_path || preloadedDetails?.poster_path || null,
                            overview: details?.overview || preloadedDetails?.overview || null,
                            suggestedByUserId: uniqueSuggestors[0]?.id || null,
                            suggestedByUser: uniqueSuggestors[0] || null,
                        }}
                        onSuccess={async () => {
                            setShowEntryForm(false);
                            try {
                                await Promise.all(group.suggestions.map(s => suggestionsApi.deleteSuggestion(s.id)));
                            } catch (err) {
                                console.error('Failed to delete suggestions on log:', err);
                            }
                            onStatusChange?.();
                        }}
                        onCancel={() => setShowEntryForm(false)}
                    />
                </Modal>
            )}
        </>
    );
};

export default SuggestionCard;
