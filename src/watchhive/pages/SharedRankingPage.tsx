import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { listsApi, List, ListItem } from '../services/lists.service';
import { PageLayout } from '../components/layout';
import { Avatar, RankingsSkeleton } from '../components/common';
import { ShareRankingModal } from '../components/stacks/ShareRankingModal';
import { formatUserFriendlyError } from '../utils/errorHandler';
import { useUI, useAuth } from '../contexts';
import { SITE_ORIGIN, useSeoMeta } from '../utils/seo';

export const SharedRankingPage: React.FC = () => {
    const { stackId } = useParams<{ stackId: string }>();
    const navigate = useNavigate();
    const { user: currentUser } = useAuth();
    const { setPageTitle, setPageIcon } = useUI();

    const [stack, setStack] = useState<List | null>(null);
    const [items, setItems] = useState<ListItem[]>([]);
    const [owner, setOwner] = useState<{
        id: string;
        username: string;
        displayName?: string | null;
        profilePictureUrl?: string | null;
    } | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [isShareOpen, setIsShareOpen] = useState(false);

    useSeoMeta(
        stack
            ? {
                  title: `${stack.name}${owner?.username ? ` by @${owner.username}` : ''} — Ranked Stack | WatchersHive`,
                  description:
                      stack.description?.trim() ||
                      `Explore "${stack.name}" curated${owner?.username ? ` by @${owner.username}` : ''} on WatchersHive (${items.length} titles).`,
                  canonicalPath: `/watch-hive/rankings/${stack.id}`,
                  image: items.find((i) => i.posterPath)?.posterPath
                      ? `https://image.tmdb.org/t/p/w780${items.find((i) => i.posterPath)!.posterPath}`
                      : undefined,
                  ogType: 'article',
                  noindex: Boolean(error),
                  jsonLd: {
                      '@context': 'https://schema.org',
                      '@type': 'ItemList',
                      name: stack.name,
                      url: `${SITE_ORIGIN}/watch-hive/rankings/${stack.id}`,
                      numberOfItems: items.length,
                      itemListElement: items.slice(0, 10).map((it, idx) => ({
                          '@type': 'ListItem',
                          position: idx + 1,
                          name: it.title || `Title #${it.tmdbId}`,
                      })),
                  },
              }
            : error
            ? {
                  title: 'Ranked Stack — WatchersHive',
                  description: 'Explore curated film and TV leaderboards on WatchersHive.',
                  canonicalPath: `/watch-hive/rankings/${stackId || ''}`,
                  noindex: true,
              }
            : null,
        [stack, owner, items, error, stackId]
    );

    useEffect(() => {
        if (!stackId) return;
        let cancelled = false;
        setLoading(true);
        setError(null);

        listsApi
            .getPublicStack(stackId)
            .then((res) => {
                if (cancelled) return;
                setStack(res.list);
                setItems(res.items || []);
                setOwner(res.owner);
                setPageTitle(res.list.name || 'Shared Rankings');
                setPageIcon('format_list_numbered');
            })
            .catch((err) => {
                if (cancelled) return;
                setError(
                    formatUserFriendlyError(err, {
                        resourceType: 'general',
                        defaultMessage: 'This ranking stack could not be loaded or is private.',
                    })
                );
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });

        return () => {
            cancelled = true;
        };
    }, [stackId, setPageTitle, setPageIcon]);

    if (loading) {
        return (
            <PageLayout maxWidth="3xl">
                <RankingsSkeleton count={5} />
            </PageLayout>
        );
    }

    if (error || !stack) {
        return (
            <PageLayout maxWidth="3xl">
                <div className="bg-white border border-black/5 rounded-3xl p-10 text-center shadow-sm max-w-md mx-auto my-12">
                    <div className="text-4xl mb-4">🔒</div>
                    <h2 className="text-xl font-black text-[#2D2926] mb-2">Rankings Unavailable</h2>
                    <p className="text-sm text-[#737373] font-medium mb-6">{error}</p>
                    <Link
                        to={currentUser ? '/watch-hive/feed' : '/watch-hive'}
                        className="inline-flex items-center justify-center px-6 py-2.5 rounded-xl bg-[#FFB700] hover:bg-[#E59700] text-[#262626] font-black text-xs uppercase tracking-wider shadow-sm transition-colors"
                    >
                        {currentUser ? 'Back to Feed' : 'Explore WatchersHive'}
                    </Link>
                </div>
            </PageLayout>
        );
    }

    return (
        <PageLayout maxWidth="3xl">
            <div className="flex flex-col gap-6 pb-12">
                {/* Stack Header Card */}
                <div className="bg-white border-2 border-[#FFB700]/35 rounded-3xl p-6 shadow-sm">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="min-w-0 flex-1">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFF3D6] border border-[#FFB700]/50 text-[#995700] font-black text-[10px] uppercase tracking-wider mb-2">
                                🏆 LEADERBOARD • {items.length} TITLES
                            </span>
                            <h1 className="text-2xl sm:text-3xl font-black text-[#2D2926] tracking-tight">
                                {stack.name}
                            </h1>
                            {stack.description && (
                                <p className="text-sm text-[#525252] font-medium mt-1.5">{stack.description}</p>
                            )}
                            {owner && (
                                <Link
                                    to={`/watch-hive/profile/${owner.id}?tab=rankings&stackId=${stack.id}`}
                                    className="mt-4 inline-flex items-center gap-2.5 px-3 py-1.5 rounded-2xl bg-[#FFF9F0] border border-[#E5E5E5] hover:border-[#FFB700] transition-colors"
                                >
                                    <Avatar
                                        src={owner.profilePictureUrl}
                                        name={owner.displayName || owner.username}
                                        size="xs"
                                    />
                                    <span className="text-xs font-bold text-[#2D2926]">
                                        Curated by <span className="text-[#995700]">@{owner.username}</span>
                                    </span>
                                </Link>
                            )}
                        </div>

                        <button
                            type="button"
                            onClick={() => setIsShareOpen(true)}
                            className="px-4 py-2.5 rounded-2xl bg-[#FFB700] hover:bg-[#E59700] text-[#262626] font-black text-xs uppercase tracking-wider shadow-sm flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                            <span className="material-symbols-outlined text-[18px]">share</span>
                            <span>Share Story</span>
                        </button>
                    </div>
                </div>

                {/* Ranked Items Leaderboard */}
                {items.length === 0 ? (
                    <div className="bg-white border border-black/5 rounded-3xl p-10 text-center text-[#737373] font-bold">
                        No ranked titles in this stack yet.
                    </div>
                ) : (
                    <div className="flex flex-col gap-3">
                        {items.map((item, idx) => {
                            const rank = idx + 1;
                            const posterUrl = item.posterPath
                                ? `https://image.tmdb.org/t/p/w185${item.posterPath}`
                                : null;
                            const year = item.releaseDate ? String(item.releaseDate).slice(0, 4) : null;
                            const rawRating = item.localRating ?? item.voteAverage;
                            const rating = rawRating != null && Number(rawRating) > 0 ? Number(rawRating).toFixed(1) : null;

                            return (
                                <div
                                    key={item.id || `${item.tmdbId}-${idx}`}
                                    onClick={() => navigate(`/watch-hive/details/${item.mediaType === 'tv' ? 'tv' : 'movie'}/${item.tmdbId}`)}
                                    className="flex items-center gap-3.5 p-3.5 bg-white hover:bg-[#FFF9F0] rounded-2xl border border-[#E5E5E5] hover:border-[#FFB700]/50 shadow-2xs cursor-pointer transition-all group"
                                >
                                    <div
                                        className={`w-9 h-9 rounded-xl font-black text-sm flex items-center justify-center shrink-0 ${
                                            rank === 1
                                                ? 'bg-[#FFB700] text-[#262626]'
                                                : rank === 2
                                                ? 'bg-slate-200 text-[#262626]'
                                                : rank === 3
                                                ? 'bg-amber-600 text-white'
                                                : 'bg-[#FFF9F0] text-[#2D2926] border border-[#E5E5E5]'
                                        }`}
                                    >
                                        #{rank}
                                    </div>

                                    {posterUrl ? (
                                        <img
                                            src={posterUrl}
                                            alt={item.title || 'Poster'}
                                            className="w-11 h-16 object-cover rounded-lg border border-black/5 shrink-0"
                                        />
                                    ) : (
                                        <div className="w-11 h-16 rounded-lg bg-slate-100 flex items-center justify-center text-slate-400 shrink-0">
                                            <span className="material-symbols-outlined">movie</span>
                                        </div>
                                    )}

                                    <div className="min-w-0 flex-1">
                                        <h3 className="text-sm sm:text-base font-black text-[#2D2926] truncate group-hover:text-[#E59700] transition-colors">
                                            {item.title || `Media #${item.tmdbId}`}
                                        </h3>
                                        <div className="flex items-center gap-2 text-xs font-bold text-[#737373] mt-0.5">
                                            <span className="uppercase text-[10px] text-[#995700]">
                                                {item.mediaType === 'tv' ? 'Series' : 'Movie'}
                                            </span>
                                            {year && <span>• {year}</span>}
                                        </div>
                                    </div>

                                    {rating && (
                                        <div className="px-2.5 py-1 rounded-xl bg-[#FFF3D6] border border-[#FFB700]/40 text-xs font-black text-[#262626] shrink-0">
                                            ★ {rating}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}

                {!currentUser && (
                    <div className="bg-[#FFF3D6] border border-[#FFB700] rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
                        <p className="text-xs sm:text-sm font-bold text-[#262626]">
                            🐝 Track movies, anime & series and build your own Top 10 stacks on WatchersHive!
                        </p>
                        <Link
                            to={`/watch-hive/signup${owner?.username ? `?ref=${encodeURIComponent(owner.username)}` : ''}`}
                            className="px-4 py-2 rounded-xl bg-[#FFB700] text-[#262626] font-black text-xs uppercase tracking-wider shrink-0 shadow-xs"
                        >
                            Join Free
                        </Link>
                    </div>
                )}

                <ShareRankingModal
                    isOpen={isShareOpen}
                    onClose={() => setIsShareOpen(false)}
                    stack={stack}
                    items={items}
                    owner={owner}
                />
            </div>
        </PageLayout>
    );
};

export default SharedRankingPage;
