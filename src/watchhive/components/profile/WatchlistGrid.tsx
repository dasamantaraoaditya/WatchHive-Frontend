import React, { useState, useCallback, useEffect, useMemo } from 'react';
import { useWatchlist } from '../../contexts/WatchlistContext';
import { WatchlistCard } from './WatchlistCard';
import './Profile.css';
import { SkeletonCard, SkeletonGrid, FilterBar, SearchMediaModal, ErrorState, SuggestorFilterOption } from '../common';
import { ListItem } from '../../services/lists.service';
import { useInfiniteScroll } from '../../hooks/useInfiniteScroll';
import { useSuggestors } from '../../hooks/useSuggestors';

interface WatchlistGridProps {
    items?: ListItem[];
    isLoading?: boolean;
    searchQuery?: string;
    onSearchChange?: (val: string) => void;
    readOnly?: boolean;
    enableSuggestorFilter?: boolean;
}

export const WatchlistGrid: React.FC<WatchlistGridProps> = ({ 
    items: propItems, 
    isLoading: propLoading,
    searchQuery = '',
    onSearchChange,
    readOnly = false,
    enableSuggestorFilter,
}) => {
    const showSuggestorFilter = enableSuggestorFilter ?? !readOnly;
    const { watchlist: contextWatchlist, isLoading: contextLoading, hasLoaded: contextHasLoaded, error: contextError, fetchWatchlist, promptAddToWatchlist } = useWatchlist();
    const [sortBy, setSortBy] = useState('recent-desc');
    const [typeFilter, setTypeFilter] = useState<string | null>(null);
    const [suggestedByFilter, setSuggestedByFilter] = useState<string | null>(null);
    const [showAddModal, setShowAddModal] = useState(false);
    const PAGE_SIZE = 20;
    const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

    const { suggestorOptions: apiSuggestors, isLoading: isSuggestorsLoading } = useSuggestors('watchlist', showSuggestorFilter);

    // Use props if provided, otherwise context — treat null/undefined items as empty array
    const items: ListItem[] = propItems ?? (contextWatchlist?.items ?? []);
    const loading = propLoading !== undefined ? propLoading : contextLoading;
    // Only show skeleton if we're actively loading AND haven't loaded before
    const showSkeleton = loading && !contextHasLoaded;

    // Combine exact counts from loaded watchlist items with backend suggestor list so updates are instant
    const watchlistSuggestorOptions: SuggestorFilterOption[] = useMemo(() => {
        if (!showSuggestorFilter) return [];
        const map = new Map<string, SuggestorFilterOption>();
        for (const s of apiSuggestors) {
            map.set(s.id, { ...s, count: 0 });
        }
        for (const item of items) {
            const sUser = item.suggestedByUser;
            const sId = sUser?.id || item.suggestedByUserId;
            if (!sId) continue;
            const existing = map.get(sId);
            if (existing) {
                existing.count += 1;
            } else if (sUser) {
                map.set(sId, {
                    id: sId,
                    username: sUser.username,
                    displayName: sUser.displayName,
                    profilePictureUrl: sUser.profilePictureUrl,
                    count: 1,
                    totalCount: 1,
                });
            }
        }
        return Array.from(map.values()).sort((a, b) => {
            if (b.count !== a.count) return b.count - a.count;
            if ((b.totalCount ?? 0) !== (a.totalCount ?? 0)) return (b.totalCount ?? 0) - (a.totalCount ?? 0);
            return (a.displayName || a.username).localeCompare(b.displayName || b.username);
        });
    }, [items, apiSuggestors, showSuggestorFilter]);

    const handleAddToWatchlist = async (tmdbId: number, mediaType: 'movie' | 'tv') => {
        setShowAddModal(false);
        promptAddToWatchlist({ tmdbId, mediaType });
    };

    const filteredItems = [...items]
        .filter(item => {
            if (typeFilter) {
                const itemType = (item.mediaType || (item as any).type || '').toUpperCase();
                if (typeFilter === 'MOVIE' && !itemType.includes('MOVIE')) return false;
                if (typeFilter === 'TV_SHOW' && (!itemType.includes('TV') && !itemType.includes('SERIES'))) return false;
            }
            if (showSuggestorFilter && suggestedByFilter) {
                const suggestorId = item.suggestedByUser?.id || item.suggestedByUserId || null;
                if (suggestedByFilter === 'any') {
                    if (!suggestorId) return false;
                } else if (suggestorId !== suggestedByFilter) {
                    return false;
                }
            }
            if (!searchQuery) return true;
            return (item.title || '').toLowerCase().includes(searchQuery.toLowerCase());
        })
        .sort((a, b) => {
            const [field, order] = sortBy.split('-') as [string, string];
            if (field === 'recent') {
                const dateA = new Date(a.addedAt || 0).getTime();
                const dateB = new Date(b.addedAt || 0).getTime();
                return order === 'desc' ? dateB - dateA : dateA - dateB;
            }
            if (field === 'title') {
                const titleA = a.title || '';
                const titleB = b.title || '';
                return order === 'desc' ? titleB.localeCompare(titleA) : titleA.localeCompare(titleB);
            }
            return 0;
        });

    // Reset visible count when filter/sort changes
    useEffect(() => {
        setVisibleCount(PAGE_SIZE);
    }, [searchQuery, sortBy, typeFilter, suggestedByFilter]);

    const handleLoadMore = useCallback(() => {
        setVisibleCount(prev => prev + PAGE_SIZE);
    }, []);

    const hasMoreItems = visibleCount < filteredItems.length;

    const { observerTarget } = useInfiniteScroll({
        onLoadMore: handleLoadMore,
        hasMore: hasMoreItems,
        isLoading: false,
    });

    // Show skeleton on first load only
    if (showSkeleton) {
        return (
            <div className="flex flex-col gap-6">
                <FilterBar 
                    search={searchQuery}
                    onSearchChange={onSearchChange}
                    placeholder="Search your watchlist..."
                    sortBy={sortBy}
                    onSortChange={setSortBy}
                    sortOptions={[
                        { value: 'recent-desc', label: 'Recently Added' },
                        { value: 'recent-asc', label: 'Oldest Added' },
                        { value: 'title-asc', label: 'Title: A-Z' },
                        { value: 'title-desc', label: 'Title: Z-A' }
                    ]}
                    typeFilter={typeFilter}
                    onTypeFilterChange={setTypeFilter}
                    suggestedByFilter={showSuggestorFilter ? suggestedByFilter : undefined}
                    onSuggestedByFilterChange={showSuggestorFilter ? setSuggestedByFilter : undefined}
                    suggestorOptions={showSuggestorFilter ? watchlistSuggestorOptions : undefined}
                    suggestorsLoading={showSuggestorFilter ? isSuggestorsLoading : undefined}
                    count={0}
                    countLabel="Saved Titles"
                    isLoading={loading}
                />
                <SkeletonGrid count={6} />
            </div>
        );
    }

    const hasFilter = Boolean(searchQuery.trim() || typeFilter || (showSuggestorFilter && suggestedByFilter));

    return (
        <>
            <div className="flex flex-col gap-6">
                <FilterBar 
                    search={searchQuery}
                    onSearchChange={onSearchChange}
                    placeholder="Search your watchlist..."
                    sortBy={sortBy}
                    onSortChange={setSortBy}
                    sortOptions={[
                        { value: 'recent-desc', label: 'Recently Added' },
                        { value: 'recent-asc', label: 'Oldest Added' },
                        { value: 'title-asc', label: 'Title: A-Z' },
                        { value: 'title-desc', label: 'Title: Z-A' }
                    ]}
                    typeFilter={typeFilter}
                    onTypeFilterChange={setTypeFilter}
                    suggestedByFilter={showSuggestorFilter ? suggestedByFilter : undefined}
                    onSuggestedByFilterChange={showSuggestorFilter ? setSuggestedByFilter : undefined}
                    suggestorOptions={showSuggestorFilter ? watchlistSuggestorOptions : undefined}
                    suggestorsLoading={showSuggestorFilter ? isSuggestorsLoading : undefined}
                    count={filteredItems.length}
                    countLabel={hasFilter ? "Matching Titles" : "Saved Titles"}
                    isLoading={loading}
                />

                {contextError && !propItems ? (
                    <ErrorState
                        title="The Hive is Currently Down"
                        message={contextError}
                        onRetry={() => fetchWatchlist()}
                    />
                ) : filteredItems.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 text-center px-8 bg-white rounded-[32px] border border-black/5 shadow-sm">
                        <div className="w-20 h-20 rounded-full bg-slate-50 flex items-center justify-center mb-6 border border-black/5 relative">
                            <span className="absolute -inset-1.5 bg-[#ffb700]/10 rounded-full blur-lg opacity-40"></span>
                            <span className="material-symbols-outlined text-4xl text-slate-300 relative z-10">
                                {hasFilter ? "travel_explore" : "bookmark_add"}
                            </span>
                        </div>
                        <h3 className="text-2xl font-black text-[#2D2926] mb-2">
                            {hasFilter ? "No matching titles" : "Your watchlist is empty"}
                        </h3>
                        <p className="text-slate-400 font-bold max-w-sm mx-auto leading-relaxed mb-6">
                            {searchQuery
                                ? `No watchlist items match "${searchQuery}". Try a different search term.`
                                : hasFilter
                                    ? "No watchlist titles match the selected filters."
                                    : readOnly
                                        ? "This user hasn't saved any movies or shows to their watchlist yet."
                                        : "Nothing saved yet! Add movies and shows you want to watch and build your personal hive queue."}
                        </p>
                        {hasFilter ? (
                            <button
                                type="button"
                                onClick={() => {
                                    if (onSearchChange) onSearchChange('');
                                    setTypeFilter(null);
                                    setSuggestedByFilter(null);
                                }}
                                className="bg-slate-100 hover:bg-slate-200 text-[#2D2926] font-black py-2.5 px-6 rounded-xl text-xs uppercase tracking-wider transition-all cursor-pointer"
                            >
                                Clear All Filters
                            </button>
                        ) : !readOnly && (
                            <button
                                onClick={() => setShowAddModal(true)}
                                className="bg-[#ffb700] hover:brightness-105 text-[#2D2926] font-black py-3.5 px-8 rounded-2xl text-[10px] uppercase tracking-[0.2em] transition-all shadow-lg shadow-[#ffb700]/20 active:scale-95 flex items-center gap-2"
                            >
                                <span className="material-symbols-outlined text-base font-bold">bookmark_add</span>
                                Add to Watchlist
                            </button>
                        )}
                    </div>
                ) : (
                    <>
                        <div className="watchlist-grid animate-[fade-in_0.3s_ease-out]">
                            {filteredItems.slice(0, visibleCount).map((item) => (
                                <WatchlistCard
                                    key={item.id}
                                    tmdbId={item.tmdbId}
                                    mediaType={item.mediaType as 'movie' | 'tv' || 'movie'}
                                    addedAt={item.addedAt}
                                    suggestedByUserId={item.suggestedByUserId}
                                    suggestedByUser={item.suggestedByUser}
                                    readOnly={readOnly}
                                />
                            ))}
                        </div>

                        <div ref={observerTarget} className="h-4 w-full mt-4" />

                        {hasMoreItems && (
                            <div className="watchlist-grid mt-4">
                                {[...Array(4)].map((_, i) => <SkeletonCard key={`wl-more-${i}`} />)}
                            </div>
                        )}
                    </>
                )}
            </div>

            <SearchMediaModal
                isOpen={showAddModal}
                onClose={() => setShowAddModal(false)}
                title="Add to Watchlist"
                onSelect={handleAddToWatchlist}
            />
        </>
    );
};
