import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { User } from '../types/user.types';
import userService from '../services/userService';
import followsService from '../services/follows.service';
import EntryList from '../components/entries/EntryList';
import { FollowListModal } from '../components/profile/FollowListModal';
import { useAuth, useUI } from '../contexts';
import { SuggestMovieModal } from '../components/suggestions/SuggestMovieModal';
import { ProfileSkeleton } from '../components/common/Skeleton';
import { listsApi, ListItem, List } from '../services/lists.service';
import { WatchlistGrid } from '../components/profile/WatchlistGrid';
import { motion } from 'framer-motion';
import { PageLayout } from '../components/layout';
import { formatUserFriendlyError } from '../utils/errorHandler';
import { resolveAvatarUrl } from '../components/common/Avatar';
import { AvatarLightboxModal, BadgeModal, StreakBadge, RankingsSkeleton } from '../components/common';
import { ShareRankingModal } from '../components/stacks/ShareRankingModal';
import { SITE_ORIGIN, useSeoMeta } from '../utils/seo';

export const UserProfilePage: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const [searchParams, setSearchParams] = useSearchParams();
    const tabFromUrl = searchParams.get('tab') as 'entries' | 'watching' | 'watchlist' | 'rankings' | null;
    const stackIdFromUrl = searchParams.get('stackId');

    const { user: currentUser } = useAuth();
    const { setPageTitle, setPageIcon } = useUI();
    const navigate = useNavigate();

    const [profileUser, setProfileUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [modalConfig, setModalConfig] = useState<{ isOpen: boolean; type: 'followers' | 'following' }>({ isOpen: false, type: 'followers' });

    const [activeTab, setActiveTabState] = useState<'entries' | 'watching' | 'watchlist' | 'rankings'>(
        tabFromUrl && ['entries', 'watching', 'watchlist', 'rankings'].includes(tabFromUrl) ? tabFromUrl : 'entries'
    );

    const setActiveTab = (tab: 'entries' | 'watching' | 'watchlist' | 'rankings') => {
        setActiveTabState(tab);
        setSearchParams({ tab }, { replace: true });
    };

    // Keep active tab state in sync with URL search params (e.g. when navigating back)
    useEffect(() => {
        if (tabFromUrl && ['entries', 'watching', 'watchlist', 'rankings'].includes(tabFromUrl)) {
            setActiveTabState(tabFromUrl);
        }
    }, [tabFromUrl]);

    const [isSuggestModalOpen, setIsSuggestModalOpen] = useState(false);
    const [isBadgeModalOpen, setIsBadgeModalOpen] = useState(false);
    const [isHoveredRequested, setIsHoveredRequested] = useState(false);
    const [isHoveredFollowing, setIsHoveredFollowing] = useState(false);

    // Dynamic data for tabs
    const [watchlistItems, setWatchlistItems] = useState<ListItem[] | null>(null);
    const [isWatchlistLoading, setIsWatchlistLoading] = useState(false);

    const [userRankings, setUserRankings] = useState<List[] | null>(null);
    const [isRankingsLoading, setIsRankingsLoading] = useState(false);
    const [shareStackTarget, setShareStackTarget] = useState<List | null>(null);
    const [avatarError, setAvatarError] = useState(false);
    const [isAvatarModalOpen, setIsAvatarModalOpen] = useState(false);

    const isProfilePrivate = Boolean(profileUser?.isPrivate || (profileUser?.privacyLevel && profileUser.privacyLevel !== 'PUBLIC'));
    const profileLabel = profileUser
        ? profileUser.displayName
            ? `${profileUser.displayName} (@${profileUser.username})`
            : `@${profileUser.username}`
        : 'Watcher Profile';

    useSeoMeta(
        profileUser
            ? {
                  title: isProfilePrivate
                      ? 'Watcher Profile — WatchersHive'
                      : `${profileLabel} — Cinema Profile & Rankings | WatchersHive`,
                  description: isProfilePrivate
                      ? 'Connect with fellow movie, series, anime, and K-drama watchers on WatchersHive.'
                      : profileUser.bio?.trim() ||
                        `Explore ${profileLabel}'s watched movies, TV series, ratings, and ranked stacks on WatchersHive.`,
                  canonicalPath: `/watch-hive/profile/${encodeURIComponent(profileUser.username)}`,
                  image: isProfilePrivate ? undefined : resolveAvatarUrl(profileUser.profilePictureUrl) || undefined,
                  imageAlt: isProfilePrivate ? 'WatchersHive' : `${profileLabel} on WatchersHive`,
                  ogType: 'profile',
                  noindex: isProfilePrivate,
                  jsonLd: isProfilePrivate
                      ? undefined
                      : {
                            '@context': 'https://schema.org',
                            '@type': 'ProfilePage',
                            url: `${SITE_ORIGIN}/watch-hive/profile/${encodeURIComponent(profileUser.username)}`,
                            name: `${profileLabel} on WatchersHive`,
                            mainEntity: {
                                '@type': 'Person',
                                name: profileUser.displayName || profileUser.username,
                                alternateName: `@${profileUser.username}`,
                            },
                        },
              }
            : null,
        [profileUser, isProfilePrivate, profileLabel]
    );

    useEffect(() => {
        setAvatarError(false);
        if (!id) return;
        const isPreview = searchParams.get('preview') === 'true' || searchParams.get('view') === 'public';
        if (currentUser && (id === currentUser.id || id.toLowerCase() === currentUser.username?.toLowerCase()) && !isPreview) {
            navigate('/watch-hive/profile');
            return;
        }

        const fetchUser = async (showLoading = true) => {
            if (showLoading) setLoading(true);
            setError(null);
            try {
                const data = await userService.getUser(id);
                setProfileUser(data);
                setPageTitle(data.displayName || data.username);
                setPageIcon('person');
            } catch (err) {
                console.error('Failed to load user profile:', err);
                setError(formatUserFriendlyError(err, {
                    resourceType: 'profile',
                    defaultMessage: 'This user profile could not be found.'
                }));
            } finally {
                if (showLoading) setLoading(false);
            }
        };

        fetchUser();
    }, [id, currentUser, navigate, searchParams, setPageTitle, setPageIcon]);

    // Select first enabled tab automatically if no tab in URL
    useEffect(() => {
        if (profileUser) {
            const availableTabs = [
                { id: 'entries', show: profileUser.showWatchEntries },
                { id: 'watching', show: profileUser.showCurrentlyWatching },
                { id: 'watchlist', show: profileUser.showWatchlist },
                { id: 'rankings', show: profileUser.showRankings !== false }
            ].filter(t => t.show || (currentUser && currentUser.id === profileUser.id));

            if (!tabFromUrl && availableTabs.length > 0 && !availableTabs.some(t => t.id === activeTab)) {
                setActiveTab(availableTabs[0].id as any);
            }
        }
    }, [profileUser, currentUser, tabFromUrl, activeTab]);

    // Fetch watchlist if active
    useEffect(() => {
        const targetUserId = profileUser?.id || id;
        if (activeTab === 'watchlist' && targetUserId && watchlistItems === null) {
            const fetchWatchlist = async () => {
                setIsWatchlistLoading(true);
                try {
                    const data = await listsApi.getUserWatchlist(targetUserId);
                    setWatchlistItems(data.items || []);
                } catch (err) {
                    console.error('Failed to fetch user watchlist', err);
                    setWatchlistItems([]);
                } finally {
                    setIsWatchlistLoading(false);
                }
            };
            fetchWatchlist();
        }
    }, [activeTab, id, profileUser?.id, watchlistItems]);

    // Fetch user rankings if active
    useEffect(() => {
        const targetUserId = profileUser?.id || id;
        if (activeTab === 'rankings' && targetUserId && userRankings === null) {
            const fetchRankings = async () => {
                setIsRankingsLoading(true);
                try {
                    const data = await listsApi.getUserRankings(targetUserId);
                    setUserRankings(data || []);
                } catch (err) {
                    console.error('Failed to fetch user rankings', err);
                    setUserRankings([]);
                } finally {
                    setIsRankingsLoading(false);
                }
            };
            fetchRankings();
        }
    }, [activeTab, id, profileUser?.id, userRankings]);

    // Scroll to shared stack card when deep-linked via ?tab=rankings&stackId=...
    useEffect(() => {
        if (activeTab === 'rankings' && stackIdFromUrl && userRankings && userRankings.length > 0) {
            const el = document.getElementById(`ranking-stack-${stackIdFromUrl}`);
            if (el) {
                setTimeout(() => {
                    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }, 150);
            }
        }
    }, [activeTab, stackIdFromUrl, userRankings]);

    const handleFollowToggle = async () => {
        if (!profileUser) return;

        const originalFollowing = profileUser.isFollowing;
        const originalRequested = profileUser.isRequested;

        let nextFollowing = originalFollowing;
        let nextRequested = originalRequested;

        if (originalFollowing) {
            nextFollowing = false;
            nextRequested = false;
        } else if (originalRequested) {
            nextFollowing = false;
            nextRequested = false;
        } else {
            const isPrivateAccount = profileUser.privacyLevel === 'FOLLOWERS_ONLY' ||
                profileUser.privacyLevel === 'PRIVATE' ||
                profileUser.isPrivate;
            if (isPrivateAccount) {
                nextRequested = true;
            } else {
                nextFollowing = true;
            }
        }

        setProfileUser(prev => prev ? ({ ...prev, isFollowing: nextFollowing, isRequested: nextRequested }) : null);

        try {
            if (originalFollowing || originalRequested) {
                await userService.unfollowUser(profileUser.id);
            } else {
                await userService.followUser(profileUser.id);
            }
            // Re-fetch full user data to update stats and tabs immediately
            const updatedData = await userService.getUser(profileUser.id);
            setProfileUser(updatedData);
        } catch (err) {
            // Revert on error
            setProfileUser(prev => prev ? ({ ...prev, isFollowing: originalFollowing, isRequested: originalRequested }) : null);
            console.error('Failed to toggle follow');
        }
    };

    const handleAcceptRequest = async () => {
        if (!profileUser || !profileUser.incomingRequestId) return;
        try {
            await followsService.acceptRequest(profileUser.incomingRequestId);
            const updatedData = await userService.getUser(profileUser.id);
            setProfileUser(updatedData);
        } catch (err) {
            console.error('Failed to accept request', err);
        }
    };

    const handleRejectRequest = async () => {
        if (!profileUser || !profileUser.incomingRequestId) return;
        try {
            await followsService.rejectRequest(profileUser.incomingRequestId);
            const updatedData = await userService.getUser(profileUser.id);
            setProfileUser(updatedData);
        } catch (err) {
            console.error('Failed to reject request', err);
        }
    };

    if (loading) return <PageLayout><ProfileSkeleton /></PageLayout>;

    if (error || !profileUser) return (
        <PageLayout>
            <div className="flex-1 flex flex-col items-center justify-center py-20 font-display">
                <div className="bg-white border border-[#2D2926]/10 shadow-sm rounded-3xl p-8 max-w-md text-center">
                    <div className="text-4xl mb-4">⚠️</div>
                    <h3 className="text-xl font-bold text-[#2D2926] mb-2">Something went wrong</h3>
                    <p className="text-[#2D2926]/60 mb-6">{error || 'This user profile could not be loaded.'}</p>
                    <div className="flex items-center justify-center gap-3">
                        <button 
                            onClick={() => {
                                if (!id) return;
                                setLoading(true);
                                setError(null);
                                userService.getUser(id)
                                    .then(data => {
                                        setProfileUser(data);
                                        setPageTitle(data.displayName || data.username);
                                        setPageIcon('person');
                                    })
                                    .catch(err => {
                                        setError(formatUserFriendlyError(err, {
                                            resourceType: 'profile',
                                            defaultMessage: 'This user profile could not be found.'
                                        }));
                                    })
                                    .finally(() => setLoading(false));
                            }} 
                            className="px-6 py-2.5 bg-[#ffb700] hover:bg-[#ffaa00] text-[#2D2926] font-bold rounded-xl transition-all shadow-sm cursor-pointer"
                        >
                            Try Again
                        </button>
                        <button 
                            onClick={() => navigate(currentUser ? '/watch-hive/feed' : '/watch-hive')} 
                            className="px-6 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl transition-all cursor-pointer"
                        >
                            {currentUser ? 'Back to Feed' : 'Go Home'}
                        </button>
                    </div>
                </div>
            </div>
        </PageLayout>
    );

    const privacyLevel = profileUser.privacyLevel || (profileUser.isPrivate ? 'FOLLOWERS_ONLY' : 'PUBLIC');
    const isOwner = currentUser?.id === profileUser.id;
    const isFollower = profileUser.isFollowing;
    const isRequested = profileUser.isRequested;

    let canViewEntries = false;
    if (isOwner) {
        canViewEntries = true;
    } else if (isRequested) {
        canViewEntries = false;
    } else if (privacyLevel === 'PUBLIC') {
        canViewEntries = true;
    } else if (privacyLevel === 'FOLLOWERS_ONLY' && isFollower) {
        canViewEntries = true;
    }

    return (
        <PageLayout maxWidth="5xl">
            <div className="flex flex-col gap-8 pb-12">
                {/* Guest Banner if unauthenticated */}
                {!currentUser && (
                    <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <span className="material-symbols-outlined text-2xl text-amber-600">movie</span>
                            <div>
                                <p className="text-sm font-bold text-[#2D2926]">
                                    You're viewing @{profileUser.username}'s public profile on WatchersHive
                                </p>
                                <p className="text-xs text-[#2D2926]/70">
                                    Join WatchersHive to track movies, write reviews, and share recommendations with friends.
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
                            <button
                                onClick={() => navigate(`/watch-hive/signup?ref=${encodeURIComponent(profileUser.username)}`)}
                                className="flex-1 sm:flex-initial px-4 py-2 bg-[#ffb700] hover:bg-[#ffaa00] text-[#2D2926] font-bold text-xs rounded-xl shadow-xs transition-all cursor-pointer whitespace-nowrap"
                            >
                                Join Free
                            </button>
                            <button
                                onClick={() => navigate(`/watch-hive/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`)}
                                className="flex-1 sm:flex-initial px-4 py-2 bg-white border border-slate-200 text-slate-700 font-bold text-xs rounded-xl hover:bg-slate-50 transition-all cursor-pointer whitespace-nowrap"
                            >
                                Log In
                            </button>
                        </div>
                    </div>
                )}

                {/* Profile Hero */}
                <div className="relative rounded-[32px] border border-black/5 bg-white shadow-sm p-6 md:p-8 lg:p-10 animate-slide-up">
                    <div className="absolute top-0 right-0 p-4 sm:p-6">
                        <div className="flex items-center gap-2 bg-[#ffb700]/10 text-[#ffb700] px-4 py-1.5 rounded-full border border-[#ffb700]/30 hidden sm:flex shadow-2xs">
                            <span className="material-symbols-outlined text-sm font-black text-[#ffb700]">stars</span>
                            <span className="text-[10px] font-black uppercase tracking-widest">Soul Persona</span>
                        </div>
                    </div>
                    <div className="flex flex-col md:flex-row items-center md:items-start lg:items-center justify-between gap-6 lg:gap-8 pt-2 sm:pt-4 md:pt-2">
                        <div
                            className="relative group cursor-pointer shrink-0"
                            onClick={() => setIsAvatarModalOpen(true)}
                            title="Click to view full picture"
                        >
                            <div className="absolute -inset-2 bg-[#ffb700]/20 rounded-full blur-xl opacity-30 group-hover:opacity-50 transition-opacity"></div>
                            <div className="relative p-1 bg-gradient-to-br from-[#ffb700] via-[#ffaa00] to-transparent rounded-full shadow-lg transition-transform group-hover:scale-105 duration-300">
                                <div className="bg-white rounded-full p-1 relative overflow-hidden">
                                    {resolveAvatarUrl(profileUser.profilePictureUrl) && !avatarError ? (
                                        <img
                                            className="w-32 h-32 md:w-40 md:h-40 rounded-full object-cover"
                                            src={resolveAvatarUrl(profileUser.profilePictureUrl)!}
                                            alt={profileUser.displayName || profileUser.username}
                                            onError={() => setAvatarError(true)}
                                        />
                                    ) : (
                                        <div className="w-32 h-32 md:w-40 md:h-40 rounded-full bg-slate-50 flex items-center justify-center text-slate-300">
                                            <span className="material-symbols-outlined text-5xl">person</span>
                                        </div>
                                    )}
                                    <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 rounded-full flex flex-col items-center justify-center transition-opacity">
                                        <span className="material-symbols-outlined text-white text-2xl drop-shadow">zoom_in</span>
                                        <span className="text-[10px] font-black text-white uppercase tracking-wider mt-0.5">View</span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="flex-1 min-w-0 text-center md:text-left space-y-4">
                            <div>
                                <h1 className="text-3xl font-black text-[#2D2926] tracking-tighter leading-none mb-1">
                                    {profileUser.displayName || profileUser.username}
                                </h1>
                                <div className="flex items-center gap-2 mt-1.5 flex-wrap justify-center md:justify-start">
                                    <p className="text-[#ffb700] font-black text-sm uppercase tracking-widest mb-0">@{profileUser.username}</p>
                                    <span className="text-slate-300">•</span>
                                    <span className="text-[11px] font-black bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">
                                        LVL {profileUser.level || 1} · {profileUser.xp || 0} XP
                                    </span>
                                    {profileUser.watchStreak && profileUser.watchStreak > 0 ? (
                                        <StreakBadge streak={profileUser.watchStreak} onClick={() => setIsBadgeModalOpen(true)} />
                                    ) : null}
                                    <button
                                        type="button"
                                        onClick={() => setIsBadgeModalOpen(true)}
                                        className="inline-flex items-center gap-1 text-[11px] font-bold bg-[#ffb700]/15 hover:bg-[#ffb700]/25 text-[#92400e] px-2 py-0.5 rounded-md transition-colors cursor-pointer"
                                        title="View Honey Level Badges"
                                    >
                                        <span className="material-symbols-outlined text-[13px]">military_tech</span>
                                        <span>{(profileUser.badges || []).length} Badges</span>
                                    </button>
                                </div>
                            </div>
                            <p className="text-slate-500 font-medium max-w-lg leading-relaxed">
                                {profileUser.bio || "Building a hive of visual experiences. Passionate about storytelling and cinema."}
                            </p>

                            {canViewEntries && profileUser._count && (
                                <div className="flex flex-wrap justify-center md:justify-start gap-4 pt-2">
                                    {[
                                        { label: 'Watches', count: profileUser._count.entries || 0, icon: 'movie' },
                                        { label: 'Followers', count: profileUser._count.followers, icon: 'group', onClick: () => setModalConfig({ isOpen: true, type: 'followers' }) },
                                        { label: 'Following', count: profileUser._count.following, icon: 'person_add', onClick: () => setModalConfig({ isOpen: true, type: 'following' }) }
                                    ].map((stat, i) => (
                                        <div
                                            key={i}
                                            className={`bg-slate-50 border border-slate-100 px-5 py-3 rounded-2xl text-center min-w-[100px] transition-all ${stat.onClick ? 'cursor-pointer hover:bg-slate-100' : ''}`}
                                            onClick={stat.onClick}
                                        >
                                            <p className="text-2xl font-black text-[#2D2926] leading-none mb-1">{stat.count}</p>
                                            <p className="text-[9px] uppercase font-black tracking-widest text-slate-400">{stat.label}</p>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="flex flex-col gap-2.5 w-full md:w-auto md:min-w-[240px] lg:min-w-[280px] shrink-0 mt-4 md:mt-0">
                            {isOwner ? (
                                <div className="flex flex-col gap-2 w-full">
                                    <div className="text-[10px] font-black text-center uppercase tracking-wider text-amber-700 bg-amber-500/10 border border-amber-500/20 py-2.5 px-3 rounded-xl flex items-center justify-center gap-1.5 shadow-xs whitespace-nowrap">
                                        <span className="material-symbols-outlined text-sm text-amber-600">visibility</span>
                                        <span>Your Public View</span>
                                    </div>
                                    <button
                                        onClick={() => navigate('/watch-hive/profile')}
                                        className="w-full font-bold py-2.5 px-4 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition-all text-xs flex items-center justify-center gap-1.5 shadow-xs cursor-pointer whitespace-nowrap"
                                    >
                                        <span className="material-symbols-outlined text-sm">edit</span>
                                        <span>Back to Edit Profile</span>
                                    </button>
                                </div>
                            ) : profileUser.isIncomingRequest ? (
                                <div className="flex flex-col gap-2 w-full">
                                    <p className="text-[10px] font-black text-center uppercase tracking-[0.15em] text-[#ffb700] bg-[#ffb700]/5 border border-[#ffb700]/15 py-2 px-3 rounded-xl">
                                        Wants to Follow You
                                    </p>
                                    <div className="grid grid-cols-2 gap-2 w-full">
                                        <button
                                            onClick={handleAcceptRequest}
                                            className="w-full font-black py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-[10px] uppercase tracking-[0.12em] shadow-md shadow-emerald-500/10 active:scale-95 hover:-translate-y-0.5 transition-all duration-200 flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                                        >
                                            <span className="material-symbols-outlined text-[15px] font-bold">check</span>
                                            <span>Accept</span>
                                        </button>
                                        <button
                                            onClick={handleRejectRequest}
                                            className="w-full font-black py-2.5 px-3 rounded-xl bg-rose-50 hover:bg-rose-500 hover:text-white border border-rose-100 hover:border-rose-500 text-rose-500 text-[10px] uppercase tracking-[0.12em] active:scale-95 hover:-translate-y-0.5 transition-all duration-200 flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                                        >
                                            <span className="material-symbols-outlined text-[15px] font-bold">close</span>
                                            <span>Decline</span>
                                        </button>
                                    </div>
                                    <div className={`grid ${!isOwner && canViewEntries ? 'grid-cols-2' : 'grid-cols-1'} gap-2 w-full`}>
                                        <button
                                            onClick={() => setIsSuggestModalOpen(true)}
                                            title={profileUser.isFollower === false ? `@${profileUser.username} must follow you to receive suggestions` : 'Suggest a title to this user'}
                                            className="w-full font-black py-2.5 px-3 rounded-xl bg-white border border-black/5 text-[#2D2926] hover:bg-[#ffb700]/10 hover:border-[#ffb700]/30 hover:text-[#ffb700] hover:-translate-y-0.5 active:scale-95 transition-all duration-200 text-[10px] uppercase tracking-[0.12em] shadow-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                                        >
                                            <span className="material-symbols-outlined text-[15px] text-[#ffb700]">auto_awesome</span>
                                            <span>Suggest</span>
                                        </button>
                                        {!isOwner && canViewEntries && (
                                            <button
                                                onClick={() => navigate(`/watch-hive/compare/${profileUser.id}`, {
                                                    state: { from: location.pathname + location.search }
                                                })}
                                                className="w-full font-black py-2.5 px-3 rounded-xl bg-white border border-[#ffb700]/40 text-[#2D2926] hover:bg-[#ffb700]/10 hover:border-[#ffb700] hover:text-[#ffb700] hover:-translate-y-0.5 active:scale-95 transition-all duration-200 text-[10px] uppercase tracking-[0.12em] shadow-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                                                title="Compare Watch Histories"
                                            >
                                                <span className="material-symbols-outlined text-[15px] text-[#ffb700]">compare_arrows</span>
                                                <span>Compare</span>
                                            </button>
                                        )}
                                    </div>
                                </div>
                            ) : (
                                <div className="flex flex-col gap-2 w-full">
                                    <button
                                        onClick={currentUser ? handleFollowToggle : () => navigate(`/watch-hive/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`)}
                                        onMouseEnter={() => {
                                            if (profileUser.isFollowing) setIsHoveredFollowing(true);
                                            if (profileUser.isRequested) setIsHoveredRequested(true);
                                        }}
                                        onMouseLeave={() => {
                                            setIsHoveredFollowing(false);
                                            setIsHoveredRequested(false);
                                        }}
                                        className={`w-full font-black py-3 px-4 rounded-xl transition-all duration-200 text-[10px] uppercase tracking-[0.14em] shadow-sm hover:-translate-y-0.5 active:scale-95 flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap ${profileUser.isFollowing
                                            ? 'bg-slate-100 text-slate-700 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 border border-slate-200'
                                            : profileUser.isRequested
                                                ? 'bg-amber-50 text-amber-600 hover:bg-rose-50 hover:text-rose-600 border border-amber-200 shadow-amber-100/50'
                                                : 'bg-[#ffb700] text-[#2D2926] shadow-md shadow-[#ffb700]/20 hover:brightness-105'
                                            }`}
                                    >
                                        {profileUser.isFollowing ? (
                                            isHoveredFollowing ? (
                                                <>
                                                    <span className="material-symbols-outlined text-[16px]">person_remove</span>
                                                    <span>Unfollow</span>
                                                </>
                                            ) : (
                                                <>
                                                    <span className="material-symbols-outlined text-[16px] text-emerald-600">check</span>
                                                    <span>Following</span>
                                                </>
                                            )
                                        ) : profileUser.isRequested ? (
                                            isHoveredRequested ? (
                                                <>
                                                    <span className="material-symbols-outlined text-[16px]">cancel</span>
                                                    <span>Cancel Request</span>
                                                </>
                                            ) : (
                                                <>
                                                    <span className="material-symbols-outlined text-[16px]">lock</span>
                                                    <span>Requested</span>
                                                </>
                                            )
                                        ) : (
                                            <>
                                                <span className="material-symbols-outlined text-[16px]">person_add</span>
                                                <span>Follow</span>
                                            </>
                                        )}
                                    </button>

                                    <div className={`grid ${!isOwner && canViewEntries ? 'grid-cols-2' : 'grid-cols-1'} gap-2 w-full`}>
                                        <button
                                            onClick={currentUser ? () => setIsSuggestModalOpen(true) : () => navigate(`/watch-hive/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`)}
                                            title={profileUser.isFollower === false ? `@${profileUser.username} must follow you to receive suggestions` : 'Suggest a title to this user'}
                                            className="w-full font-black py-2.5 px-3 rounded-xl bg-white border border-black/5 text-[#2D2926] hover:bg-[#ffb700]/10 hover:border-[#ffb700]/30 hover:text-[#ffb700] hover:-translate-y-0.5 active:scale-95 transition-all duration-200 text-[10px] uppercase tracking-[0.12em] shadow-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                                        >
                                            <span className="material-symbols-outlined text-[15px] text-[#ffb700]">auto_awesome</span>
                                            <span>Suggest</span>
                                        </button>
                                        {!isOwner && canViewEntries && (
                                            <button
                                                onClick={() => navigate(`/watch-hive/compare/${profileUser.id}`, {
                                                    state: { from: window.location.pathname + window.location.search }
                                                })}
                                                className="w-full font-black py-2.5 px-3 rounded-xl bg-white border border-[#ffb700]/40 text-[#2D2926] hover:bg-[#ffb700]/10 hover:border-[#ffb700] hover:text-[#ffb700] hover:-translate-y-0.5 active:scale-95 transition-all duration-200 text-[10px] uppercase tracking-[0.12em] shadow-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                                                title="Compare Watch Histories"
                                            >
                                                <span className="material-symbols-outlined text-[15px] text-[#ffb700]">compare_arrows</span>
                                                <span>Compare</span>
                                            </button>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Navigation Tabs */}
                {canViewEntries && (
                    <div className="flex border-b border-black/5 gap-3 sm:gap-8 overflow-x-auto no-scrollbar scroll-smooth overscroll-x-contain pb-px">
                        {[
                            { id: 'entries', label: 'Entries', show: profileUser.showWatchEntries },
                            { id: 'watching', label: 'Watching', show: profileUser.showCurrentlyWatching },
                            { id: 'watchlist', label: 'Watchlist', show: profileUser.showWatchlist },
                            { id: 'rankings', label: 'Rankings Stacks', show: profileUser.showRankings !== false }
                        ].filter(t => t.show || (currentUser && currentUser.id === profileUser.id)).map(tab => (
                            <button
                                key={tab.id}
                                onClick={() => setActiveTab(tab.id as any)}
                                className={`pb-3 pt-1 px-3 sm:px-2 font-black text-[11px] sm:text-xs uppercase tracking-wider whitespace-nowrap relative shrink-0 transition-all cursor-pointer ${
                                    activeTab === tab.id ? 'text-[#2D2926]' : 'text-slate-400 hover:text-slate-600'
                                }`}
                            >
                                {tab.label}
                                {activeTab === tab.id && (
                                    <motion.div layoutId="tabUnderline" className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-[#ffb700] rounded-full shadow-xs" />
                                )}
                            </button>
                        ))}
                    </div>
                )}


                {/* Tab Container */}
                <section className="flex flex-col gap-6">
                    {canViewEntries ? (
                        <div className="animate-in fade-in duration-500 slide-in-from-bottom-2">
                            {activeTab === 'entries' && (
                                <>
                                    <div className="flex items-center gap-3 mb-6">
                                        <div className="w-8 h-8 rounded-lg bg-[#ffb700]/10 flex items-center justify-center text-[#ffb700]">
                                            <span className="material-symbols-outlined text-lg">history</span>
                                        </div>
                                        <h3 className="text-xl font-black text-[#2D2926] tracking-tight">Recent Activity</h3>
                                    </div>
                                    <EntryList filters={{ userId: profileUser.id }} readOnly />
                                </>
                            )}
                            {activeTab === 'watching' && (
                                <>
                                    <div className="flex items-center gap-3 mb-6">
                                        <div className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center text-indigo-500">
                                            <span className="material-symbols-outlined text-lg">play_circle</span>
                                        </div>
                                        <h3 className="text-xl font-black text-[#2D2926] tracking-tight">Watching Now</h3>
                                    </div>
                                    <EntryList filters={{ userId: profileUser.id, isWatching: true }} readOnly />
                                </>
                            )}
                            {activeTab === 'watchlist' && (
                                <>
                                    <div className="flex items-center gap-3 mb-6">
                                        <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-500">
                                            <span className="material-symbols-outlined text-lg">bookmark</span>
                                        </div>
                                        <h3 className="text-xl font-black text-[#2D2926] tracking-tight">Saved for Later</h3>
                                    </div>
                                    <WatchlistGrid items={watchlistItems || []} isLoading={isWatchlistLoading} readOnly />
                                </>
                            )}
                            {activeTab === 'rankings' && (
                                <>
                                    <div className="flex items-center justify-between mb-6">
                                        <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 rounded-lg bg-amber-50 flex items-center justify-center text-[#ffb700]">
                                                <span className="material-symbols-outlined text-lg">format_list_numbered</span>
                                            </div>
                                            <div>
                                                <h3 className="text-xl font-black text-[#2D2926] tracking-tight">Cinematic Stacks & Rankings</h3>
                                                <p className="text-xs text-slate-400 font-bold">Publicly ranked collections by @{profileUser.username}</p>
                                            </div>
                                        </div>
                                    </div>

                                    {isRankingsLoading ? (
                                        <RankingsSkeleton count={4} />
                                    ) : !userRankings || userRankings.length === 0 ? (
                                        <div className="bg-white border border-black/5 rounded-3xl p-12 text-center text-slate-400 font-bold">
                                            <span className="material-symbols-outlined text-4xl mb-2 text-slate-300">format_list_numbered</span>
                                            <p>No public ranking stacks yet.</p>
                                        </div>
                                    ) : (
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                            {userRankings.map(stack => {
                                                const isHighlighted = Boolean(stackIdFromUrl && stack.id === stackIdFromUrl);
                                                return (
                                                <div
                                                    key={stack.id}
                                                    id={`ranking-stack-${stack.id}`}
                                                    className={`bg-white rounded-3xl p-6 shadow-sm hover:shadow-md transition-all ${
                                                        isHighlighted
                                                            ? 'border-2 border-[#FFB700] ring-4 ring-[#FFB700]/20'
                                                            : 'border border-black/5'
                                                    }`}
                                                >
                                                    <div className="flex items-center justify-between gap-2 mb-3">
                                                        <h4 className="text-lg font-black text-[#2D2926] truncate">{stack.name}</h4>
                                                        <div className="flex items-center gap-2 shrink-0">
                                                            <span className="px-3 py-1 bg-[#ffb700]/15 text-[#995700] rounded-full text-[10px] font-black uppercase tracking-wider">
                                                                {stack.items?.length || 0} Items
                                                            </span>
                                                            <button
                                                                type="button"
                                                                onClick={() => setShareStackTarget(stack)}
                                                                className="w-8 h-8 rounded-xl bg-[#FFB700]/15 hover:bg-[#FFB700] text-[#262626] flex items-center justify-center transition-colors cursor-pointer"
                                                                title={`Share "${stack.name}" leaderboard`}
                                                                aria-label={`Share ${stack.name}`}
                                                            >
                                                                <span className="material-symbols-outlined text-[16px]">share</span>
                                                            </button>
                                                        </div>
                                                    </div>
                                                    {stack.description && (
                                                        <p className="text-xs text-slate-500 font-medium mb-4 line-clamp-2">{stack.description}</p>
                                                    )}
                                                    <div className="space-y-2.5 mt-4">
                                                        {(stack.items || []).map((item, idx) => {
                                                            const posterUrl = item.posterPath ? `https://image.tmdb.org/t/p/w185${item.posterPath}` : null;
                                                            const year = item.releaseDate ? new Date(item.releaseDate).getFullYear() : null;

                                                            return (
                                                                <div
                                                                    key={item.id || idx}
                                                                    onClick={() => {
                                                                        const type = item.mediaType === 'tv' ? 'tv' : 'movie';
                                                                        navigate(`/watch-hive/details/${type}/${item.tmdbId}`, { state: { from: window.location.pathname + window.location.search } });
                                                                    }}
                                                                    className="flex items-center justify-between p-3 bg-slate-50 hover:bg-[#ffb700]/10 rounded-2xl cursor-pointer transition-all border border-black/5 hover:border-[#ffb700]/30 shadow-2xs group"
                                                                >
                                                                    <div className="flex items-center gap-3.5 min-w-0">
                                                                        <span className={`w-7 h-7 rounded-full text-xs font-black flex items-center justify-center shrink-0 shadow-xs ${idx === 0
                                                                            ? 'bg-[#ffb700] text-[#2D2926] ring-2 ring-[#ffb700]/30'
                                                                            : idx === 1
                                                                                ? 'bg-slate-200 text-[#2D2926] ring-1 ring-slate-300'
                                                                                : idx === 2
                                                                                    ? 'bg-amber-600 text-white ring-1 ring-amber-700/30'
                                                                                    : 'bg-white text-[#2D2926] border border-black/10 shadow-2xs'
                                                                            }`}>
                                                                            #{idx + 1}
                                                                        </span>

                                                                        {posterUrl ? (
                                                                            <img
                                                                                src={posterUrl}
                                                                                alt={item.title || 'Movie'}
                                                                                className="w-10 h-14 object-cover rounded-lg shadow-sm shrink-0 border border-black/5 group-hover:scale-105 transition-transform"
                                                                            />
                                                                        ) : (
                                                                            <div className="w-10 h-14 bg-slate-200 rounded-lg flex items-center justify-center text-slate-400 shrink-0">
                                                                                <span className="material-symbols-outlined text-lg">movie</span>
                                                                            </div>
                                                                        )}

                                                                        <div className="flex flex-col min-w-0">
                                                                            <span className="text-sm font-black text-[#2D2926] group-hover:text-[#ffb700] transition-colors truncate">
                                                                                {item.title || `Movie #${item.tmdbId}`}
                                                                            </span>
                                                                            <div className="flex items-center gap-2 text-[11px] font-bold text-slate-400">
                                                                                {year && <span>{year}</span>}
                                                                                {year && item.voteAverage && <span>•</span>}
                                                                                {item.voteAverage && (
                                                                                    <span className="flex items-center gap-0.5 text-amber-500 font-extrabold">
                                                                                        <span className="material-symbols-outlined text-[13px]">star</span>
                                                                                        {Number(item.voteAverage).toFixed(1)}
                                                                                    </span>
                                                                                )}
                                                                            </div>
                                                                        </div>
                                                                    </div>

                                                                    <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center text-slate-400 group-hover:text-[#ffb700] group-hover:bg-[#ffb700]/10 transition-all shrink-0 ml-2">
                                                                        <span className="material-symbols-outlined text-lg">arrow_forward</span>
                                                                    </div>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            );
                                            })}
                                        </div>
                                    )}
                                </>
                            )}
                        </div>
                    ) : (
                        <div className="bg-white border border-black/5 shadow-sm rounded-[40px] p-16 text-center animate-slide-up">
                            <div className="flex flex-col items-center">
                                <div className="w-24 h-24 rounded-full bg-slate-50 flex items-center justify-center mb-8">
                                    <span className="text-5xl">
                                        {privacyLevel === 'PRIVATE' ? '🔏' : '🔒'}
                                    </span>
                                </div>
                                <h3 className="text-2xl font-black text-[#2D2926] mb-2">
                                    {privacyLevel === 'PRIVATE' ? "Strictly Private" : "Connect to View Profile"}
                                </h3>
                                <p className="text-slate-400 font-bold max-w-sm mx-auto leading-relaxed">
                                    {privacyLevel === 'PRIVATE'
                                        ? "Activity on this profile is hidden from everyone. Respecting the privacy hive."
                                        : "Follow this user to see their entries and cinematic activity."}
                                </p>
                            </div>
                        </div>
                    )}
                </section>

                {profileUser && (
                    <FollowListModal
                        isOpen={modalConfig.isOpen}
                        onClose={() => setModalConfig({ ...modalConfig, isOpen: false })}
                        userId={profileUser.id}
                        type={modalConfig.type}
                    />
                )}
                {profileUser && (
                    <AvatarLightboxModal
                        isOpen={isAvatarModalOpen}
                        onClose={() => setIsAvatarModalOpen(false)}
                        src={resolveAvatarUrl(profileUser.profilePictureUrl)}
                        name={profileUser.displayName || profileUser.username}
                        username={profileUser.username}
                    />
                )}
                {profileUser && (
                    <BadgeModal
                        isOpen={isBadgeModalOpen}
                        onClose={() => setIsBadgeModalOpen(false)}
                        userBadges={profileUser.badges || []}
                        watchStreak={profileUser.watchStreak || 0}
                        userName={profileUser.displayName || profileUser.username}
                    />
                )}
                {profileUser && isSuggestModalOpen && (
                    <SuggestMovieModal
                        toUserId={profileUser.id}
                        toUserName={profileUser.displayName || profileUser.username}
                        onClose={() => setIsSuggestModalOpen(false)}
                        onSuccess={() => {
                            console.log('Suggestion sent successfully!');
                        }}
                    />
                )}
                {profileUser && shareStackTarget && (
                    <ShareRankingModal
                        isOpen={Boolean(shareStackTarget)}
                        onClose={() => setShareStackTarget(null)}
                        stack={shareStackTarget}
                        items={shareStackTarget.items || []}
                        owner={{
                            id: profileUser.id,
                            username: profileUser.username,
                            displayName: profileUser.displayName,
                            profilePictureUrl: profileUser.profilePictureUrl,
                        }}
                    />
                )}
            </div>
        </PageLayout>
    );
};

export default UserProfilePage;
