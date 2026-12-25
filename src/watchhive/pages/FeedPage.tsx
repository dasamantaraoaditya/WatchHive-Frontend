import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { feedApi, FeedItem, getDismissedEditorialIds, dismissEditorialId } from '../services/feed.service';
import { userService } from '../services/userService';
import { User } from '../types';
import { FeedCard } from '../components/feed/FeedCard';
import { Avatar, FeedCardSkeleton, TrendingWidgetSkeleton, SuggestionWidgetSkeleton, ErrorState, EmptyState } from '../components/common';
import './FeedPage.css';
import '../components/feed/Feed.css';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useInfiniteScroll } from '../hooks/useInfiniteScroll';
import { useUI, useAuth } from '../contexts';
import { PageLayout } from '../components/layout';
import { SmartSuggestHeroCard } from '../components/suggestions';
import { FeedAddFriendsCard } from '../components/feed/FeedAddFriendsCard';
import {
    YearReviewAnnouncementBanner,
    YEAR_REVIEW_BANNER_KEY,
    getYearReviewLocalStorageKey,
    markYearReviewBannerDismissedLocally,
} from '../components/feed/YearReviewAnnouncementBanner';

export const FeedPage: React.FC = () => {
    const navigate = useNavigate();
    const isOnline = useOnlineStatus();
    const { setPageTitle, setPageIcon } = useUI();
    const { user, updateUser } = useAuth();
    const reviewYear = new Date().getFullYear();
    const yearReviewKey = YEAR_REVIEW_BANNER_KEY(reviewYear);

    useEffect(() => {
        setPageTitle('The Hive Feed');
        setPageIcon('diversity_3');
    }, [setPageTitle, setPageIcon]);

    // State (optimistically hydrated from SWR cache if warm)
    const initialCachedFeed = useRef(feedApi.getCachedFeed());
    const [items, setItems] = useState<FeedItem[]>(() => {
        const cached = initialCachedFeed.current?.items || [];
        const dismissed = getDismissedEditorialIds();
        return cached.filter(it => !dismissed.has(it.id));
    });
    const [nextPage, setNextPage] = useState<number | null>(() => initialCachedFeed.current?.nextPage ?? 1);
    const [loading, setLoading] = useState(false);
    const [initialLoading, setInitialLoading] = useState(() => !(initialCachedFeed.current?.items?.length));
    const [error, setError] = useState<string | null>(null);
    const [hasMore, setHasMore] = useState(() => initialCachedFeed.current?.hasMore ?? true);
    const [suggestedUsers, setSuggestedUsers] = useState<User[]>([]);
    const [loadingSuggestions, setLoadingSuggestions] = useState(true);
    const seenSuggestedIdsRef = useRef<Set<string>>(new Set());
    const [trendingItems, setTrendingItems] = useState<any[]>([]);
    const [loadingTrending, setLoadingTrending] = useState(true);
    const [followStats, setFollowStats] = useState<{ followersCount: number; followingCount: number } | null>(null);
    const [hadZeroFollowingOnLoad, setHadZeroFollowingOnLoad] = useState(false);
    const [followLoadingMap, setFollowLoadingMap] = useState<Record<string, boolean>>({});
    const [hoveredRequestedUserId, setHoveredRequestedUserId] = useState<string | null>(null);
    const [isFriendsBannerDismissed, setIsFriendsBannerDismissed] = useState<boolean>(() => {
        if (!user?.id) return false;
        try {
            return localStorage.getItem(`wh_dismissed_feed_add_friends_banner_${user.id}`) === 'true';
        } catch {
            return false;
        }
    });
    const [isYearReviewBannerDismissedLocal, setIsYearReviewBannerDismissedLocal] = useState<boolean>(() => {
        if (!user?.id) return false;
        try {
            return localStorage.getItem(getYearReviewLocalStorageKey(user.id, reviewYear)) === 'true';
        } catch {
            return false;
        }
    });

    useEffect(() => {
        if (!user?.id) return;
        try {
            if (localStorage.getItem(getYearReviewLocalStorageKey(user.id, reviewYear)) === 'true') {
                setIsYearReviewBannerDismissedLocal(true);
            }
        } catch {}
    }, [user?.id, reviewYear]);

    const persistYearReviewBannerDismissal = useCallback(() => {
        if (!user?.id) return;
        setIsYearReviewBannerDismissedLocal(true);
        markYearReviewBannerDismissedLocally(user.id, reviewYear);
        updateUser({
            ...user,
            preferences: {
                ...(user.preferences || {}),
                dismissedAnnouncements: {
                    ...(user.preferences?.dismissedAnnouncements || {}),
                    [yearReviewKey]: true,
                },
            },
        });
        userService.dismissAnnouncement(yearReviewKey).catch(() => {});
    }, [user, reviewYear, yearReviewKey, updateUser]);

    const handleOpenYearReviewFromBanner = useCallback(() => {
        persistYearReviewBannerDismissal();
        navigate(`/watch-hive/year-review?year=${reviewYear}`);
    }, [persistYearReviewBannerDismissal, navigate, reviewYear]);

    const showYearReviewBanner = Boolean(
        user?.id &&
        !isYearReviewBannerDismissedLocal &&
        !user.preferences?.dismissedAnnouncements?.[yearReviewKey]
    );

    useEffect(() => {
        if (!user?.id || !isOnline) return;
        userService.getFollowStats(user.id)
            .then(stats => {
                setFollowStats(stats);
                if (stats.followingCount === 0) {
                    setHadZeroFollowingOnLoad(true);
                }
            })
            .catch(() => {});
    }, [user?.id, isOnline]);

    const handleDismissFriendsBanner = () => {
        setIsFriendsBannerDismissed(true);
        if (user?.id) {
            try {
                localStorage.setItem(`wh_dismissed_feed_add_friends_banner_${user.id}`, 'true');
            } catch {}
        }
    };

    const fetchSuggestedUsers = useCallback(async (isRefresh = false) => {
        if (!isOnline) {
            setLoadingSuggestions(false);
            return;
        }
        if (isRefresh) setLoadingSuggestions(true);
        try {
            const excludeIds = isRefresh ? Array.from(seenSuggestedIdsRef.current) : undefined;
            const users = await userService.getSuggestedUsers({
                refresh: isRefresh,
                excludeIds,
            });
            setSuggestedUsers(users);
            const ids = users.map(u => u.id);
            const hasUnseen = ids.some(id => !seenSuggestedIdsRef.current.has(id));
            if (!hasUnseen) {
                seenSuggestedIdsRef.current = new Set(ids);
            } else {
                ids.forEach(id => seenSuggestedIdsRef.current.add(id));
            }
        } catch (err) {
            console.error('Failed to load suggested users', err);
        } finally {
            setLoadingSuggestions(false);
        }
    }, [isOnline]);

    useEffect(() => {
        fetchSuggestedUsers(false);
    }, [fetchSuggestedUsers]);

    useEffect(() => {
        const fetchTrending = async () => {
            if (!isOnline) {
                setLoadingTrending(false);
                return;
            }
            try {
                const res = await feedApi.getTrending();
                setTrendingItems(res.trending || []);
            } catch (err) {
                console.error('Failed to load trending items', err);
            } finally {
                setLoadingTrending(false);
            }
        };
        fetchTrending();
    }, [isOnline]);

    const handleFollow = async (userId: string): Promise<'following' | 'requested'> => {
        if (followLoadingMap[userId]) return 'following';
        setFollowLoadingMap(prev => ({ ...prev, [userId]: true }));
        try {
            const res = await userService.followUser(userId);
            const target = suggestedUsers.find(u => u.id === userId);
            const inferredPrivate = Boolean(
                target && (target.privacyLevel === 'FOLLOWERS_ONLY' || target.privacyLevel === 'PRIVATE' || target.isPrivate)
            );
            const status: 'following' | 'requested' =
                res?.status === 'requested' || (!res?.status && inferredPrivate) ? 'requested' : 'following';

            setSuggestedUsers(prev =>
                prev.map(u =>
                    u.id === userId
                        ? { ...u, isFollowing: status === 'following', isRequested: status === 'requested' }
                        : u
                )
            );

            if (status === 'following') {
                setFollowStats(prev => prev ? { ...prev, followingCount: prev.followingCount + 1 } : { followersCount: 0, followingCount: 1 });
                // Soft-refresh feed in background so new friend's watches appear
                fetchFeed(1);
            }
            return status;
        } catch (err) {
            console.error('Failed to follow user', err);
            throw err;
        } finally {
            setFollowLoadingMap(prev => ({ ...prev, [userId]: false }));
        }
    };

    const handleUnfollow = async (userId: string): Promise<void> => {
        if (followLoadingMap[userId]) return;
        setFollowLoadingMap(prev => ({ ...prev, [userId]: true }));
        try {
            await userService.unfollowUser(userId);
            const target = suggestedUsers.find(u => u.id === userId);
            const wasFollowing = Boolean(target?.isFollowing);
            setSuggestedUsers(prev =>
                prev.map(u =>
                    u.id === userId ? { ...u, isFollowing: false, isRequested: false } : u
                )
            );
            if (wasFollowing) {
                setFollowStats(prev =>
                    prev ? { ...prev, followingCount: Math.max(0, prev.followingCount - 1) } : prev
                );
            }
        } catch (err) {
            console.error('Failed to unfollow user', err);
            throw err;
        } finally {
            setFollowLoadingMap(prev => ({ ...prev, [userId]: false }));
        }
    };

    const hasItemsRef = useRef(false);
    hasItemsRef.current = items.length > 0;

    const handleDismissItem = useCallback((itemId: string) => {
        dismissEditorialId(itemId);
        setItems(prev => prev.filter(it => it.id !== itemId));
    }, []);

    const fetchFeed = useCallback(async (pageNum: number) => {
        if (!pageNum) return;

        const isSilentFirstPageRefresh = pageNum === 1 && hasItemsRef.current;
        if (pageNum === 1) {
            if (!isSilentFirstPageRefresh) setLoading(true);
            setError(null);
        } else {
            setLoading(true);
        }

        try {
            const res = await feedApi.getFeed(pageNum);
            const activeDismissed = getDismissedEditorialIds();
            const visibleItems = res.items.filter(it => !activeDismissed.has(it.id));

            if (pageNum === 1) {
                setItems(visibleItems);
                setInitialLoading(false);
            } else {
                setItems(prev => {
                    // Deduplicate
                    const newItems = visibleItems.filter(newItem =>
                        !prev.some(existing => existing.id === newItem.id)
                    );
                    return [...prev, ...newItems];
                });
            }

            setHasMore(res.hasMore);
            setNextPage(res.nextPage);
        } catch (err: any) {
            console.error('Failed to load feed', err);
            if (!isSilentFirstPageRefresh) {
                setError('Unable to load your feed at the moment.');
            }
            setInitialLoading(false);
        } finally {
            setLoading(false);
        }
    }, []);

    const { observerTarget } = useInfiniteScroll({
        onLoadMore: () => nextPage && fetchFeed(nextPage),
        hasMore,
        isLoading: loading || initialLoading,
        enabled: isOnline && !error,
    });

    useEffect(() => {
        if (isOnline) {
            fetchFeed(1);
        }
    }, [isOnline]); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => {
        const handleFeedInvalidation = () => {
            feedApi.invalidateFeedCache();
            fetchFeed(1);
        };
        window.addEventListener('watchhive:entry-created', handleFeedInvalidation);
        window.addEventListener('watchhive:preferences-updated', handleFeedInvalidation);
        return () => {
            window.removeEventListener('watchhive:entry-created', handleFeedInvalidation);
            window.removeEventListener('watchhive:preferences-updated', handleFeedInvalidation);
        };
    }, [fetchFeed]);

    // Handle offline
    if (!isOnline && items.length === 0) {
        return (
            <div className="feed-page pt-20">
                <div className="container">
                    <ErrorState
                        message="You are offline. Please check your internet connection."
                        illustration={<span style={{ fontSize: '3rem' }}>📡</span>}
                        onRetry={() => window.location.reload()}
                    />
                </div>
            </div>
        );
    }

    return (
        <PageLayout maxWidth="none" className="w-full px-0 sm:px-4 md:px-12">
            <div className="feed-page-layout flex flex-row gap-8 items-start justify-between w-full">
                {/* Main Feed Content Area - Centered in the remaining space */}
                <div className="flex-1 flex justify-center min-w-0">
                    <div className="w-full max-w-[680px] flex flex-col gap-6">
                        {/* One-Time Start-of-App Year-End Review Banner */}
                        {showYearReviewBanner && (
                            <YearReviewAnnouncementBanner
                                year={reviewYear}
                                onOpen={handleOpenYearReviewFromBanner}
                                onDismiss={persistYearReviewBannerDismissal}
                            />
                        )}

                        {/* SmartSuggest Hero Spark Card */}
                        <SmartSuggestHeroCard />

                        {/* Diversify Hive Feed & Suggested Friends for new users with 0 following (keep open during session until dismissed) */}
                        {!isFriendsBannerDismissed && user?.id && (followStats === null || followStats.followingCount === 0 || hadZeroFollowingOnLoad) && suggestedUsers.length > 0 && (
                            <FeedAddFriendsCard
                                suggestedUsers={suggestedUsers}
                                onFollow={handleFollow}
                                onUnfollow={handleUnfollow}
                                onDismiss={handleDismissFriendsBanner}
                            />
                        )}

                        {/* Error State */}
                        {error && (
                            <ErrorState
                                message={error}
                                onRetry={() => fetchFeed(1)}
                            />
                        )}

                        {/* Feed Items */}
                        {items.length > 0 ? (
                            items.map((item) => (
                                <FeedCard
                                    key={`${item.type}-${item.id}`}
                                    item={item}
                                    onDismiss={item.type !== 'ENTRY' ? handleDismissItem : undefined}
                                />
                            ))
                        ) : !loading && !initialLoading && !error ? (
                            <EmptyState
                                title="Start Your Watch Journey"
                                message="Your feed is quiet right now. Log your first movie or show to begin tracking your taste, or discover friends to build your swarm!"
                                icon={<span className="material-symbols-outlined text-4xl text-primary">movie</span>}
                                actionLabel="Log Your First Watch 🎬"
                                onAction={() => window.dispatchEvent(new CustomEvent('watchhive:open-quick-add', { detail: { action: 'log' } }))}
                                secondaryActionLabel="Discover People"
                                onSecondaryAction={() => window.location.href = '/watch-hive/search'}
                            />
                        ) : null}

                        {/* Skeletons */}
                        {(loading || initialLoading) && (
                            <>
                                <FeedCardSkeleton />
                                <FeedCardSkeleton />
                            </>
                        )}

                        {/* Infinite Scroll Anchor */}
                        <div ref={observerTarget} style={{ height: '20px', margin: '20px 0' }} />
                    </div>
                </div>

                {/* Right Sidebar Widgets */}
                <aside className="feed-right-sidebar">
                    <div className="flex flex-col gap-6 sticky top-[90px] w-[320px] max-h-[calc(100vh-110px)] overflow-y-auto no-scrollbar pr-1 overscroll-contain">
                        {/* Trending Section */}
                        <section className="widget-section">
                            <div className="widget-header">
                                <h3>
                                    <span className="material-symbols-outlined text-primary leading-none">trending_up</span>
                                    Trending in Hive
                                </h3>
                            </div>
                            <div className="widget-content">
                                {loadingTrending ? (
                                    <TrendingWidgetSkeleton />
                                ) : trendingItems.length > 0 ? (
                                    trendingItems.map((item, index) => (
                                        <div className="trending-item" key={index}>
                                            <p className="trending-context">{item.context || 'Trending'}</p>
                                            <p className="trending-title">{item.title}</p>
                                            <p className="trending-stats">{(item.buzzes || 0).toLocaleString()} Buzzes</p>
                                        </div>
                                    ))
                                ) : (
                                    <p className="text-sm text-slate-400">No trending topics right now.</p>
                                )}
                            </div>
                        </section>

                        {/* Suggestions Section */}
                        <section className="widget-section">
                            <div className="widget-header flex items-center justify-between">
                                <h3>
                                    <span className="material-symbols-outlined text-primary leading-none">group_add</span>
                                    Who to Follow
                                </h3>
                                <button
                                    type="button"
                                    onClick={() => fetchSuggestedUsers(true)}
                                    disabled={loadingSuggestions}
                                    title="Refresh suggestions"
                                    className="text-xs font-bold text-slate-400 hover:text-[#ffb700] disabled:opacity-50 transition-colors flex items-center gap-1 cursor-pointer"
                                >
                                    <span className={`material-symbols-outlined text-sm ${loadingSuggestions ? 'animate-spin' : ''}`}>refresh</span>
                                </button>
                            </div>
                            <div className="widget-content widget-content--scrollable">
                                {loadingSuggestions ? (
                                    <SuggestionWidgetSkeleton />
                                ) : suggestedUsers.length > 0 ? (
                                    suggestedUsers.map(suggestedUser => {
                                        const isBusy = !!followLoadingMap[suggestedUser.id];
                                        const isFollowing = !!suggestedUser.isFollowing;
                                        const isRequested = !!suggestedUser.isRequested;
                                        return (
                                            <div className="suggestion-item" key={suggestedUser.id}>
                                                <div
                                                    className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer group"
                                                    onClick={() => navigate(`/watch-hive/profile/${suggestedUser.id}`)}
                                                >
                                                    <Avatar src={suggestedUser.profilePictureUrl || null} name={suggestedUser.displayName || suggestedUser.username} size="sm" />
                                                    <div className="suggestion-info">
                                                        <p className="suggestion-name group-hover:text-amber-700 transition-colors">
                                                            {suggestedUser.displayName || suggestedUser.username}
                                                        </p>
                                                        <p className="suggestion-role text-xs text-[#2D2926]/40 line-clamp-1">
                                                            {suggestedUser.bio || 'Movie Fan'}
                                                        </p>
                                                    </div>
                                                </div>
                                                <button
                                                    type="button"
                                                    disabled={isBusy}
                                                    onMouseEnter={() => setHoveredRequestedUserId(suggestedUser.id)}
                                                    onMouseLeave={() => setHoveredRequestedUserId(null)}
                                                    onClick={() => (isFollowing || isRequested) ? handleUnfollow(suggestedUser.id).catch(() => {}) : handleFollow(suggestedUser.id).catch(() => {})}
                                                    className={
                                                        isFollowing
                                                            ? 'px-3 py-1.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer shrink-0'
                                                            : isRequested
                                                            ? 'px-3 py-1.5 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-rose-50 hover:text-rose-700 transition-colors cursor-pointer shrink-0'
                                                            : 'btn-follow shrink-0 disabled:opacity-50'
                                                    }
                                                >
                                                    {isBusy
                                                        ? '...'
                                                        : isFollowing
                                                        ? 'Following'
                                                        : isRequested
                                                        ? (hoveredRequestedUserId === suggestedUser.id ? 'Cancel ✕' : 'Requested 🔒')
                                                        : 'Follow'}
                                                </button>
                                            </div>
                                        );
                                    })
                                ) : (
                                    <p className="text-sm text-[#2D2926]/50">No suggestions right now.</p>
                                )}
                            </div>
                            {suggestedUsers.length > 0 && (
                                <Link 
                                    to="/watch-hive/search?tab=people"
                                    className="text-xs font-bold text-[#ffb700] hover:text-amber-600 flex items-center justify-center gap-1 pt-3 mt-2 border-t border-amber-500/10 transition-colors"
                                >
                                    <span>Discover more cinephiles</span>
                                    <span className="material-symbols-outlined text-[15px]">arrow_forward</span>
                                </Link>
                            )}
                        </section>
                    </div>
                </aside>
            </div>
        </PageLayout>
    );
};

export default FeedPage;
