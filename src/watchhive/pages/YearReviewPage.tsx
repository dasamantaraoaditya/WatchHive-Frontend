import React, { useEffect, useState } from 'react';
import { useParams, useSearchParams, useNavigate, Link } from 'react-router-dom';
import { useAuth, useUI } from '../contexts';
import { yearReviewService, YearReviewData } from '../services/yearReview.service';
import { userService } from '../services/userService';
import {
    YEAR_REVIEW_BANNER_KEY,
    markYearReviewBannerDismissedLocally,
} from '../components/feed/YearReviewAnnouncementBanner';
import { YearEndReviewSlideshow } from '../components/yearReview/YearEndReviewSlideshow';
import { PageLayout } from '../components/layout';
import { BeeLoader, ErrorState } from '../components/common';
import { useSeoMeta } from '../utils/seo';

export const YearReviewPage: React.FC = () => {
    const { year: yearParam, username } = useParams<{ year?: string; username?: string }>();
    const [searchParams, setSearchParams] = useSearchParams();
    const navigate = useNavigate();
    const { isAuthenticated, user, updateUser } = useAuth();
    const { setPageTitle, setPageIcon } = useUI();

    const parsedYear = yearParam
        ? parseInt(yearParam, 10)
        : (searchParams.get('year') ? parseInt(searchParams.get('year')!, 10) : new Date().getFullYear());
    const token = searchParams.get('token') || undefined;

    const [data, setData] = useState<YearReviewData | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const isPublicRoute = Boolean(username && username !== user?.username);

    useSeoMeta(
        {
            title: username
                ? `${data?.user?.displayName || `@${username}`}'s ${parsedYear} Year in Cinema — WatchersHive`
                : `${parsedYear} Year-End Review — WatchersHive`,
            description: username
                ? `See @${username}'s top-rated movies, favorite genres, and top friend suggestions from ${parsedYear} on WatchersHive.`
                : `Your personalized ${parsedYear} Year in Cinema on WatchersHive.`,
            canonicalPath: username
                ? `/watch-hive/year-review/${parsedYear}/${encodeURIComponent(username)}`
                : '/watch-hive/year-review',
            ogType: 'article',
            noindex: !username || Boolean(error),
        },
        [username, parsedYear, data?.user?.displayName, error]
    );

    useEffect(() => {
        setPageTitle(`${parsedYear} Year-End Review`);
        setPageIcon('auto_awesome');
    }, [parsedYear, setPageTitle, setPageIcon]);

    const loadReview = async (targetYear: number) => {
        setLoading(true);
        setError(null);
        try {
            const res = username
                ? await yearReviewService.getPublicYearReview(username, targetYear, token)
                : await yearReviewService.getMyYearReview(targetYear);
            setData(res);
        } catch (err: any) {
            const msg = err?.response?.data?.error || err?.message || 'Unable to load Year-End Review.';
            setError(msg);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadReview(parsedYear);
    }, [parsedYear, username, token]);

    // If owner opens their own Year-End Review via Profile or Notification, mark banner seen
    useEffect(() => {
        if (!isPublicRoute && user?.id) {
            const key = YEAR_REVIEW_BANNER_KEY(parsedYear);
            markYearReviewBannerDismissedLocally(user.id, parsedYear);
            if (!user.preferences?.dismissedAnnouncements?.[key]) {
                updateUser({
                    ...user,
                    preferences: {
                        ...(user.preferences || {}),
                        dismissedAnnouncements: {
                            ...(user.preferences?.dismissedAnnouncements || {}),
                            [key]: true,
                        },
                    },
                });
                userService.dismissAnnouncement(key).catch(() => {});
            }
        }
    }, [isPublicRoute, user?.id, parsedYear]);

    const handleYearChange = (nextYear: number) => {
        if (username) {
            const qs = token ? `?token=${encodeURIComponent(token)}` : '';
            navigate(`/watch-hive/year-review/${nextYear}/${encodeURIComponent(username)}${qs}`);
        } else {
            setSearchParams({ year: String(nextYear) });
        }
    };

    return (
        <PageLayout maxWidth="5xl" className="py-6 sm:py-10 font-sans">
            <div className="flex items-center justify-between gap-3 mb-6">
                <button
                    type="button"
                    onClick={() => navigate(isAuthenticated ? '/watch-hive/profile' : '/watch-hive')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-[#E5E5E5] hover:border-[#ffb700] text-xs font-black text-[#2D2926] cursor-pointer transition-all"
                >
                    <span className="material-symbols-outlined text-base">arrow_back</span>
                    <span>{isAuthenticated ? 'Back to Profile' : 'WatchersHive'}</span>
                </button>

                {!isAuthenticated && (
                    <Link
                        to="/watch-hive/signup"
                        className="px-4 py-2 rounded-xl bg-[#ffb700] text-[#2D2926] font-black text-xs shadow-xs"
                    >
                        Create Your Own Review
                    </Link>
                )}
            </div>

            {loading ? (
                <div className="py-24 flex justify-center">
                    <BeeLoader size="medium" message={`Curating ${parsedYear} Year-End Review...`} />
                </div>
            ) : error ? (
                <ErrorState
                    title="Year-End Review Unavailable"
                    message={error}
                    onRetry={() => loadReview(parsedYear)}
                />
            ) : data ? (
                <YearEndReviewSlideshow
                    data={data}
                    onYearChange={handleYearChange}
                    isPublicView={isPublicRoute}
                />
            ) : null}
        </PageLayout>
    );
};

export default YearReviewPage;
