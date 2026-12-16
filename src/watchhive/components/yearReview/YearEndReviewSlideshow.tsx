import React, { useEffect, useState, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { YearReviewData, YearReviewFavoriteItem, YearReviewInfluencer, yearReviewService } from '../../services/yearReview.service';
import { Avatar } from '../common/Avatar';
import {
    YearReviewCardKind,
    YearReviewExportFormat,
    downloadYearReviewImage,
    shareYearReviewCard,
} from '../../utils/yearReviewCanvas';

const TMDB_W342 = 'https://image.tmdb.org/t/p/w342';

interface YearEndReviewSlideshowProps {
    data: YearReviewData;
    onYearChange?: (year: number) => void;
    isPublicView?: boolean;
}

const SLIDES: { id: YearReviewCardKind; label: string; eyebrow: string }[] = [
    { id: 'overview', label: 'Year in Cinema', eyebrow: '01 / REWIND' },
    { id: 'influencers', label: 'Top Influencers', eyebrow: '02 / HIVE IMPACT' },
    { id: 'genres', label: 'Genres & Taste', eyebrow: '03 / SPECTRUM' },
    { id: 'favorites', label: 'Top-Rated Picks', eyebrow: '04 / FAVORITES' },
    { id: 'summary', label: 'Share Card', eyebrow: '05 / SHARE' },
];

export const YearEndReviewSlideshow: React.FC<YearEndReviewSlideshowProps> = ({
    data,
    onYearChange,
    isPublicView = false,
}) => {
    const [activeSlide, setActiveSlide] = useState(0);
    const [isPaused, setIsPaused] = useState(false);
    const [viewMode, setViewMode] = useState<'slideshow' | 'cards'>('slideshow');
    const [favoriteTab, setFavoriteTab] = useState<'all' | 'movies' | 'shows'>('all');
    const [exportFormat, setExportFormat] = useState<YearReviewExportFormat>('story');
    const [isExporting, setIsExporting] = useState(false);
    const [toastMsg, setToastMsg] = useState<string | null>(null);

    const touchStartX = useRef<number | null>(null);

    const showToast = (msg: string) => {
        setToastMsg(msg);
        setTimeout(() => setToastMsg(null), 3200);
    };

    const goNext = useCallback(() => {
        setActiveSlide((prev) => (prev + 1 < SLIDES.length ? prev + 1 : 0));
    }, []);

    const goPrev = useCallback(() => {
        setActiveSlide((prev) => (prev > 0 ? prev - 1 : SLIDES.length - 1));
    }, []);

    // Auto-advance slideshow unless paused or on cards view or final share slide
    useEffect(() => {
        if (viewMode !== 'slideshow' || isPaused || activeSlide === SLIDES.length - 1) return;
        const timer = setInterval(() => {
            setActiveSlide((prev) => (prev + 1 < SLIDES.length ? prev + 1 : prev));
        }, 6500);
        return () => clearInterval(timer);
    }, [viewMode, isPaused, activeSlide]);

    // Keyboard navigation
    useEffect(() => {
        const handleKey = (e: KeyboardEvent) => {
            if (e.key === 'ArrowRight') goNext();
            else if (e.key === 'ArrowLeft') goPrev();
            else if (e.key === ' ') {
                e.preventDefault();
                setIsPaused((p) => !p);
            }
        };
        window.addEventListener('keydown', handleKey);
        return () => window.removeEventListener('keydown', handleKey);
    }, [goNext, goPrev]);

    const shareUrl = yearReviewService.buildShareUrl(data);
    const currentSlideKind = SLIDES[activeSlide]?.id || 'summary';

    const handleShareCard = async (kind: YearReviewCardKind, format: YearReviewExportFormat) => {
        setIsExporting(true);
        try {
            const outcome = await shareYearReviewCard({ data, kind, format, shareUrl });
            if (outcome === 'shared') {
                showToast(`Shared ${format === 'story' ? 'Story' : 'Post'} card!`);
            } else if (outcome === 'downloaded') {
                showToast('Card PNG downloaded & link copied — ready to upload to Instagram!');
            }
        } catch (err) {
            console.error('Share card error:', err);
            showToast('Could not generate share card image. Try copying the link instead.');
        } finally {
            setIsExporting(false);
        }
    };

    const handleDownloadCard = async (kind: YearReviewCardKind, format: YearReviewExportFormat) => {
        setIsExporting(true);
        try {
            await downloadYearReviewImage(data, kind, format);
            showToast(`Saved ${format === 'story' ? 'Instagram Story (9:16)' : 'Feed Post (4:5)'} card!`);
        } catch (err) {
            console.error('Download card error:', err);
            showToast('Failed to export PNG image.');
        } finally {
            setIsExporting(false);
        }
    };

    const handleCopyLink = async () => {
        try {
            if (navigator.share) {
                await navigator.share({
                    title: `${data.user.displayName || data.user.username}'s ${data.year} WatchersHive Review`,
                    text: `Check out my ${data.year} Year-End Review on WatchersHive!`,
                    url: shareUrl,
                });
                return;
            }
        } catch (err: any) {
            if (err?.name === 'AbortError') return;
        }
        try {
            await navigator.clipboard.writeText(shareUrl);
            showToast('Year-End Review share link copied!');
        } catch {
            showToast('Copy failed — copy the URL from your browser address bar.');
        }
    };

    const displayedFavorites: YearReviewFavoriteItem[] =
        favoriteTab === 'movies'
            ? data.favorites.topMovies
            : favoriteTab === 'shows'
                ? data.favorites.topShows
                : data.favorites.topRatedOverall;

    const renderPoster = (item: YearReviewFavoriteItem, rank: number) => (
        <div
            key={`${item.id}-${rank}`}
            className={`group bg-white rounded-2xl border overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col ${
                rank === 0 ? 'border-[#ffb700] ring-2 ring-[#ffb700]/25' : 'border-stone-200'
            }`}
        >
            <div className="aspect-[2/3] relative bg-[#FFF3E0] overflow-hidden">
                {item.posterPath ? (
                    <img
                        src={`${TMDB_W342}${item.posterPath}`}
                        alt={item.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-3 text-center">
                        <span className="material-symbols-outlined text-3xl text-[#2D2926]/40">movie</span>
                        <span className="text-xs font-black text-[#2D2926] mt-1 line-clamp-2">{item.title}</span>
                    </div>
                )}
                <div className="absolute top-2 left-2 bg-[#ffb700] text-[#2D2926] text-[10px] font-black px-2 py-0.5 rounded-full shadow-xs">
                    #{rank + 1}
                </div>
                {item.rating != null && (
                    <div className="absolute top-2 right-2 bg-white/95 text-[#2D2926] border border-[#ffb700]/50 text-[10px] font-black px-2 py-0.5 rounded-full shadow-xs flex items-center gap-0.5">
                        <span className="text-[#e59700]">★</span>
                        <span>{item.rating.toFixed(1)}</span>
                    </div>
                )}
            </div>
            <div className="p-2.5 text-left">
                <h4 className="font-black text-xs text-[#2D2926] truncate">{item.title}</h4>
                <div className="flex items-center justify-between text-[10px] font-bold text-[#737373] mt-0.5">
                    <span>{item.mediaType === 'tv' ? 'Series' : 'Movie'}</span>
                    {item.suggestedByUsername && (
                        <span className="text-[#92400e] truncate max-w-[90px]">via @{item.suggestedByUsername}</span>
                    )}
                </div>
            </div>
        </div>
    );

    const renderInfluencerSpot = (
        label: string,
        badge: string,
        inf: YearReviewInfluencer | null,
        highlightNote: string
    ) => (
        <div className="bg-white rounded-3xl border border-[#ffb700]/45 p-5 shadow-xs flex flex-col justify-between gap-3 text-left">
            <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-black uppercase tracking-widest text-[#2D2926] bg-[#ffb700] px-2.5 py-1 rounded-full">
                    {label}
                </span>
                <span className="text-[11px] font-bold text-[#525252]">{badge}</span>
            </div>

            {inf ? (
                <>
                    <div className="flex items-center gap-3">
                        <Avatar src={inf.profilePictureUrl} name={inf.displayName || inf.username} size="md" />
                        <div className="min-w-0 flex-1">
                            <h4 className="font-black text-lg text-[#2D2926] truncate">
                                {inf.displayName || inf.username}
                            </h4>
                            <p className="text-xs font-bold text-[#737373] truncate">@{inf.username}</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-center bg-[#FFF9F0] p-3 rounded-2xl border border-[#E5E5E5]">
                        <div>
                            <span className="text-[9px] font-black uppercase text-[#737373] block">Suggested</span>
                            <span className="text-lg font-black text-[#2D2926]">{inf.suggestedCount}</span>
                        </div>
                        <div>
                            <span className="text-[9px] font-black uppercase text-[#737373] block">Watched</span>
                            <span className="text-lg font-black text-[#2D2926]">{inf.watchedCount}</span>
                        </div>
                        <div>
                            <span className="text-[9px] font-black uppercase text-[#737373] block">Avg Rating</span>
                            <span className="text-lg font-black text-[#2D2926]">
                                {inf.avgRating != null ? `★ ${inf.avgRating}` : '—'}
                            </span>
                        </div>
                    </div>

                    {inf.bestPick && (
                        <div className="flex items-center gap-2.5 bg-[#FFF3E0]/70 border border-[#ffb700]/30 p-2.5 rounded-2xl">
                            {inf.bestPick.posterPath && (
                                <img
                                    src={`${TMDB_W342}${inf.bestPick.posterPath}`}
                                    alt={inf.bestPick.title}
                                    className="w-9 h-13 object-cover rounded-lg shrink-0"
                                />
                            )}
                            <div className="min-w-0 flex-1">
                                <span className="text-[9px] font-black uppercase tracking-wider text-[#525252] block">
                                    Standout Pick
                                </span>
                                <span className="text-xs font-black text-[#2D2926] truncate block">
                                    {inf.bestPick.title}
                                    {inf.bestPick.rating != null ? ` · ★ ${inf.bestPick.rating}` : ''}
                                </span>
                            </div>
                        </div>
                    )}
                </>
            ) : (
                <div className="py-6 text-center bg-[#FFF9F0] rounded-2xl border border-[#E5E5E5] px-4">
                    <p className="text-xs font-bold text-[#525252]">{highlightNote}</p>
                </div>
            )}
        </div>
    );

    const renderSlideContent = (idx: number) => {
        switch (idx) {
            case 0: // Overview
                return (
                    <div className="space-y-6">
                        <div className="bg-white rounded-3xl border border-[#ffb700]/45 p-6 sm:p-8 shadow-sm flex flex-col sm:flex-row items-center gap-6 text-center sm:text-left">
                            <Avatar
                                src={data.user.profilePictureUrl}
                                name={data.user.displayName || data.user.username}
                                size="xl"
                            />
                            <div className="flex-1 min-w-0">
                                <span className="inline-block text-[10px] font-black uppercase tracking-widest bg-[#ffb700] text-[#2D2926] px-3 py-1 rounded-full mb-2">
                                    {data.year} Year-End Review
                                </span>
                                <h2 className="text-2xl sm:text-4xl font-black text-[#2D2926] tracking-tight truncate">
                                    {data.user.displayName || data.user.username}’s {data.year} in Cinema
                                </h2>
                                <p className="text-sm font-bold text-[#525252] mt-1">
                                    @{data.user.username} · Level {data.user.level} · {data.user.watchStreak}d Streak
                                </p>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                            <div className="bg-white rounded-3xl border border-[#ffb700]/50 p-5 text-left shadow-xs">
                                <span className="text-[10px] font-black uppercase tracking-wider text-[#737373]">Total Watched</span>
                                <p className="text-3xl sm:text-4xl font-black text-[#2D2926] mt-1">{data.summary.totalWatches}</p>
                                <p className="text-xs font-bold text-[#525252] mt-1">
                                    {data.summary.moviesCount} Films · {data.summary.tvShowsCount} Series
                                </p>
                            </div>
                            <div className="bg-white rounded-3xl border border-[#E5E5E5] p-5 text-left shadow-xs">
                                <span className="text-[10px] font-black uppercase tracking-wider text-[#737373]">Avg Rating</span>
                                <p className="text-3xl sm:text-4xl font-black text-[#2D2926] mt-1">
                                    {data.summary.averageRating > 0 ? `★ ${data.summary.averageRating}` : '—'}
                                </p>
                                <p className="text-xs font-bold text-[#525252] mt-1">{data.summary.ratedCount} titles rated</p>
                            </div>
                            <div className="bg-white rounded-3xl border border-[#E5E5E5] p-5 text-left shadow-xs">
                                <span className="text-[10px] font-black uppercase tracking-wider text-[#737373]">Peak Month</span>
                                <p className="text-3xl sm:text-4xl font-black text-[#2D2926] mt-1">
                                    {data.summary.topMonth?.month || '—'}
                                </p>
                                <p className="text-xs font-bold text-[#525252] mt-1">
                                    {data.summary.topMonth ? `${data.summary.topMonth.count} watches` : 'No logs yet'}
                                </p>
                            </div>
                            <div className="bg-white rounded-3xl border border-[#E5E5E5] p-5 text-left shadow-xs">
                                <span className="text-[10px] font-black uppercase tracking-wider text-[#737373]">Rewatches</span>
                                <p className="text-3xl sm:text-4xl font-black text-[#2D2926] mt-1">{data.summary.rewatchesCount}</p>
                                <p className="text-xs font-bold text-[#525252] mt-1">
                                    {data.summary.activeMonths} active months
                                </p>
                            </div>
                        </div>

                        {data.summary.totalWatches === 0 && !isPublicView && (
                            <div className="bg-white rounded-3xl border border-[#ffb700]/40 p-6 text-center">
                                <p className="font-black text-[#2D2926] text-base">No entries logged for {data.year} yet.</p>
                                <p className="text-xs font-medium text-[#525252] mt-1 mb-4">
                                    Log your favorite films or switch to another year to see your wrap-up.
                                </p>
                                <Link
                                    to="/watch-hive/entries"
                                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#ffb700] text-[#2D2926] font-black text-xs rounded-xl shadow-xs"
                                >
                                    <span className="material-symbols-outlined text-base">add</span>
                                    <span>Log a Watch</span>
                                </Link>
                            </div>
                        )}
                    </div>
                );

            case 1: // Top Influencers
                return (
                    <div className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {renderInfluencerSpot(
                                'Most Suggestions Sent',
                                `${data.influencers.totalSuggestionsReceived} Total Picks`,
                                data.influencers.mostSuggestedBy,
                                'Ask friends in your Hive to suggest titles for your next watch!'
                            )}
                            {renderInfluencerSpot(
                                'Best Suggestions',
                                'Highest Match & Quality',
                                data.influencers.bestSuggester,
                                'Tag who suggested a movie when you log & rate it to track your top tastemaker.'
                            )}
                        </div>

                        {data.influencers.topInfluencers.length > 0 && (
                            <div className="bg-white rounded-3xl border border-[#E5E5E5] p-5 text-left shadow-xs">
                                <h3 className="text-xs font-black uppercase tracking-widest text-[#737373] mb-3">
                                    {data.year} Hive Influencer Leaderboard
                                </h3>
                                <div className="divide-y divide-[#E5E5E5]">
                                    {data.influencers.topInfluencers.map((inf, rank) => (
                                        <div key={inf.userId} className="py-3 flex items-center justify-between gap-3">
                                            <div className="flex items-center gap-3 min-w-0">
                                                <span className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-black shrink-0 ${
                                                    rank === 0 ? 'bg-[#ffb700] text-[#2D2926]' : 'bg-[#FFF3E0] text-[#2D2926]'
                                                }`}>
                                                    #{rank + 1}
                                                </span>
                                                <Avatar src={inf.profilePictureUrl} name={inf.displayName || inf.username} size="sm" />
                                                <div className="min-w-0">
                                                    <p className="text-sm font-black text-[#2D2926] truncate">
                                                        {inf.displayName || inf.username}
                                                    </p>
                                                    <p className="text-[11px] font-bold text-[#737373] truncate">
                                                        @{inf.username} · {inf.badge}
                                                    </p>
                                                </div>
                                            </div>
                                            <div className="text-right shrink-0">
                                                <span className="text-xs font-black text-[#2D2926] block">
                                                    {inf.suggestedCount} suggested · {inf.watchedCount} watched
                                                </span>
                                                <span className="text-[11px] font-bold text-[#525252]">
                                                    {inf.avgRating != null ? `Avg ★ ${inf.avgRating}` : `${inf.conversionRate}% hit rate`}
                                                </span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                );

            case 2: // Favorite Genres & All Genres
                return (
                    <div className="space-y-6 text-left">
                        {/* Favorite Top 3 Podium */}
                        <div className="bg-white rounded-3xl border border-[#ffb700]/45 p-6 shadow-xs">
                            <div className="flex items-center justify-between mb-4">
                                <span className="text-[10px] font-black uppercase tracking-widest bg-[#ffb700] text-[#2D2926] px-3 py-1 rounded-full">
                                    Your Favorite Genres
                                </span>
                                <span className="text-xs font-bold text-[#737373]">Top 3 of {data.year}</span>
                            </div>

                            {data.genres.favoriteGenres.length === 0 ? (
                                <p className="text-sm font-medium text-[#525252]">No genres resolved yet for {data.year}.</p>
                            ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    {data.genres.favoriteGenres.map((g, i) => (
                                        <div
                                            key={g.name}
                                            className={`p-4 rounded-2xl border ${
                                                i === 0 ? 'bg-[#FFF3E0] border-[#ffb700]' : 'bg-[#FFF9F0] border-[#E5E5E5]'
                                            }`}
                                        >
                                            <span className="text-[10px] font-black text-[#525252]">#{i + 1} FAVORITE</span>
                                            <h4 className="text-xl font-black text-[#2D2926] mt-0.5">{g.name}</h4>
                                            <div className="flex items-center justify-between text-xs font-bold text-[#525252] mt-2">
                                                <span>{g.count} titles ({g.percentage}%)</span>
                                                {g.avgRating != null && <span>★ {g.avgRating}</span>}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* All Watched Genres */}
                        <div className="bg-white rounded-3xl border border-[#E5E5E5] p-6 shadow-xs">
                            <h3 className="text-xs font-black uppercase tracking-widest text-[#737373] mb-4">
                                All Genres Watched in {data.year} ({data.genres.allGenres.length})
                            </h3>
                            {data.genres.allGenres.length === 0 ? (
                                <p className="text-xs font-medium text-[#737373]">Log rated entries with TMDb metadata to map every genre you watched.</p>
                            ) : (
                                <div className="space-y-3">
                                    {data.genres.allGenres.map((g) => (
                                        <div key={g.name} className="space-y-1">
                                            <div className="flex items-center justify-between text-xs font-black text-[#2D2926]">
                                                <span>{g.name}</span>
                                                <span className="text-[#525252] font-bold">
                                                    {g.count} {g.count === 1 ? 'watch' : 'watches'} ({g.percentage}%)
                                                    {g.avgRating != null ? ` · ★ ${g.avgRating}` : ''}
                                                </span>
                                            </div>
                                            <div className="h-2.5 bg-[#FFF3E0] rounded-full overflow-hidden">
                                                <div
                                                    className="h-full bg-[#ffb700] rounded-full transition-all duration-500"
                                                    style={{ width: `${Math.max(8, g.percentage)}%` }}
                                                />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                );

            case 3: // Top-Rated Favorites
                return (
                    <div className="space-y-5">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <span className="text-[10px] font-black uppercase tracking-widest bg-[#ffb700] text-[#2D2926] px-3 py-1 rounded-full">
                                Highest Rated of {data.year}
                            </span>

                            <div className="flex bg-white p-1 rounded-xl border border-[#E5E5E5] gap-1">
                                {([
                                    { id: 'all', label: `All (${data.favorites.topRatedOverall.length})` },
                                    { id: 'movies', label: `Movies (${data.favorites.topMovies.length})` },
                                    { id: 'shows', label: `Series (${data.favorites.topShows.length})` },
                                ] as const).map((tab) => (
                                    <button
                                        key={tab.id}
                                        type="button"
                                        onClick={() => setFavoriteTab(tab.id)}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                                            favoriteTab === tab.id ? 'bg-[#ffb700] text-[#2D2926]' : 'text-[#525252] hover:text-[#2D2926]'
                                        }`}
                                    >
                                        {tab.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {displayedFavorites.length === 0 ? (
                            <div className="bg-white rounded-3xl border border-[#E5E5E5] p-8 text-center">
                                <p className="text-sm font-bold text-[#525252]">No watches found in this category for {data.year}.</p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                                {displayedFavorites.map((item, rank) => renderPoster(item, rank))}
                            </div>
                        )}
                    </div>
                );

            case 4: // Share Studio
                return (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center text-left">
                        {/* Visual Mini Preview Card */}
                        <div className="lg:col-span-6 flex justify-center">
                            <div
                                className={`w-full max-w-[330px] bg-[#FFF9F0] rounded-3xl border-2 border-[#ffb700]/60 shadow-xl p-5 flex flex-col justify-between gap-4 ${
                                    exportFormat === 'story' ? 'aspect-[9/16]' : 'aspect-[4/5]'
                                }`}
                            >
                                <div className="flex items-center justify-between">
                                    <span className="bg-[#ffb700] text-[#2D2926] text-[9px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full">
                                        WatchersHive
                                    </span>
                                    <span className="bg-white text-[#2D2926] border border-[#E5E5E5] text-[9px] font-black px-2.5 py-1 rounded-full">
                                        {data.year} REWIND
                                    </span>
                                </div>

                                <div>
                                    <h3 className="text-lg font-black text-[#2D2926] leading-tight truncate">
                                        {data.user.displayName || data.user.username}’s {data.year}
                                    </h3>
                                    <p className="text-[11px] font-bold text-[#525252]">
                                        {data.summary.totalWatches} Titles · Avg ★ {data.summary.averageRating || '—'}
                                    </p>
                                </div>

                                {/* Mini Poster Strip */}
                                <div className="grid grid-cols-3 gap-2">
                                    {data.favorites.topRatedOverall.slice(0, 3).map((item, i) => (
                                        <div key={item.id} className="bg-white rounded-xl border border-[#E5E5E5] overflow-hidden">
                                            <div className="aspect-[2/3] bg-[#FFF3E0] relative">
                                                {item.posterPath && (
                                                    <img
                                                        src={`${TMDB_W342}${item.posterPath}`}
                                                        alt={item.title}
                                                        className="w-full h-full object-cover"
                                                    />
                                                )}
                                                <span className="absolute top-1 left-1 bg-[#ffb700] text-[#2D2926] text-[8px] font-black px-1.5 py-0.5 rounded-full">
                                                    #{i + 1}
                                                </span>
                                            </div>
                                            <p className="text-[9px] font-black text-[#2D2926] truncate p-1.5">{item.title}</p>
                                        </div>
                                    ))}
                                </div>

                                {/* Compact Influencer & Genre pills */}
                                <div className="grid grid-cols-2 gap-2">
                                    <div className="bg-white p-2.5 rounded-xl border border-[#E5E5E5]">
                                        <span className="text-[8px] font-black uppercase text-[#737373] block">Top Influencer</span>
                                        <span className="text-[11px] font-black text-[#2D2926] truncate block">
                                            {data.influencers.bestSuggester
                                                ? `@${data.influencers.bestSuggester.username}`
                                                : (data.influencers.mostSuggestedBy ? `@${data.influencers.mostSuggestedBy.username}` : '—')}
                                        </span>
                                    </div>
                                    <div className="bg-white p-2.5 rounded-xl border border-[#E5E5E5]">
                                        <span className="text-[8px] font-black uppercase text-[#737373] block">Top Genre</span>
                                        <span className="text-[11px] font-black text-[#2D2926] truncate block">
                                            {data.genres.favoriteGenres[0]?.name || '—'}
                                        </span>
                                    </div>
                                </div>

                                <div className="bg-[#2D2926] text-[#ffb700] px-3 py-2 rounded-xl flex items-center justify-between text-[10px] font-black">
                                    <span>WATCHERSHIVE.COM</span>
                                    <span>@{data.user.username}</span>
                                </div>
                            </div>
                        </div>

                        {/* Share Controls */}
                        <div className="lg:col-span-6 bg-white rounded-3xl border border-[#E5E5E5] p-6 space-y-5 shadow-xs">
                            <div>
                                <h3 className="text-xl font-black text-[#2D2926]">Share Your {data.year} Review</h3>
                                <p className="text-xs font-medium text-[#525252] mt-1">
                                    Export high-resolution cards tailored for Instagram Stories (9:16), Instagram Feed Posts (4:5), or share your interactive link directly with friends.
                                </p>
                            </div>

                            {/* Aspect Ratio Toggle */}
                            <div>
                                <span className="text-[10px] font-black uppercase tracking-wider text-[#737373] block mb-2">
                                    Card Format
                                </span>
                                <div className="grid grid-cols-2 gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setExportFormat('story')}
                                        className={`py-2.5 px-3 rounded-xl border text-xs font-black cursor-pointer transition-all ${
                                            exportFormat === 'story' ? 'bg-[#ffb700] text-[#2D2926] border-[#e59700]' : 'bg-[#FFF9F0] text-[#525252] border-[#E5E5E5]'
                                        }`}
                                    >
                                        Instagram Story (9:16)
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setExportFormat('post')}
                                        className={`py-2.5 px-3 rounded-xl border text-xs font-black cursor-pointer transition-all ${
                                            exportFormat === 'post' ? 'bg-[#ffb700] text-[#2D2926] border-[#e59700]' : 'bg-[#FFF9F0] text-[#525252] border-[#E5E5E5]'
                                        }`}
                                    >
                                        Post / Carousel (4:5)
                                    </button>
                                </div>
                            </div>

                            <div className="space-y-2.5 pt-1">
                                <button
                                    type="button"
                                    disabled={isExporting}
                                    onClick={() => handleShareCard('summary', exportFormat)}
                                    className="w-full py-3.5 px-4 bg-[#ffb700] hover:bg-[#e59700] text-[#2D2926] font-black text-xs uppercase tracking-wider rounded-2xl shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                                >
                                    <span className="material-symbols-outlined text-lg">ios_share</span>
                                    <span>{isExporting ? 'Rendering Card...' : `Share ${exportFormat === 'story' ? 'Instagram Story' : 'Post'} Card`}</span>
                                </button>

                                <button
                                    type="button"
                                    disabled={isExporting}
                                    onClick={() => handleDownloadCard('summary', exportFormat)}
                                    className="w-full py-3 px-4 bg-[#FFF9F0] hover:bg-[#FFF3E0] text-[#2D2926] border border-[#E5E5E5] font-black text-xs uppercase tracking-wider rounded-2xl transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                                >
                                    <span className="material-symbols-outlined text-lg">download</span>
                                    <span>Download PNG Image</span>
                                </button>

                                <button
                                    type="button"
                                    onClick={handleCopyLink}
                                    className="w-full py-3 px-4 bg-white hover:bg-stone-50 text-[#2D2926] border border-[#E5E5E5] font-black text-xs uppercase tracking-wider rounded-2xl transition-all flex items-center justify-center gap-2 cursor-pointer"
                                >
                                    <span className="material-symbols-outlined text-lg">link</span>
                                    <span>Share Review Link</span>
                                </button>
                            </div>
                        </div>
                    </div>
                );

            default:
                return null;
        }
    };

    return (
        <div className="space-y-6">
            {/* Top Toolbar: Year Selector, View Mode, Pause, Share Current Slide */}
            <div className="bg-white rounded-3xl border border-[#ffb700]/35 p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-black text-[#2D2926] uppercase tracking-wider px-2">
                        {data.year} Rewind
                    </span>
                    {data.availableYears.length > 1 && onYearChange && (
                        <select
                            aria-label="Select review year"
                            value={data.year}
                            onChange={(e) => onYearChange(Number(e.target.value))}
                            className="bg-[#FFF9F0] border border-[#E5E5E5] rounded-xl px-3 py-1.5 text-xs font-black text-[#2D2926] outline-none cursor-pointer"
                        >
                            {data.availableYears.map((y) => (
                                <option key={y} value={y}>{y}</option>
                            ))}
                        </select>
                    )}
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                    <div className="flex bg-[#FFF9F0] p-1 rounded-xl border border-[#E5E5E5]">
                        <button
                            type="button"
                            onClick={() => setViewMode('slideshow')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-black cursor-pointer transition-all ${
                                viewMode === 'slideshow' ? 'bg-[#ffb700] text-[#2D2926]' : 'text-[#525252]'
                            }`}
                        >
                            Slideshow
                        </button>
                        <button
                            type="button"
                            onClick={() => setViewMode('cards')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-black cursor-pointer transition-all ${
                                viewMode === 'cards' ? 'bg-[#ffb700] text-[#2D2926]' : 'text-[#525252]'
                            }`}
                        >
                            All Cards
                        </button>
                    </div>

                    {viewMode === 'slideshow' && (
                        <button
                            type="button"
                            onClick={() => setIsPaused((p) => !p)}
                            className="px-3 py-1.5 rounded-xl bg-[#FFF9F0] border border-[#E5E5E5] text-xs font-black text-[#2D2926] flex items-center gap-1 cursor-pointer"
                            aria-label={isPaused ? 'Resume slideshow' : 'Pause slideshow'}
                        >
                            <span className="material-symbols-outlined text-base">
                                {isPaused ? 'play_arrow' : 'pause'}
                            </span>
                            <span>{isPaused ? 'Play' : 'Pause'}</span>
                        </button>
                    )}

                    <button
                        type="button"
                        onClick={handleCopyLink}
                        className="px-3.5 py-1.5 rounded-xl bg-[#ffb700] hover:bg-[#e59700] text-[#2D2926] text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-xs"
                    >
                        <span className="material-symbols-outlined text-base">share</span>
                        <span>Share Link</span>
                    </button>
                </div>
            </div>

            {toastMsg && (
                <div className="bg-[#ffb700] text-[#2D2926] font-black text-xs px-4 py-2.5 rounded-2xl text-center shadow-sm">
                    {toastMsg}
                </div>
            )}

            {viewMode === 'slideshow' ? (
                <div
                    className="bg-[#FFF9F0] rounded-[32px] border border-[#ffb700]/45 p-4 sm:p-8 shadow-md relative"
                    onTouchStart={(e) => { touchStartX.current = e.touches[0].clientX; }}
                    onTouchEnd={(e) => {
                        if (touchStartX.current === null) return;
                        const delta = e.changedTouches[0].clientX - touchStartX.current;
                        touchStartX.current = null;
                        if (delta < -45) goNext();
                        else if (delta > 45) goPrev();
                    }}
                >
                    {/* Story Progress Segments */}
                    <div className="grid grid-cols-5 gap-2 mb-6" role="tablist" aria-label="Year-End Review Slides">
                        {SLIDES.map((s, idx) => (
                            <button
                                key={s.id}
                                type="button"
                                role="tab"
                                aria-selected={activeSlide === idx}
                                aria-label={s.label}
                                onClick={() => setActiveSlide(idx)}
                                className="flex flex-col gap-1.5 text-left cursor-pointer group"
                            >
                                <div className="h-1.5 w-full rounded-full bg-[#E5E5E5] overflow-hidden">
                                    <div
                                        className={`h-full rounded-full transition-all duration-300 ${
                                            idx <= activeSlide ? 'bg-[#ffb700] w-full' : 'w-0'
                                        }`}
                                    />
                                </div>
                                <span className={`text-[10px] font-black truncate ${
                                    activeSlide === idx ? 'text-[#2D2926]' : 'text-[#737373] group-hover:text-[#2D2926]'
                                }`}>
                                    {s.label}
                                </span>
                            </button>
                        ))}
                    </div>

                    {/* Active Slide Body */}
                    <div className="min-h-[420px]">
                        {renderSlideContent(activeSlide)}
                    </div>

                    {/* Slide Footer Navigation & Per-Slide Share */}
                    <div className="mt-8 pt-5 border-t border-[#E5E5E5] flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={goPrev}
                                className="px-4 py-2 rounded-xl bg-white border border-[#E5E5E5] hover:border-[#ffb700] text-xs font-black text-[#2D2926] flex items-center gap-1 cursor-pointer"
                            >
                                <span className="material-symbols-outlined text-base">chevron_left</span>
                                <span>Prev</span>
                            </button>
                            <button
                                type="button"
                                onClick={goNext}
                                className="px-4 py-2 rounded-xl bg-[#ffb700] hover:bg-[#e59700] text-xs font-black text-[#2D2926] flex items-center gap-1 cursor-pointer"
                            >
                                <span>{activeSlide === SLIDES.length - 1 ? 'Start Over' : 'Next'}</span>
                                <span className="material-symbols-outlined text-base">chevron_right</span>
                            </button>
                        </div>

                        {activeSlide < SLIDES.length - 1 && (
                            <button
                                type="button"
                                disabled={isExporting}
                                onClick={() => handleShareCard(currentSlideKind, exportFormat)}
                                className="px-4 py-2 rounded-xl bg-white border border-[#ffb700]/60 hover:bg-[#FFF3E0] text-xs font-black text-[#2D2926] flex items-center gap-1.5 cursor-pointer"
                            >
                                <span className="material-symbols-outlined text-base">ios_share</span>
                                <span>Share This Slide as Card</span>
                            </button>
                        )}
                    </div>
                </div>
            ) : (
                /* All Cards View */
                <div className="space-y-8">
                    {SLIDES.slice(0, 4).map((s, idx) => (
                        <div key={s.id} className="bg-[#FFF9F0] rounded-[32px] border border-[#ffb700]/40 p-5 sm:p-7 shadow-xs">
                            <div className="flex items-center justify-between gap-3 mb-4">
                                <div>
                                    <span className="text-[10px] font-black uppercase tracking-widest text-[#737373] block">{s.eyebrow}</span>
                                    <h3 className="text-xl font-black text-[#2D2926]">{s.label}</h3>
                                </div>
                                <button
                                    type="button"
                                    disabled={isExporting}
                                    onClick={() => handleShareCard(s.id, 'story')}
                                    className="px-3.5 py-2 bg-[#ffb700] hover:bg-[#e59700] text-[#2D2926] rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer"
                                >
                                    <span className="material-symbols-outlined text-sm">ios_share</span>
                                    <span>Share Card</span>
                                </button>
                            </div>
                            {renderSlideContent(idx)}
                        </div>
                    ))}
                    <div className="bg-[#FFF9F0] rounded-[32px] border border-[#ffb700]/40 p-5 sm:p-7 shadow-xs">
                        {renderSlideContent(4)}
                    </div>
                </div>
            )}
        </div>
    );
};

export default YearEndReviewSlideshow;
