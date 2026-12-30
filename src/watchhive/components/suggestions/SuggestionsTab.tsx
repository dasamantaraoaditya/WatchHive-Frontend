import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { suggestionsApi, GroupedSuggestion, SmartSuggestItem, SmartSuggestMode } from '../../services/suggestions.service';
import apiClient from '../../services/api.js';
import { SuggestionCard } from './SuggestionCard';
import { SmartSuggestCard } from './SmartSuggestCard';
import { SmartSuggestDeckModal } from './SmartSuggestDeckModal';
import { SkeletonCard, SkeletonGrid, ErrorState, FilterBar, Modal, SuggestorFilterOption } from '../common';
import { useInfiniteScroll } from '../../hooks/useInfiniteScroll';
import { EntryForm } from '../entries/EntryForm';
import { useSuggestors, invalidateSuggestorsCache } from '../../hooks/useSuggestors';

interface SuggestionsTabProps {
    searchQuery?: string;
    onSearchChange?: (val: string) => void;
}

interface DetailedGroupedSuggestion extends GroupedSuggestion {
    title: string;
    overview: string;
    posterPath: string | null;
}

export const SuggestionsTab: React.FC<SuggestionsTabProps> = ({ 
    searchQuery = '',
    onSearchChange
}) => {
    const navigate = useNavigate();
    const [subTab, setSubTab] = useState<'smart' | 'received' | 'sent'>('smart');
    const [smartMode, setSmartMode] = useState<SmartSuggestMode>('social');
    const [smartItems, setSmartItems] = useState<SmartSuggestItem[]>([]);
    const [isSmartLoading, setIsSmartLoading] = useState(true);
    const [isDeckOpen, setIsDeckOpen] = useState(false);

    const [receivedGroups, setReceivedGroups] = useState<DetailedGroupedSuggestion[]>([]);
    const [sentGroups, setSentGroups] = useState<DetailedGroupedSuggestion[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [sortBy, setSortBy] = useState('recent-desc');
    const [suggestedByFilter, setSuggestedByFilter] = useState<string | null>(null);
    const {
        suggestorOptions: apiSuggestors,
        isLoading: isSuggestorsLoading,
        refresh: refreshSuggestors,
    } = useSuggestors('suggestions', true);
    const [entryFormPrefill, setEntryFormPrefill] = useState<{
        tmdbId: number;
        title: string;
        type: 'MOVIE' | 'TV_SHOW';
        posterPath?: string | null;
        overview?: string | null;
        suggestedByUserId?: string | null;
        suggestionIds?: string[];
    } | null>(null);
    const PAGE_SIZE = 20;
    const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

    const preloadDetails = async (data: GroupedSuggestion[]): Promise<DetailedGroupedSuggestion[]> => {
        if (!Array.isArray(data)) return [];
        return await Promise.all(
            data.map(async (group) => {
                try {
                    const endpoint = group.mediaType === 'tv' ? 'tv' : 'movie';
                    const tmdbData: any = await apiClient.get(`/tmdb/${endpoint}/${group.tmdbId}`);
                    return {
                        ...group,
                        title: tmdbData.title || tmdbData.name || 'Untitled',
                        overview: tmdbData.overview || '',
                        posterPath: tmdbData.poster_path || null
                    };
                } catch (e) {
                    return {
                        ...group,
                        title: 'Untitled',
                        overview: '',
                        posterPath: null
                    };
                }
            })
        );
    };

    const fetchSuggestions = useCallback(async () => {
        setIsLoading(true);
        setError(null);
        try {
            const [receivedRes, sentRes] = await Promise.allSettled([
                suggestionsApi.getMySuggestions(),
                suggestionsApi.getSentSuggestions()
            ]);
            
            const receivedData = receivedRes.status === 'fulfilled' && Array.isArray(receivedRes.value) ? receivedRes.value : [];
            const sentData = sentRes.status === 'fulfilled' && Array.isArray(sentRes.value) ? sentRes.value : [];

            if (receivedRes.status === 'rejected' && sentRes.status === 'rejected') {
                const err: any = receivedRes.reason;
                setError(err?.response?.data?.error || 'Failed to fetch suggestions');
            }

            const [detailedReceived, detailedSent] = await Promise.all([
                preloadDetails(receivedData),
                preloadDetails(sentData)
            ]);

            setReceivedGroups(detailedReceived);
            setSentGroups(detailedSent);
        } catch (err: any) {
            setError(err?.response?.data?.error || 'Failed to fetch suggestions');
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchSuggestions();
    }, [fetchSuggestions]);

    const fetchSmartSuggestions = useCallback(async (modeToFetch: SmartSuggestMode, regenerate: boolean = false) => {
        setIsSmartLoading(true);
        try {
            const excludeIds = regenerate ? smartItems.map((it) => it.tmdbId) : undefined;
            const res = await suggestionsApi.getSmartSuggestions(modeToFetch, 16, regenerate ? { excludeIds, seed: Date.now() } : undefined);
            setSmartItems(res.items || []);
        } catch (e) {
            console.error('Failed to fetch smart suggestions', e);
        } finally {
            setIsSmartLoading(false);
        }
    }, [smartItems]);

    useEffect(() => {
        if (subTab === 'smart') {
            fetchSmartSuggestions(smartMode);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [subTab, smartMode]);

    const receivedSuggestorOptions: SuggestorFilterOption[] = useMemo(() => {
        const map = new Map<string, SuggestorFilterOption>();
        for (const s of apiSuggestors) {
            map.set(s.id, { ...s, count: 0 });
        }
        for (const group of receivedGroups) {
            const seenInGroup = new Set<string>();
            for (const s of group.suggestors || []) {
                if (!s?.id || seenInGroup.has(s.id)) continue;
                seenInGroup.add(s.id);
                const existing = map.get(s.id);
                if (existing) {
                    existing.count += 1;
                } else {
                    map.set(s.id, {
                        id: s.id,
                        username: s.username,
                        displayName: s.displayName,
                        profilePictureUrl: s.profilePictureUrl,
                        count: 1,
                        totalCount: 1,
                    });
                }
            }
        }
        return Array.from(map.values()).sort((a, b) => {
            if (b.count !== a.count) return b.count - a.count;
            if ((b.totalCount ?? 0) !== (a.totalCount ?? 0)) return (b.totalCount ?? 0) - (a.totalCount ?? 0);
            return (a.displayName || a.username).localeCompare(b.displayName || b.username);
        });
    }, [apiSuggestors, receivedGroups]);

    const smartSuggestorOptions: SuggestorFilterOption[] = useMemo(() => {
        const map = new Map<string, SuggestorFilterOption>();
        for (const s of apiSuggestors) {
            map.set(s.id, { ...s, count: 0 });
        }
        for (const item of smartItems) {
            const s = item.suggestedBy;
            if (!s?.id) continue;
            const existing = map.get(s.id);
            if (existing) {
                existing.count += 1;
            } else {
                map.set(s.id, {
                    id: s.id,
                    username: s.username,
                    displayName: s.displayName,
                    profilePictureUrl: s.profilePictureUrl,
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
    }, [apiSuggestors, smartItems]);

    const activeGroups = subTab === 'received' ? receivedGroups : sentGroups;

    const filteredSmartItems = smartItems.filter(item => {
        if (suggestedByFilter) {
            if (suggestedByFilter === 'any') {
                if (!item.suggestedBy?.id) return false;
            } else if (item.suggestedBy?.id !== suggestedByFilter) {
                return false;
            }
        }
        if (!searchQuery) return true;
        return (
            item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
            (item.overview || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
            item.genreNames.some(g => g.toLowerCase().includes(searchQuery.toLowerCase()))
        );
    });

    const filteredGroups = activeGroups
        .filter(group => {
            if (subTab === 'received' && suggestedByFilter && suggestedByFilter !== 'any') {
                const matchesSuggestor = (group.suggestors || []).some(s => s.id === suggestedByFilter);
                if (!matchesSuggestor) return false;
            }
            if (!searchQuery) return true;
            return (
                group.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                group.overview.toLowerCase().includes(searchQuery.toLowerCase())
            );
        })
        .sort((a, b) => {
            const [field, order] = sortBy.split('-') as [string, string];
            if (field === 'recent') {
                const dateA = new Date(a.suggestions[0]?.createdAt || 0).getTime();
                const dateB = new Date(b.suggestions[0]?.createdAt || 0).getTime();
                return order === 'desc' ? dateB - dateA : dateA - dateB;
            }
            if (field === 'title') {
                const titleA = a.title || '';
                const titleB = b.title || '';
                return order === 'desc' ? titleB.localeCompare(titleA) : titleA.localeCompare(titleB);
            }
            return 0;
        });

    // Reset visible count on search/sort/tab change
    useEffect(() => {
        setVisibleCount(PAGE_SIZE);
    }, [searchQuery, sortBy, subTab]);

    const handleLoadMore = useCallback(() => {
        setVisibleCount(prev => prev + PAGE_SIZE);
    }, []);

    const hasMoreSuggestions = visibleCount < filteredGroups.length;

    const { observerTarget } = useInfiniteScroll({
        onLoadMore: handleLoadMore,
        hasMore: hasMoreSuggestions,
        isLoading: false,
        enabled: !isLoading && !error,
    });

    return (
        <section className="flex flex-col gap-6 animate-[fade-in_0.3s_ease-out] mb-12">
            {/* Sub-tabs for SmartSuggest vs Suggestions (Received) vs Suggested (Sent) */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 sm:gap-2 p-1.5 bg-black/5 rounded-2xl w-full sm:w-fit overflow-x-auto no-scrollbar">
                    <button
                        onClick={() => setSubTab('smart')}
                        className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer shrink-0 ${
                            subTab === 'smart'
                                ? 'bg-white text-[#2D2926] shadow-xs'
                                : 'text-slate-500 hover:text-[#2D2926]'
                        }`}
                    >
                        <span className="material-symbols-outlined text-base text-[#ffb700]">psychology</span>
                        <span>SmartSuggest</span>
                        <span className="text-[9px] px-1.5 py-0.5 rounded-full font-black bg-[#ffb700] text-[#2D2926]">
                            AI
                        </span>
                    </button>
                    <button
                        onClick={() => setSubTab('received')}
                        className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer shrink-0 ${
                            subTab === 'received'
                                ? 'bg-white text-[#2D2926] shadow-xs'
                                : 'text-slate-500 hover:text-[#2D2926]'
                        }`}
                    >
                        <span className="material-symbols-outlined text-base">inbox</span>
                        <span>Suggestions</span>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                            subTab === 'received' ? 'bg-[#ffb700]/20 text-amber-800' : 'bg-black/5 text-slate-500'
                        }`}>
                            {receivedGroups.length}
                        </span>
                    </button>
                    <button
                        onClick={() => setSubTab('sent')}
                        className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer shrink-0 ${
                            subTab === 'sent'
                                ? 'bg-white text-[#2D2926] shadow-xs'
                                : 'text-slate-500 hover:text-[#2D2926]'
                        }`}
                    >
                        <span className="material-symbols-outlined text-base">send</span>
                        <span>Suggested</span>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                            subTab === 'sent' ? 'bg-[#ffb700]/20 text-amber-800' : 'bg-black/5 text-slate-500'
                        }`}>
                            {sentGroups.length}
                        </span>
                    </button>
                </div>
            </div>

            {subTab === 'smart' ? (
                <>
                    {/* SmartSuggest Mode Selector & Deck Launcher Bar */}
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-black/5 shadow-xs">
                        <div className="flex items-center gap-1.5 p-1 bg-black/5 rounded-xl w-full sm:w-auto overflow-x-auto no-scrollbar">
                            <button
                                onClick={() => setSmartMode('social')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
                                    smartMode === 'social' ? 'bg-[#ffb700] text-[#2D2926] shadow-xs' : 'text-slate-500 hover:text-[#2D2926]'
                                }`}
                            >
                                <span className="material-symbols-outlined text-sm">groups</span>
                                <span>Hive Mind</span>
                            </button>
                            <button
                                onClick={() => setSmartMode('watchlist')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
                                    smartMode === 'watchlist' ? 'bg-[#ffb700] text-[#2D2926] shadow-xs' : 'text-slate-500 hover:text-[#2D2926]'
                                }`}
                            >
                                <span className="material-symbols-outlined text-sm">bookmark</span>
                                <span>Watchlist Gems</span>
                            </button>
                            <button
                                onClick={() => setSmartMode('explore')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
                                    smartMode === 'explore' ? 'bg-[#ffb700] text-[#2D2926] shadow-xs' : 'text-slate-500 hover:text-[#2D2926]'
                                }`}
                            >
                                <span className="material-symbols-outlined text-sm">explore</span>
                                <span>Explore</span>
                            </button>
                        </div>

                        <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
                            <button
                                onClick={() => fetchSmartSuggestions(smartMode, true)}
                                disabled={isSmartLoading}
                                className="flex-1 sm:flex-none px-3.5 py-2 bg-[#FFF9F0] hover:bg-[#ffb700]/20 text-[#2D2926] border border-[#ffb700]/40 font-black text-xs uppercase tracking-wider rounded-xl shadow-xs transition-all active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                                title="Regenerate fresh recommendations"
                            >
                                <span className="material-symbols-outlined text-base">refresh</span>
                                <span>Regenerate</span>
                            </button>
                            <button
                                onClick={() => setIsDeckOpen(true)}
                                className="flex-1 sm:flex-none px-4 py-2 bg-gradient-to-r from-amber-500 to-[#ffb700] text-[#2D2926] font-black text-xs uppercase tracking-wider rounded-xl shadow-xs transition-transform active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                                <span className="material-symbols-outlined text-base">style</span>
                                <span>Decision Deck</span>
                            </button>
                        </div>
                    </div>

                    {/* Filter / Search Bar */}
                    <FilterBar 
                        search={searchQuery}
                        onSearchChange={onSearchChange}
                        placeholder="Search smart recommendations by title or genre..."
                        sortBy={sortBy}
                        onSortChange={setSortBy}
                        sortOptions={[
                            { value: 'recent-desc', label: 'Top Match Score' },
                            { value: 'title-asc', label: 'Title: A-Z' },
                            { value: 'title-desc', label: 'Title: Z-A' }
                        ]}
                        suggestedByFilter={suggestedByFilter}
                        onSuggestedByFilterChange={setSuggestedByFilter}
                        suggestorOptions={smartSuggestorOptions}
                        suggestorsLoading={isSuggestorsLoading}
                        count={filteredSmartItems.length}
                        countLabel="Smart Recommendations"
                        isLoading={isSmartLoading}
                    />

                    {/* Smart Suggest Grid */}
                    {isSmartLoading ? (
                        <SkeletonGrid count={8} />
                    ) : filteredSmartItems.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-16 text-center px-8 bg-white rounded-[32px] border border-black/5 shadow-sm">
                            <div className="w-20 h-20 rounded-full bg-[#FFF9F0] flex items-center justify-center mb-5 border border-[#ffb700]/20 relative">
                                <span className="material-symbols-outlined text-4xl text-[#ffb700]">psychology</span>
                            </div>
                            <h3 className="text-2xl font-black text-[#2D2926] mb-2">
                                {suggestedByFilter || searchQuery ? 'No Matching Recommendations' : 'Building Your Taste Graph'}
                            </h3>
                            <p className="text-slate-400 font-bold max-w-sm mx-auto leading-relaxed mb-6">
                                {suggestedByFilter || searchQuery
                                    ? 'No smart recommendations match your current search or Suggested By filter.'
                                    : 'SmartSuggest learns from the movies you log and your hive interactions. Log a few more watches or connect with friends to see customized recommendations!'}
                            </p>
                            {(suggestedByFilter || searchQuery) && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        if (onSearchChange) onSearchChange('');
                                        setSuggestedByFilter(null);
                                    }}
                                    className="bg-slate-100 hover:bg-slate-200 text-[#2D2926] font-black py-2.5 px-6 rounded-xl text-xs uppercase tracking-wider transition-all cursor-pointer"
                                >
                                    Clear All Filters
                                </button>
                            )}
                        </div>
                    ) : (
                        <div className="watchlist-grid outline-none">
                            {filteredSmartItems.map((item) => (
                                <SmartSuggestCard
                                    key={`smart-${item.mediaType}-${item.tmdbId}`}
                                    item={item}
                                    onLogWatch={(it) => setEntryFormPrefill({
                                        tmdbId: it.tmdbId,
                                        title: it.title,
                                        type: it.mediaType?.toLowerCase().includes('tv') ? 'TV_SHOW' : 'MOVIE',
                                        posterPath: it.posterPath,
                                        overview: it.overview || null,
                                        suggestedByUserId: it.suggestedBy?.id || null,
                                    })}
                                />
                            ))}
                        </div>
                    )}
                </>
            ) : (
                <>
                    <FilterBar 
                        search={searchQuery}
                        onSearchChange={onSearchChange}
                        placeholder={subTab === 'received' ? "Search suggestions from friends..." : "Search items you suggested..."}
                        sortBy={sortBy}
                        onSortChange={setSortBy}
                        sortOptions={[
                            { value: 'recent-desc', label: 'Recently Suggested' },
                            { value: 'recent-asc', label: 'Oldest Suggested' },
                            { value: 'title-asc', label: 'Title: A-Z' },
                            { value: 'title-desc', label: 'Title: Z-A' }
                        ]}
                        suggestedByFilter={subTab === 'received' ? suggestedByFilter : undefined}
                        onSuggestedByFilterChange={subTab === 'received' ? setSuggestedByFilter : undefined}
                        suggestorOptions={subTab === 'received' ? receivedSuggestorOptions : undefined}
                        suggestorsLoading={subTab === 'received' ? isSuggestorsLoading : undefined}
                        count={filteredGroups.length}
                        countLabel={searchQuery || (subTab === 'received' && suggestedByFilter) ? (subTab === 'received' ? "Matching Suggestions" : "Matching Items") : (subTab === 'received' ? "Titles Suggested" : "Items Suggested")}
                        isLoading={isLoading}
                    />

                    {isLoading ? (
                        <SkeletonGrid count={4} />
                    ) : error && filteredGroups.length === 0 ? (
                        <div className="py-8 flex justify-center w-full">
                            <ErrorState message={error} onRetry={fetchSuggestions} />
                        </div>
                    ) : filteredGroups.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-16 text-center px-8 bg-white rounded-[32px] border border-black/5 shadow-sm">
                            <div className="w-20 h-20 rounded-full bg-[#FFF9F0] flex items-center justify-center mb-5 border border-[#ffb700]/20 relative">
                                <span className="absolute -inset-1.5 bg-[#ffb700]/10 rounded-full blur-lg opacity-40"></span>
                                <span className="material-symbols-outlined text-4xl text-[#ffb700] relative z-10">
                                    {searchQuery || (subTab === 'received' && suggestedByFilter) ? "travel_explore" : (subTab === 'received' ? "auto_awesome" : "send")}
                                </span>
                            </div>
                            <h3 className="text-2xl font-black text-[#2D2926] mb-2">
                                {searchQuery || (subTab === 'received' && suggestedByFilter)
                                    ? (subTab === 'received' ? "No matching suggestions" : "No matching suggested items")
                                    : (subTab === 'received' ? "No suggestions yet" : "No suggested items yet")
                                }
                            </h3>
                            <p className="text-slate-400 font-bold max-w-sm mx-auto leading-relaxed mb-6">
                                {searchQuery
                                    ? `We couldn't find any ${subTab === 'received' ? 'suggestions' : 'suggested items'} matching "${searchQuery}"`
                                    : (subTab === 'received' && suggestedByFilter)
                                        ? "No suggestions found from this friend yet."
                                        : (subTab === 'received'
                                            ? "When your friends suggest movies or shows to you, they will appear here!"
                                            : "You haven't suggested any movies or shows to friends yet. Suggest your favorite titles from any movie or show's details page!")}
                            </p>
                            <div className="flex flex-wrap items-center justify-center gap-3">
                                {(searchQuery || (subTab === 'received' && suggestedByFilter)) ? (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (onSearchChange) onSearchChange('');
                                            setSuggestedByFilter(null);
                                        }}
                                        className="bg-slate-100 hover:bg-slate-200 text-[#2D2926] font-black py-2.5 px-6 rounded-xl text-xs uppercase tracking-wider transition-all cursor-pointer"
                                    >
                                        Clear All Filters
                                    </button>
                                ) : (
                                    <button
                                        onClick={() => navigate('/watch-hive/search?tab=people')}
                                        className="bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-black py-3 px-5 rounded-2xl text-xs uppercase tracking-wider transition-all shadow-2xs flex items-center gap-2 cursor-pointer"
                                    >
                                        <span className="material-symbols-outlined text-lg text-[#ffb700]">person_search</span>
                                        <span>Find Friends to Follow</span>
                                    </button>
                                )}
                            </div>
                        </div>
                    ) : (
                        <>
                            <div className="watchlist-grid outline-none">
                                {filteredGroups.slice(0, visibleCount).map((group) => (
                                    <SuggestionCard 
                                        key={`${subTab}-${group.mediaType}-${group.tmdbId}`} 
                                        group={group} 
                                        isSent={subTab === 'sent'}
                                        onStatusChange={fetchSuggestions}
                                        onLogEntry={(prefill) => setEntryFormPrefill(prefill)}
                                        preloadedDetails={{
                                            title: group.title,
                                            overview: group.overview,
                                            poster_path: group.posterPath
                                        }}
                                    />
                                ))}
                            </div>

                            <div ref={observerTarget} className="h-4 w-full mt-4" />

                            {hasMoreSuggestions && (
                                <div className="watchlist-grid mt-4">
                                    {[...Array(4)].map((_, i) => <SkeletonCard key={`sug-more-${i}`} />)}
                                </div>
                            )}
                            
                            <div className="mt-8 flex items-center gap-3 p-6 bg-white border border-dashed border-[#ffb700]/30 rounded-3xl group hover:border-[#ffb700]/50 transition-colors">
                                <span className="material-symbols-outlined text-[#ffb700] animate-pulse">info</span>
                                <p className="text-sm text-[#2D2926]/60 font-medium italic">
                                    {subTab === 'received'
                                        ? "Suggestions from friends are automatically grouped by title for a cleaner view."
                                        : "Items you suggested to friends are organized by title with recipient notes."}
                                </p>
                            </div>
                        </>
                    )}
                </>
            )}

            {/* SmartSuggest Decision Deck Modal */}
            <SmartSuggestDeckModal
                isOpen={isDeckOpen}
                onClose={() => setIsDeckOpen(false)}
                initialMode={smartMode}
            />

            {entryFormPrefill && (
                <Modal
                    isOpen={!!entryFormPrefill}
                    onClose={() => setEntryFormPrefill(null)}
                    title="Log your watch"
                    maxWidth="max-w-4xl"
                >
                    <EntryForm
                        isModal={true}
                        prefillData={{
                            tmdbId: entryFormPrefill.tmdbId,
                            title: entryFormPrefill.title,
                            type: entryFormPrefill.type,
                            posterPath: entryFormPrefill.posterPath,
                            overview: entryFormPrefill.overview,
                            suggestedByUserId: entryFormPrefill.suggestedByUserId,
                        }}
                        onSuccess={async () => {
                            if (entryFormPrefill.suggestionIds) {
                                await Promise.all(entryFormPrefill.suggestionIds.map(id => suggestionsApi.deleteSuggestion(id)));
                            }
                            invalidateSuggestorsCache();
                            refreshSuggestors();
                            setEntryFormPrefill(null);
                            fetchSuggestions();
                        }}
                        onCancel={() => setEntryFormPrefill(null)}
                    />
                </Modal>
            )}
        </section>
    );
};

export default SuggestionsTab;
