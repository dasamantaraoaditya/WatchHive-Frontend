import React, { useState, useRef } from 'react';
import { User } from '../../types';
import { Avatar } from '../common';
import { useNavigate } from 'react-router-dom';

interface FeedAddFriendsCardProps {
    suggestedUsers: User[];
    onFollow: (userId: string) => Promise<'following' | 'requested' | void>;
    onUnfollow?: (userId: string) => Promise<void>;
    onDismiss: () => void;
}

export const FeedAddFriendsCard: React.FC<FeedAddFriendsCardProps> = ({
    suggestedUsers,
    onFollow,
    onUnfollow,
    onDismiss,
}) => {
    const navigate = useNavigate();
    const scrollContainerRef = useRef<HTMLDivElement>(null);
    const [followingMap, setFollowingMap] = useState<Record<string, boolean>>({});
    const [requestedMap, setRequestedMap] = useState<Record<string, boolean>>({});
    const [loadingMap, setLoadingMap] = useState<Record<string, boolean>>({});
    const [followError, setFollowError] = useState<string | null>(null);
    const [canScrollLeft, setCanScrollLeft] = useState(false);
    const [canScrollRight, setCanScrollRight] = useState(true);

    // Mouse drag scrolling state
    const [isDragging, setIsDragging] = useState(false);
    const [startX, setStartX] = useState(0);
    const [scrollStartPos, setScrollStartPos] = useState(0);
    const [dragMoved, setDragMoved] = useState(false);

    const updateScrollBounds = () => {
        const el = scrollContainerRef.current;
        if (!el) return;
        setCanScrollLeft(el.scrollLeft > 5);
        setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 5);
    };

    React.useEffect(() => {
        updateScrollBounds();
        const el = scrollContainerRef.current;
        if (!el) return;
        el.addEventListener('scroll', updateScrollBounds, { passive: true });
        window.addEventListener('resize', updateScrollBounds);
        return () => {
            el.removeEventListener('scroll', updateScrollBounds);
            window.removeEventListener('resize', updateScrollBounds);
        };
    }, [suggestedUsers]);

    // Handle mouse wheel scrolling horizontally
    const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
        const el = scrollContainerRef.current;
        if (!el) return;
        if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
            el.scrollLeft += e.deltaY;
            updateScrollBounds();
        }
    };

    // Drag-to-scroll handlers for desktop
    const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
        const el = scrollContainerRef.current;
        if (!el) return;
        setIsDragging(true);
        setDragMoved(false);
        setStartX(e.pageX - el.offsetLeft);
        setScrollStartPos(el.scrollLeft);
    };

    const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
        if (!isDragging || !scrollContainerRef.current) return;
        const el = scrollContainerRef.current;
        const x = e.pageX - el.offsetLeft;
        const walk = (x - startX) * 1.5;
        if (Math.abs(walk) > 4) {
            setDragMoved(true);
        }
        el.scrollLeft = scrollStartPos - walk;
        updateScrollBounds();
    };

    const handleMouseUpOrLeave = () => {
        setIsDragging(false);
    };

    const scrollLeft = () => {
        if (scrollContainerRef.current) {
            const amount = Math.max(260, scrollContainerRef.current.clientWidth * 0.75);
            scrollContainerRef.current.scrollBy({ left: -amount, behavior: 'smooth' });
        }
    };

    const scrollRight = () => {
        if (scrollContainerRef.current) {
            const amount = Math.max(260, scrollContainerRef.current.clientWidth * 0.75);
            scrollContainerRef.current.scrollBy({ left: amount, behavior: 'smooth' });
        }
    };

    const handleFollowClick = async (u: User, e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        const targetId = u.id;
        if (loadingMap[targetId]) return;

        const currentlyFollowing = followingMap[targetId] ?? u.isFollowing ?? false;
        const currentlyRequested = requestedMap[targetId] ?? u.isRequested ?? false;

        setFollowError(null);
        setLoadingMap(prev => ({ ...prev, [targetId]: true }));
        try {
            if (currentlyFollowing || currentlyRequested) {
                if (onUnfollow) {
                    await onUnfollow(targetId);
                    setFollowingMap(prev => ({ ...prev, [targetId]: false }));
                    setRequestedMap(prev => ({ ...prev, [targetId]: false }));
                }
            } else {
                const status = await onFollow(targetId);
                const isPrivate = u.privacyLevel === 'FOLLOWERS_ONLY' || u.privacyLevel === 'PRIVATE' || u.isPrivate;
                const resolvedRequested = status ? status === 'requested' : Boolean(isPrivate);
                setFollowingMap(prev => ({ ...prev, [targetId]: !resolvedRequested }));
                setRequestedMap(prev => ({ ...prev, [targetId]: resolvedRequested }));
            }
        } catch (err: any) {
            console.error('Failed to follow suggested user', err);
            setFollowError(err?.response?.data?.error || 'Could not update follow status. Please try again.');
        } finally {
            setLoadingMap(prev => ({ ...prev, [targetId]: false }));
        }
    };

    const handleProfileClick = (targetId: string) => {
        if (dragMoved) return; // Prevent navigation if user was dragging
        if (!targetId) return;
        navigate(`/watch-hive/profile/${targetId}`);
    };

    return (
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#FFFDF9] via-[#FAF6F0] to-[#F5ECE0] border border-[#E8DCC8] p-5 shadow-sm transition-all">
            {/* Header with Icon, Title, and Dismiss Button */}
            <div className="flex items-start justify-between gap-3 mb-2">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-amber-400/20 border border-amber-500/30 flex items-center justify-center shrink-0">
                        <span className="material-symbols-outlined text-amber-700 text-[22px]">group_add</span>
                    </div>
                    <div>
                        <h3 className="text-base font-bold text-slate-800 tracking-tight flex items-center gap-2">
                            Diversify Your Hive Feed & Swarm
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-800 border border-amber-200">
                                Recommended
                            </span>
                        </h3>
                        <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                            Connect with fellow cinephiles to populate your feed with varied movie ratings, reviews, and community buzz.
                        </p>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={onDismiss}
                    aria-label="Dismiss banner"
                    className="shrink-0 p-1.5 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-200/50 transition-colors cursor-pointer"
                    title="Dismiss"
                >
                    <span className="material-symbols-outlined text-[18px]">close</span>
                </button>
            </div>

            {/* Inline Suggested Friends Horizontal Scroll Container */}
            {suggestedUsers && suggestedUsers.length > 0 && (
                <div className="mt-4 mb-3">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                            <span className="material-symbols-outlined text-[14px] text-amber-600">auto_awesome</span>
                            Suggested Friends to Follow
                        </span>
                        <div className="flex items-center gap-1">
                            {suggestedUsers.length > 2 && (
                                <div className="flex items-center gap-1 mr-1">
                                    <button
                                        type="button"
                                        onClick={scrollLeft}
                                        disabled={!canScrollLeft}
                                        className={`p-1.5 rounded-full transition-all cursor-pointer ${
                                            canScrollLeft 
                                                ? 'bg-amber-100 hover:bg-amber-200 text-slate-700 shadow-xs' 
                                                : 'text-slate-300 opacity-40 cursor-not-allowed'
                                        }`}
                                        title="Scroll left"
                                    >
                                        <span className="material-symbols-outlined text-[18px]">chevron_left</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={scrollRight}
                                        disabled={!canScrollRight}
                                        className={`p-1.5 rounded-full transition-all cursor-pointer ${
                                            canScrollRight 
                                                ? 'bg-amber-100 hover:bg-amber-200 text-slate-700 shadow-xs' 
                                                : 'text-slate-300 opacity-40 cursor-not-allowed'
                                        }`}
                                        title="Scroll right"
                                    >
                                        <span className="material-symbols-outlined text-[18px]">chevron_right</span>
                                    </button>
                                </div>
                            )}
                            <span className="text-[11px] text-slate-500 font-semibold bg-white/70 px-2 py-0.5 rounded-full border border-amber-200/50">
                                {suggestedUsers.length} cinephiles
                            </span>
                        </div>
                    </div>

                    <div
                        ref={scrollContainerRef}
                        onWheel={handleWheel}
                        onMouseDown={handleMouseDown}
                        onMouseMove={handleMouseMove}
                        onMouseUp={handleMouseUpOrLeave}
                        onMouseLeave={handleMouseUpOrLeave}
                        className={`flex gap-3 overflow-x-auto pb-3 pt-1 scroll-smooth select-none -mx-1 px-1 snap-x snap-proximity overscroll-x-contain ${
                            isDragging ? 'cursor-grabbing' : 'cursor-grab'
                        }`}
                        style={{
                            scrollbarWidth: 'thin',
                            scrollbarColor: 'rgba(255, 183, 0, 0.4) transparent',
                        }}
                    >
                        {suggestedUsers.map((u) => {
                            const isFollowing = followingMap[u.id] ?? u.isFollowing ?? false;
                            const isRequested = requestedMap[u.id] ?? u.isRequested ?? false;
                            const isLoading = loadingMap[u.id] ?? false;
                            const reason = (u as any).suggestionReason || u.bio || 'Active Cinephile';

                            return (
                                <div
                                    key={u.id}
                                    onClick={() => handleProfileClick(u.id)}
                                    title={`View @${u.username}'s profile`}
                                    className="snap-start shrink-0 w-[170px] sm:w-[185px] bg-white rounded-xl p-3 border border-amber-100/80 shadow-xs hover:shadow-md hover:border-amber-300 transition-all cursor-pointer flex flex-col justify-between items-center text-center group"
                                >
                                    <div className="flex flex-col items-center w-full">
                                        <div className="relative mb-2">
                                            <Avatar
                                                src={u.profilePictureUrl || null}
                                                name={u.displayName || u.username}
                                                size="md"
                                                className="ring-2 ring-amber-100 group-hover:ring-amber-300 transition-all cursor-pointer"
                                            />
                                        </div>

                                        <p className="text-xs font-bold text-slate-800 truncate w-full line-clamp-1 group-hover:text-amber-700 transition-colors">
                                            {u.displayName || u.username}
                                        </p>
                                        <p className="text-[11px] text-slate-400 truncate w-full">
                                            @{u.username}
                                        </p>

                                        <span className="inline-block mt-1.5 px-2 py-0.5 rounded-md text-[10px] font-medium bg-amber-50 text-amber-800 border border-amber-200/60 truncate max-w-full">
                                            {reason}
                                        </span>
                                    </div>

                                    <button
                                        type="button"
                                        disabled={isLoading}
                                        onMouseDown={(e) => e.stopPropagation()}
                                        onClick={(e) => handleFollowClick(u, e)}
                                        className={`mt-3 w-full py-1.5 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1 cursor-pointer ${
                                            isFollowing
                                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100/70'
                                                : isRequested
                                                ? 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-rose-50 hover:text-rose-700'
                                                : isLoading
                                                ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-wait'
                                                : 'bg-[#ffb700] hover:bg-amber-400 text-[#2D2926] shadow-xs hover:shadow-sm active:scale-95'
                                        }`}
                                    >
                                        {isFollowing ? (
                                            <>
                                                <span className="material-symbols-outlined text-[14px]">check</span>
                                                Following
                                            </>
                                        ) : isRequested ? (
                                            <>
                                                <span className="material-symbols-outlined text-[14px]">hourglass_top</span>
                                                Requested
                                            </>
                                        ) : isLoading ? (
                                            'Adding...'
                                        ) : (
                                            <>
                                                <span className="material-symbols-outlined text-[14px]">person_add</span>
                                                Follow
                                            </>
                                        )}
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                    {followError && (
                        <p className="text-xs font-semibold text-rose-600 mt-1 px-1">
                            {followError}
                        </p>
                    )}
                </div>
            )}

            {/* Bottom Actions Row */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E8DCC8]/70">
                <button
                    type="button"
                    onClick={() => navigate('/watch-hive/search')}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-800 hover:text-amber-900 bg-amber-100/60 hover:bg-amber-200/60 px-3 py-1.5 rounded-lg border border-amber-300/60 transition-colors cursor-pointer"
                >
                    <span className="material-symbols-outlined text-[15px]">person_search</span>
                    Add Friends
                </button>

                <button
                    type="button"
                    onClick={onDismiss}
                    className="text-xs font-medium text-slate-500 hover:text-slate-700 px-2 py-1 transition-colors cursor-pointer"
                >
                    Cancel
                </button>
            </div>
        </div>
    );
};
