import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useInfiniteScroll } from '../hooks/useInfiniteScroll';
import { entriesApi, Entry } from '../services/entries.service';
import { EntryForm } from '../components/entries/EntryForm';
import { EntryList, EntryCard } from '../components/entries/EntryList';
import { ContinueWatchingTray } from '../components/entries/ContinueWatchingTray';
import { useAuth, useUI, useCustomAlert } from '../contexts';
import { WatchlistGrid } from '../components/profile';
import { 
    SkeletonCard, 
    SkeletonGrid,
    FilterBar,
    ErrorState
} from '../components/common';
import { SuggestionsTab } from '../components/suggestions/SuggestionsTab';
import { PageLayout } from '../components/layout';
import { useSuggestors, invalidateSuggestorsCache, mergeSuggestorUsers } from '../hooks/useSuggestors';

export const EntriesPage: React.FC = () => {
    const { setPageTitle, setPageIcon } = useUI();

    useEffect(() => {
        setPageTitle('Activity');
        setPageIcon('history');
    }, [setPageTitle, setPageIcon]);

    const [showForm, setShowForm] = useState(false);
    const [editingEntry, setEditingEntry] = useState<Entry | undefined>(undefined);
    const [refreshKey, setRefreshKey] = useState(0);
    const location = useLocation();
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();

    const { user } = useAuth();
    const { alert, confirm } = useCustomAlert();

    const paramTab = searchParams.get('tab') || searchParams.get('activeTab');
    const initialTab = (paramTab && ['history', 'watching', 'watchlist', 'suggestions'].includes(paramTab))
        ? (paramTab as 'history' | 'watching' | 'watchlist' | 'suggestions')
        : 'watching';

    const [activeTab, setActiveTab] = useState<'history' | 'watching' | 'watchlist' | 'suggestions'>(initialTab);

    // Keep activeTab in sync with URL searchParams
    useEffect(() => {
        const urlTab = searchParams.get('tab') || searchParams.get('activeTab');
        if (urlTab && ['history', 'watching', 'watchlist', 'suggestions'].includes(urlTab)) {
            setActiveTab(urlTab as any);
        }
    }, [searchParams]);

    const handleTabSwitch = (tab: 'history' | 'watching' | 'watchlist' | 'suggestions') => {
        setActiveTab(tab);
        setSearchParams({ tab }, { replace: true });
    };
    const [watchingEntries, setWatchingEntries] = useState<Entry[]>([]);
    const [isWatchingLoading, setIsWatchingLoading] = useState(false);
    const [watchingError, setWatchingError] = useState<string | null>(null);
    const [watchingPagination, setWatchingPagination] = useState({ total: 0, limit: 20, offset: 0, hasMore: false });
    const [watchingSort, setWatchingSort] = useState('loggedAt-desc');
    const [watchingTypeFilter, setWatchingTypeFilter] = useState<string | null>(null);
    const [watchingSuggestedBy, setWatchingSuggestedBy] = useState<string | null>(null);
    const {
        suggestorOptions: apiWatchingSuggestors,
        isLoading: isWatchingSuggestorsLoading,
        refresh: refreshWatchingSuggestors,
    } = useSuggestors('watching', activeTab === 'watching');
    const watchingSuggestors = useMemo(
        () => mergeSuggestorUsers(apiWatchingSuggestors, watchingEntries.map((e) => e.suggestedByUser)),
        [apiWatchingSuggestors, watchingEntries]
    );
    const [searchQueries, setSearchQueries] = useState({
        history: '',
        watching: '',
        watchlist: '',
        suggestions: ''
    });
    const [debouncedHistorySearch, setDebouncedHistorySearch] = useState('');

    const historyFilters = useMemo(() => ({
        search: debouncedHistorySearch.trim() || undefined
    }), [debouncedHistorySearch]);

    // Debounce the search query for the history tab to avoid redundant API hits
    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedHistorySearch(searchQueries.history);
        }, 300);
        return () => clearTimeout(timer);
    }, [searchQueries.history]);

    // Handle auto-open form or switch tab from navigation state
    useEffect(() => {
        if (location.state?.openForm) {
            setShowForm(true);
            setEditingEntry(undefined);
            navigate({ pathname: location.pathname, search: location.search }, { replace: true, state: { ...location.state, openForm: false } });
        }
        const stateTab = location.state?.activeTab;
        if (stateTab && ['history', 'watching', 'watchlist', 'suggestions'].includes(stateTab)) {
            setActiveTab(stateTab as any);
            setSearchParams({ tab: stateTab }, { replace: true });
        }
    }, [location.state, navigate, location.pathname, location.search, setSearchParams]);

    // Save & restore scroll position for activeTab
    useEffect(() => {
        const key = `scroll_entries_${activeTab}`;
        const savedScroll = sessionStorage.getItem(key);
        if (savedScroll) {
            setTimeout(() => window.scrollTo(0, parseInt(savedScroll, 10)), 50);
        }

        const handleScroll = () => {
            sessionStorage.setItem(`scroll_entries_${activeTab}`, window.scrollY.toString());
        };
        window.addEventListener('scroll', handleScroll, { passive: true });
        return () => window.removeEventListener('scroll', handleScroll);
    }, [activeTab]);

    const fetchWatching = useCallback(async (offset = 0) => {
        if (!user) return;
        setIsWatchingLoading(true);
        setWatchingError(null);
        try {
            const response = await entriesApi.getEntries({
                userId: user.id,
                isWatching: true,
                suggestedByUserId: watchingSuggestedBy || undefined,
                limit: 20,
                offset,
            });
            const filtered = response.entries.filter((e: Entry) => e.isWatching);
            setWatchingEntries(prev => offset > 0 ? [...prev, ...filtered] : filtered);
            setWatchingPagination(response.pagination);
        } catch (err: any) {
            console.error('Failed to fetch watching entries', err);
            setWatchingError('Unable to connect to WatchersHive servers right now. Please try again later.');
        } finally {
            setIsWatchingLoading(false);
        }
    }, [user, watchingSuggestedBy]);

    useEffect(() => {
        if (user && activeTab === 'watching') {
            fetchWatching(0);
        }
    }, [user?.id, activeTab, fetchWatching]);

    const handleLoadMoreWatching = useCallback(() => {
        if (watchingPagination.hasMore && !isWatchingLoading) {
            fetchWatching(watchingPagination.offset + watchingPagination.limit);
        }
    }, [watchingPagination, isWatchingLoading, fetchWatching]);

    const { observerTarget: watchingObserverTarget } = useInfiniteScroll({
        onLoadMore: handleLoadMoreWatching,
        hasMore: watchingPagination.hasMore,
        isLoading: isWatchingLoading,
        enabled: activeTab === 'watching',
    });

    const handleSuccess = () => {
        setShowForm(false);
        setEditingEntry(undefined);
        invalidateSuggestorsCache();
        refreshWatchingSuggestors();
        fetchWatching(0);
        setRefreshKey((prev) => prev + 1);
    };

    const handleCancel = () => {
        setShowForm(false);
        setEditingEntry(undefined);
    };

    const handleEdit = (entry: Entry) => {
        setEditingEntry(entry);
        setShowForm(true);
    };

    const handleAddNew = () => {
        setEditingEntry(undefined);
        setShowForm(true);
    };

    const handleComplete = async () => {
        // The modal handles the actual update now. Just refresh the list.
        invalidateSuggestorsCache();
        refreshWatchingSuggestors();
        fetchWatching(0);
        setRefreshKey(prev => prev + 1);
    };

    const handleDeleteWatching = async (id: string) => {
        const confirmed = await confirm('Are you sure you want to delete this currently watching session?', {
            title: 'Delete Session',
            confirmText: 'Delete',
            severity: 'danger'
        });
        if (!confirmed) return;
        try {
            await entriesApi.deleteEntry(id);
            setWatchingEntries((prev) => prev.filter((e) => e.id !== id));
        } catch (err: any) {
            await alert(err.response?.data?.error || 'Failed to delete entry', {
                title: 'Error',
                severity: 'error'
            });
        }
    };

    const sortedWatchingEntries = [...watchingEntries]
        .sort((a, b) => {
            const [field, order] = watchingSort.split('-') as [string, string];
            if (field === 'loggedAt') {
                const dateA = new Date(a.loggedAt || a.createdAt || 0).getTime();
                const dateB = new Date(b.loggedAt || b.createdAt || 0).getTime();
                return order === 'desc' ? dateB - dateA : dateA - dateB;
            }
            if (field === 'completedAt') {
                const dateA = a.completedAt || a.watchedAt ? new Date((a.completedAt || a.watchedAt)!).getTime() : null;
                const dateB = b.completedAt || b.watchedAt ? new Date((b.completedAt || b.watchedAt)!).getTime() : null;
                if (dateA === null && dateB === null) return 0;
                if (dateA === null) return 1;
                if (dateB === null) return -1;
                return order === 'desc' ? dateB - dateA : dateA - dateB;
            }
            if (field === 'createdAt' || field === 'recent') {
                const dateA = new Date(a.createdAt || 0).getTime();
                const dateB = new Date(b.createdAt || 0).getTime();
                return order === 'desc' ? dateB - dateA : dateA - dateB;
            }
            if (field === 'title') {
                const titleA = a.title || '';
                const titleB = b.title || '';
                return order === 'desc' ? titleB.localeCompare(titleA) : titleA.localeCompare(titleB);
            }
            return 0;
        });

    const filteredWatchingEntries = sortedWatchingEntries.filter(entry => {
        const q = searchQueries.watching.trim().toLowerCase();
        const matchesSearch = !q || entry.title.toLowerCase().includes(q) || (entry.review && entry.review.toLowerCase().includes(q));
        const matchesType = !watchingTypeFilter || entry.type === watchingTypeFilter;
        return matchesSearch && matchesType;
    });

    const hasWatchingFilter = Boolean(searchQueries.watching.trim() || watchingTypeFilter || watchingSuggestedBy);

    return (
        <PageLayout maxWidth="5xl">
            {!showForm ? (
                <>

                    
                    {/* Navigation Tabs */}
                    <div className="relative border-b border-black/5 mt-2">
                        <div 
                            className="flex items-center gap-2 sm:gap-6 md:gap-8 overflow-x-auto no-scrollbar scroll-smooth overscroll-x-contain pb-px"
                            onWheel={(e) => {
                                if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                                    e.currentTarget.scrollLeft += e.deltaY;
                                }
                            }}
                        >
                            {[
                                { id: 'watching' as const, label: 'Currently Watching', icon: 'live_tv' },
                                { id: 'history' as const, label: 'Watch History', icon: 'history' },
                                { id: 'watchlist' as const, label: 'Watchlist', icon: 'bookmark' },
                                { id: 'suggestions' as const, label: 'Suggestions', icon: 'recommend' },
                            ].map((tab) => {
                                const isActive = activeTab === tab.id;
                                return (
                                    <button 
                                        key={tab.id}
                                        type="button"
                                        onClick={() => handleTabSwitch(tab.id)}
                                        className={`flex items-center gap-1.5 pb-3 pt-1 px-3 md:px-2 font-black uppercase tracking-wider text-[11px] sm:text-xs whitespace-nowrap transition-colors relative shrink-0 cursor-pointer ${
                                            isActive ? 'text-[#2D2926]' : 'text-slate-400 hover:text-slate-600'
                                        }`}
                                    >
                                        <span className={`material-symbols-outlined text-[17px] sm:text-[19px] transition-colors ${
                                            isActive ? 'text-[#ffb700]' : 'text-slate-300'
                                        }`}>
                                            {tab.icon}
                                        </span>
                                        <span>{tab.label}</span>
                                        {isActive && (
                                            <motion.div
                                                layoutId="entriesTabUnderline"
                                                className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-[#ffb700] rounded-full shadow-xs"
                                                transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                                            />
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {activeTab === 'watching' && (
                        <section className="flex flex-col gap-6 animate-fade-in mt-6">
                            <ContinueWatchingTray onProgressUpdated={() => fetchWatching(0)} />

                            <FilterBar 
                                search={searchQueries.watching}
                                onSearchChange={(val) => setSearchQueries(prev => ({ ...prev, watching: val }))}
                                placeholder="Search currently watching list..."
                                sortBy={watchingSort}
                                onSortChange={setWatchingSort}
                                sortOptions={[
                                    { value: 'loggedAt-desc', label: 'Recently Logged' },
                                    { value: 'loggedAt-asc', label: 'Oldest Logged' },
                                    { value: 'title-asc', label: 'Title: A-Z' },
                                    { value: 'title-desc', label: 'Title: Z-A' }
                                ]}
                                typeFilter={watchingTypeFilter}
                                onTypeFilterChange={setWatchingTypeFilter}
                                suggestedByFilter={watchingSuggestedBy}
                                onSuggestedByFilterChange={setWatchingSuggestedBy}
                                suggestorOptions={watchingSuggestors}
                                suggestorsLoading={isWatchingSuggestorsLoading}
                                count={filteredWatchingEntries.length}
                                countLabel={hasWatchingFilter ? "Matching Sessions" : "Active Sessions"}
                            />
                            
                            {watchingError ? (
                                <ErrorState 
                                    title="The Hive is Currently Down"
                                    message="Unable to load your active watching sessions right now. Please check your connection or try again later."
                                    onRetry={() => fetchWatching(0)}
                                />
                            ) : isWatchingLoading && watchingEntries.length === 0 ? (
                                <SkeletonGrid count={3} />
                            ) : filteredWatchingEntries.length === 0 ? (
                                <div className="flex flex-col items-center justify-center py-20 text-center px-8 bg-white rounded-[32px] border border-black/5 shadow-sm">
                                    <div className="w-20 h-20 rounded-full bg-slate-50 flex items-center justify-center mb-6 border border-black/5 relative">
                                        <span className="absolute -inset-1.5 bg-[#ffb700]/10 rounded-full blur-lg opacity-40"></span>
                                        <span className="material-symbols-outlined text-4xl text-slate-300 relative z-10">
                                            {hasWatchingFilter ? "travel_explore" : "live_tv"}
                                        </span>
                                    </div>
                                    <h3 className="text-2xl font-black text-[#2D2926] mb-2">
                                        {hasWatchingFilter ? "No matching sessions" : "No active sessions"}
                                    </h3>
                                    <p className="text-slate-400 font-bold max-w-sm mx-auto leading-relaxed mb-6">
                                        {searchQueries.watching
                                            ? `We couldn't find any active sessions matching "${searchQueries.watching}"`
                                            : hasWatchingFilter
                                                ? "No active sessions match the selected filters."
                                                : "The hive is quiet. Log a movie or TV show you are currently watching to track your active sessions!"}
                                    </p>
                                    {hasWatchingFilter ? (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setSearchQueries(prev => ({ ...prev, watching: '' }));
                                                setWatchingTypeFilter(null);
                                                setWatchingSuggestedBy(null);
                                            }}
                                            className="bg-slate-100 hover:bg-slate-200 text-[#2D2926] font-black py-2.5 px-6 rounded-xl text-xs uppercase tracking-wider transition-all cursor-pointer"
                                        >
                                            Clear All Filters
                                        </button>
                                    ) : (
                                        <button
                                            onClick={handleAddNew}
                                            className="bg-[#ffb700] hover:brightness-105 text-[#2D2926] font-black py-3.5 px-8 rounded-2xl text-[10px] uppercase tracking-[0.2em] transition-all shadow-lg shadow-[#ffb700]/20 active:scale-95 flex items-center gap-2"
                                        >
                                            <span className="material-symbols-outlined text-base font-bold">add</span>
                                            Log a Watch
                                        </button>
                                    )}
                                </div>
                            ) : (
                                <div className="watchlist-grid">
                                    {filteredWatchingEntries.map(entry => (
                                        <EntryCard 
                                            key={entry.id} 
                                            entry={entry}
                                            onComplete={handleComplete}
                                            onEdit={handleEdit}
                                            onDelete={handleDeleteWatching}
                                            onClick={(e) => navigate(`/watch-hive/details/${e.type === 'TV_SHOW' ? 'tv' : 'movie'}/${e.tmdbId}`, { state: { from: window.location.pathname + window.location.search } })}
                                        />
                                    ))}
                                </div>
                            )}

                            {/* Sentinel — always rendered so observer attaches correctly */}
                            <div ref={watchingObserverTarget} className="h-1 w-full" />

                            {/* Loading more skeleton */}
                            {isWatchingLoading && watchingEntries.length > 0 && (
                                <div className="watchlist-grid mt-4">
                                    {[...Array(3)].map((_, i) => <SkeletonCard key={`more-watching-${i}`} />)}
                                </div>
                            )}

                            {/* End of list */}
                            {!watchingPagination.hasMore && filteredWatchingEntries.length > 0 && !isWatchingLoading && (
                                <div className="flex items-center gap-4 py-6">
                                    <div className="h-px flex-1 bg-slate-100" />
                                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-300 flex items-center gap-1.5">
                                        <span>🐝</span> All caught up
                                    </span>
                                    <div className="h-px flex-1 bg-slate-100" />
                                </div>
                            )}
                        </section>
                    )}

                    {activeTab === 'history' && (
                        <section className="flex flex-col gap-6 animate-fade-in mt-6">
                            <EntryList 
                                key={refreshKey} 
                                onEdit={handleEdit}
                                onAddNew={handleAddNew}
                                searchQuery={searchQueries.history}
                                onSearchChange={(val) => setSearchQueries(prev => ({ ...prev, history: val }))}
                                filters={historyFilters}
                            />
                        </section>
                    )}

                    {activeTab === 'watchlist' && (
                        <section className="w-full flex animate-fade-in flex-col gap-6 mt-6">
                            <WatchlistGrid 
                                searchQuery={searchQueries.watchlist} 
                                onSearchChange={(val) => setSearchQueries(prev => ({ ...prev, watchlist: val }))}
                            />
                        </section>
                    )}

                    {activeTab === 'suggestions' && (
                        <section className="flex flex-col gap-6 animate-fade-in mt-6">
                            <SuggestionsTab 
                                searchQuery={searchQueries.suggestions} 
                                onSearchChange={(val) => setSearchQueries(prev => ({ ...prev, suggestions: val }))}
                            />
                        </section>
                    )}
                </>
            ) : (
                <div className="animate-slide-up">
                    <EntryForm
                        entry={editingEntry}
                        onSuccess={handleSuccess}
                        onCancel={handleCancel}
                    />
                </div>
            )}
        </PageLayout>
    );
};

export default EntriesPage;
