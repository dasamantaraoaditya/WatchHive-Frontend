import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { suggestionsApi, SmartSuggestItem, SmartSuggestMode, SmartSuggestResponse } from '../../services/suggestions.service';
import { WatchlistButton, Skeleton } from '../common';
import { EntryForm } from '../entries/EntryForm';
import { Modal } from '../common/Modal';

interface SmartSuggestDeckModalProps {
    isOpen: boolean;
    onClose: () => void;
    initialMode?: SmartSuggestMode;
}

const getBadgeIcon = (type: string) => {
    switch (type) {
        case 'friend_pick':
            return 'group';
        case 'palate_cleanser':
            return 'cached';
        case 'critical_acclaim':
            return 'verified';
        case 'watchlist':
            return 'bookmark';
        case 'network_buzz':
            return 'trending_up';
        default:
            return 'auto_awesome';
    }
};

export const SmartSuggestDeckModal: React.FC<SmartSuggestDeckModalProps> = ({
    isOpen,
    onClose,
    initialMode = 'social'
}) => {
    const navigate = useNavigate();
    const [mode, setMode] = useState<SmartSuggestMode>(initialMode);
    const [items, setItems] = useState<SmartSuggestItem[]>([]);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [logModalItem, setLogModalItem] = useState<SmartSuggestItem | null>(null);

    useEffect(() => {
        if (isOpen) {
            setMode(initialMode);
        }
    }, [isOpen, initialMode]);

    // Body scroll locking & modal state attribute
    useEffect(() => {
        if (isOpen) {
            document.body.style.overflow = 'hidden';
            document.body.setAttribute('data-modal-open', 'true');
        } else {
            document.body.style.overflow = 'unset';
            document.body.removeAttribute('data-modal-open');
        }
        return () => {
            document.body.style.overflow = 'unset';
            document.body.removeAttribute('data-modal-open');
        };
    }, [isOpen]);

    // Fetch recommendations whenever mode changes or modal opens
    useEffect(() => {
        if (!isOpen) return;

        let isMounted = true;
        const fetchPicks = async () => {
            setLoading(true);
            setError(null);
            try {
                const res: SmartSuggestResponse = await suggestionsApi.getSmartSuggestions(mode, 12);
                if (isMounted) {
                    setItems(res.items || []);
                    setCurrentIndex(0);
                }
            } catch (err) {
                console.error('[SmartSuggest] Failed to load suggestions:', err);
                if (isMounted) {
                    setError('Failed to generate recommendations right now. Please try again.');
                }
            } finally {
                if (isMounted) setLoading(false);
            }
        };

        fetchPicks();
        return () => { isMounted = false; };
    }, [isOpen, mode]);

    if (!isOpen) return null;

    const currentItem = items[currentIndex];

    const handleNext = () => {
        if (items.length > 0) {
            setCurrentIndex((prev) => (prev + 1) % items.length);
        }
    };

    const handlePrev = () => {
        if (items.length > 0) {
            setCurrentIndex((prev) => (prev - 1 + items.length) % items.length);
        }
    };

    const handleNavigateDetails = (item: SmartSuggestItem) => {
        onClose();
        navigate(`/watch-hive/details/${item.mediaType}/${item.tmdbId}`, {
            state: { from: window.location.pathname + window.location.search }
        });
    };

    const handleRegenerate = async () => {
        setLoading(true);
        setError(null);
        try {
            const excludeIds = items.map((it) => it.tmdbId);
            const res: SmartSuggestResponse = await suggestionsApi.getSmartSuggestions(mode, 12, {
                excludeIds,
                seed: Date.now()
            });
            setItems(res.items || []);
            setCurrentIndex(0);
        } catch (err) {
            console.error('[SmartSuggest] Failed to regenerate suggestions:', err);
            setError('Failed to regenerate recommendations right now. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const getModeDescription = () => {
        switch (mode) {
            case 'social':
                return 'Prioritizing picks from your trusted circle & friend suggestions.';
            case 'watchlist':
                return 'Exceptional high-rated gems waiting in your Watchlist.';
            case 'explore':
                return 'Top-rated movies & shows worldwide matched to your taste.';
        }
    };

    const releaseYear = currentItem?.releaseDate ? new Date(currentItem.releaseDate).getFullYear() : null;

    return createPortal(
        <div
            role="dialog"
            aria-modal="true"
            data-modal-open="true"
            className="fixed inset-0 z-[3500] flex items-center justify-center p-3 sm:p-5 bg-black/55 backdrop-blur-md animate-[fade-in_0.2s_ease-out]"
            onClick={onClose}
        >
            <div
                className="bg-[#FFF9F0] w-full max-w-2xl max-h-[92vh] sm:max-h-[88vh] rounded-[28px] shadow-2xl border border-[#FFB700]/35 flex flex-col overflow-hidden relative"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header with Mode Switcher */}
                <div className="px-5 py-4 sm:px-6 bg-[#FFFFFF] border-b border-[#E5E5E5] flex flex-col gap-3 shrink-0">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                            <div className="w-9 h-9 rounded-xl bg-[#FFF3E0] flex items-center justify-center text-[#2D2926] border border-[#FFB700]/40">
                                <span className="material-symbols-outlined text-[20px] text-[#E59700]">psychology</span>
                            </div>
                            <div>
                                <h3 className="text-base sm:text-lg font-black text-[#2D2926] tracking-tight !mb-0">
                                    SmartSuggest <span className="text-[#E59700]">Deck</span>
                                </h3>
                                <p className="text-[10px] font-bold text-[#737373] uppercase tracking-wider">
                                    Curated For Your Taste
                                </p>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={onClose}
                            className="w-9 h-9 rounded-full bg-[#FFF9F0] hover:bg-[#FFF3E0] border border-[#E5E5E5] text-[#2D2926] flex items-center justify-center transition-colors cursor-pointer"
                            aria-label="Close"
                        >
                            <span className="material-symbols-outlined text-lg">close</span>
                        </button>
                    </div>

                    {/* Mode Toggle Pills */}
                    <div className="flex items-center gap-1.5 p-1 bg-[#FFF9F0] rounded-2xl border border-[#E5E5E5]">
                        <button
                            type="button"
                            onClick={() => setMode('social')}
                            className={`flex-1 py-2 px-2 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                                mode === 'social'
                                    ? 'bg-[#FFB700] text-[#262626] shadow-xs'
                                    : 'text-[#525252] hover:text-[#2D2926]'
                            }`}
                        >
                            <span className="material-symbols-outlined text-[16px]">group</span>
                            <span>Hive Mind</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setMode('watchlist')}
                            className={`flex-1 py-2 px-2 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                                mode === 'watchlist'
                                    ? 'bg-[#FFB700] text-[#262626] shadow-xs'
                                    : 'text-[#525252] hover:text-[#2D2926]'
                            }`}
                        >
                            <span className="material-symbols-outlined text-[16px]">bookmark</span>
                            <span>Watchlist Gems</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setMode('explore')}
                            className={`flex-1 py-2 px-2 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                                mode === 'explore'
                                    ? 'bg-[#FFB700] text-[#262626] shadow-xs'
                                    : 'text-[#525252] hover:text-[#2D2926]'
                            }`}
                        >
                            <span className="material-symbols-outlined text-[16px]">explore</span>
                            <span>Explore</span>
                        </button>
                    </div>
                </div>

                {/* Subtitle / Mode Guidance */}
                <div className="bg-[#FFF3E0]/65 px-5 sm:px-6 py-2.5 border-b border-[#E5E5E5] flex items-center justify-between text-[11px] font-bold text-[#525252] gap-2">
                    <span className="truncate">{getModeDescription()}</span>
                    <div className="flex items-center gap-2 shrink-0">
                        {items.length > 0 && !loading && (
                            <span className="font-extrabold text-[#2D2926]">
                                {currentIndex + 1} / {items.length}
                            </span>
                        )}
                        <button
                            type="button"
                            onClick={handleRegenerate}
                            disabled={loading}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#FFB700] hover:bg-[#E59700] text-[#262626] font-black text-[10px] uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-50"
                            title="Regenerate fresh suggestions"
                        >
                            <span className="material-symbols-outlined text-[13px]">refresh</span>
                            <span>Regenerate</span>
                        </button>
                    </div>
                </div>

                {/* Card Content Area */}
                <div className="flex-1 overflow-y-auto p-4 sm:p-6 no-scrollbar">
                    {loading ? (
                        <div
                            data-testid="smartsuggest-skeleton"
                            className="bg-[#FFFFFF] rounded-[24px] border border-[#E5E5E5] p-4 sm:p-5 shadow-sm grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-5 items-start"
                        >
                            <Skeleton variant="rect" className="w-full max-w-[200px] mx-auto aspect-[2/3] rounded-2xl" />
                            <div className="flex flex-col gap-3 w-full pt-1">
                                <div className="flex gap-2">
                                    <Skeleton variant="rect" width={76} height={22} className="rounded-full" />
                                    <Skeleton variant="rect" width={92} height={22} className="rounded-full" />
                                </div>
                                <Skeleton variant="text" width="82%" height={28} />
                                <Skeleton variant="text" width="48%" height={16} />
                                <div className="flex flex-wrap gap-2 pt-2">
                                    <Skeleton variant="rect" width={120} height={30} className="rounded-2xl" />
                                    <Skeleton variant="rect" width={104} height={30} className="rounded-2xl" />
                                </div>
                                <div className="space-y-2 pt-2">
                                    <Skeleton variant="text" width="100%" height={14} />
                                    <Skeleton variant="text" width="94%" height={14} />
                                    <Skeleton variant="text" width="76%" height={14} />
                                </div>
                            </div>
                        </div>
                    ) : error ? (
                        <div className="bg-[#FFFFFF] rounded-[24px] border border-[#E5E5E5] p-10 text-center">
                            <span className="material-symbols-outlined text-4xl text-rose-500 mb-2">error</span>
                            <p className="text-sm font-bold text-[#2D2926]">{error}</p>
                            <button
                                type="button"
                                onClick={handleRegenerate}
                                className="mt-4 px-5 py-2.5 bg-[#FFB700] hover:bg-[#E59700] text-[#262626] rounded-xl text-xs font-black uppercase tracking-wider cursor-pointer"
                            >
                                Retry
                            </button>
                        </div>
                    ) : currentItem ? (
                        <div className="bg-[#FFFFFF] rounded-[24px] border border-[#E5E5E5] p-4 sm:p-5 shadow-sm grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-5 items-start animate-[slide-up_0.25s_cubic-bezier(0.16,1,0.3,1)]">
                            {/* Clean Unobstructed Poster (No Title Overlay) */}
                            <div
                                data-testid="smartsuggest-poster-frame"
                                className="relative w-full max-w-[200px] mx-auto sm:mx-0 aspect-[2/3] rounded-2xl overflow-hidden shadow-md border border-[#E5E5E5] bg-[#FFF3E0] cursor-pointer group shrink-0"
                                onClick={() => handleNavigateDetails(currentItem)}
                            >
                                <img
                                    src={
                                        currentItem.posterPath
                                            ? `https://image.tmdb.org/t/p/w780${currentItem.posterPath}`
                                            : 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&q=80&w=600'
                                    }
                                    alt={currentItem.title}
                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                                />

                                {/* Match Score Pill — Honey Gold with Charcoal contrast */}
                                <div className="absolute top-2.5 left-2.5 bg-[#FFB700] px-2.5 py-1 rounded-full flex items-center gap-1 shadow-sm border border-[#E59700]/40 pointer-events-none">
                                    <span className="text-[#262626] text-[11px] font-black">★</span>
                                    <span className="text-[#262626] text-[11px] font-black">
                                        {currentItem.score}% Match
                                    </span>
                                </div>

                                {/* TMDb Score Pill — Pure White with Charcoal contrast */}
                                {currentItem.voteAverage > 0 && (
                                    <div className="absolute top-2.5 right-2.5 bg-[#FFFFFF]/95 backdrop-blur-sm text-[#2D2926] px-2.5 py-1 rounded-full font-black text-[11px] shadow-sm border border-[#E5E5E5] flex items-center gap-1 pointer-events-none">
                                        <span className="text-[#FFB700]">★</span>
                                        <span>{currentItem.voteAverage.toFixed(1)}</span>
                                    </div>
                                )}
                            </div>

                            {/* Pure White Surface Details Column */}
                            <div className="min-w-0 flex flex-col gap-3 text-left">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="px-2.5 py-0.5 rounded-full bg-[#FFF3E0] border border-[#FFB700]/40 text-[#262626] text-[10px] font-black uppercase tracking-wider">
                                        {currentItem.mediaType === 'tv' ? 'TV Series' : 'Movie'}
                                    </span>
                                    {releaseYear && (
                                        <span className="text-xs font-bold text-[#525252]">
                                            {releaseYear}
                                        </span>
                                    )}
                                    {releaseYear && currentItem.genreNames.length > 0 && (
                                        <span className="text-xs text-[#737373]">•</span>
                                    )}
                                    {currentItem.genreNames.length > 0 && (
                                        <span className="text-xs font-bold text-[#525252] truncate">
                                            {currentItem.genreNames.slice(0, 3).join(', ')}
                                        </span>
                                    )}
                                </div>

                                <h4
                                    onClick={() => handleNavigateDetails(currentItem)}
                                    className="text-xl sm:text-2xl font-black leading-snug text-[#2D2926] hover:text-[#E59700] transition-colors cursor-pointer !mb-0"
                                >
                                    {currentItem.title}
                                </h4>

                                {/* Explainability Badges */}
                                {currentItem.badges.length > 0 && (
                                    <div className="flex flex-col gap-1.5">
                                        <p className="text-[10px] font-black uppercase tracking-wider text-[#737373] !mb-0">
                                            Why WatchersHive picked this
                                        </p>
                                        <div className="flex flex-wrap gap-1.5">
                                            {currentItem.badges.map((badge, idx) => (
                                                <div
                                                    key={idx}
                                                    className={`px-3 py-1 rounded-2xl border text-xs font-bold flex items-center gap-1.5 ${
                                                        badge.type === 'friend_pick'
                                                            ? 'bg-[#FFF3E0] border-[#FFB700]/50 text-[#262626]'
                                                            : 'bg-[#FFF9F0] border-[#E5E5E5] text-[#2D2926]'
                                                    }`}
                                                >
                                                    <span className="material-symbols-outlined text-[15px] text-[#E59700]">
                                                        {getBadgeIcon(badge.type)}
                                                    </span>
                                                    <span>{badge.label}</span>
                                                    {badge.meta && (
                                                        <span className="text-[10px] text-[#525252] font-semibold">
                                                            ({badge.meta})
                                                        </span>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {/* Overview snippet */}
                                {currentItem.overview && (
                                    <p className="text-xs sm:text-[13px] text-[#525252] leading-relaxed line-clamp-4 font-medium !mb-0">
                                        {currentItem.overview}
                                    </p>
                                )}

                                <button
                                    type="button"
                                    onClick={() => handleNavigateDetails(currentItem)}
                                    className="self-start inline-flex items-center gap-1 text-xs font-black text-[#2D2926] hover:text-[#E59700] transition-colors cursor-pointer pt-0.5"
                                >
                                    <span>View Full Details</span>
                                    <span className="material-symbols-outlined text-[15px]">arrow_outward</span>
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div className="bg-[#FFFFFF] rounded-[24px] border border-[#E5E5E5] p-12 text-center text-[#525252] font-bold text-sm">
                            No recommendations found in this category right now.
                        </div>
                    )}
                </div>

                {/* Footer Controls */}
                {currentItem && !loading && (
                    <div className="px-5 py-3.5 bg-[#FFFFFF] border-t border-[#E5E5E5] flex items-center justify-between gap-3 shrink-0">
                        <button
                            type="button"
                            onClick={handlePrev}
                            className="w-10 h-10 rounded-2xl bg-[#FFF9F0] hover:bg-[#FFF3E0] border border-[#E5E5E5] text-[#2D2926] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                            title="Previous pick"
                            aria-label="Previous pick"
                        >
                            <span className="material-symbols-outlined text-xl">arrow_back</span>
                        </button>

                        <div className="flex items-center gap-2 flex-1 justify-center max-w-sm">
                            <div className="shrink-0" title="Add to Watchlist">
                                <WatchlistButton
                                    tmdbId={currentItem.tmdbId}
                                    variant="icon"
                                    className="w-11 h-11 rounded-2xl bg-[#FFF9F0] border border-[#FFB700]/40 hover:bg-[#FFF3E0] text-[#2D2926] flex items-center justify-center text-xl transition-all shadow-xs cursor-pointer"
                                />
                            </div>

                            <button
                                type="button"
                                onClick={() => setLogModalItem(currentItem)}
                                className="flex-1 py-2.5 px-4 bg-[#FFB700] hover:bg-[#E59700] text-[#262626] rounded-2xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-sm transition-all cursor-pointer whitespace-nowrap"
                            >
                                <span className="material-symbols-outlined text-lg">add_task</span>
                                <span>Log Watch</span>
                            </button>
                        </div>

                        <button
                            type="button"
                            onClick={handleNext}
                            className="px-4 py-2.5 rounded-2xl bg-[#FFF9F0] hover:bg-[#FFF3E0] border border-[#E5E5E5] text-[#2D2926] font-black text-xs uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                            title="Next recommendation"
                        >
                            <span>Next</span>
                            <span className="material-symbols-outlined text-lg">arrow_forward</span>
                        </button>
                    </div>
                )}
            </div>

            {/* Quick Log Modal if triggered from SmartSuggest */}
            {logModalItem && (
                <Modal
                    isOpen={Boolean(logModalItem)}
                    onClose={() => setLogModalItem(null)}
                    title={`Log ${logModalItem.title}`}
                    maxWidth="max-w-4xl"
                >
                    <EntryForm
                        isModal={true}
                        prefillData={{
                            tmdbId: logModalItem.tmdbId,
                            title: logModalItem.title,
                            type: logModalItem.mediaType === 'tv' ? 'TV_SHOW' : 'MOVIE',
                            posterPath: logModalItem.posterPath || null,
                            overview: logModalItem.overview || null,
                            suggestedByUserId: logModalItem.suggestedBy?.id || null,
                        }}
                        onSuccess={() => {
                            setLogModalItem(null);
                            handleNext();
                        }}
                    />
                </Modal>
            )}

            <style>{`
                @keyframes slide-up {
                    from { opacity: 0; transform: translateY(16px) scale(0.97); }
                    to { opacity: 1; transform: translateY(0) scale(1); }
                }
                @keyframes fade-in {
                    from { opacity: 0; }
                    to { opacity: 1; }
                }
            `}</style>
        </div>,
        document.body
    );
};

export default SmartSuggestDeckModal;
