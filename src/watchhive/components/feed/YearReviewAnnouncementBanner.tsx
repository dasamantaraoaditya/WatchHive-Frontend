import React from 'react';
import { motion } from 'framer-motion';

interface YearReviewAnnouncementBannerProps {
    year: number;
    onOpen: () => void;
    onDismiss: () => void;
}

export const YEAR_REVIEW_BANNER_KEY = (year: number) => `year_review_${year}`;

export function getYearReviewLocalStorageKey(userId: string, year: number): string {
    return `wh_dismissed_year_review_${year}_${userId}`;
}

export function markYearReviewBannerDismissedLocally(userId: string, year: number): void {
    try {
        localStorage.setItem(getYearReviewLocalStorageKey(userId, year), 'true');
    } catch {
        // Ignore storage errors (e.g. private browsing restrictions)
    }
}

export const YearReviewAnnouncementBanner: React.FC<YearReviewAnnouncementBannerProps> = ({
    year,
    onOpen,
    onDismiss,
}) => {
    return (
        <motion.section
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22 }}
            aria-label={`${year} Year-End Review Announcement`}
            className="relative overflow-hidden rounded-3xl border-2 border-[#FFB700] bg-gradient-to-br from-[#FFF9F0] via-[#FFF3E0] to-[#FFE7B3] p-5 sm:p-6 shadow-md"
        >
            <button
                type="button"
                onClick={onDismiss}
                aria-label="Dismiss Year-End Review banner"
                title="Dismiss"
                className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-white/80 hover:bg-white border border-[#E5E5E5] text-[#2D2926] flex items-center justify-center transition-colors cursor-pointer"
            >
                <span className="material-symbols-outlined text-[18px]">close</span>
            </button>

            <div className="flex items-start gap-3.5 pr-8">
                <div className="w-11 h-11 rounded-2xl bg-[#FFB700] text-[#2D2926] flex items-center justify-center shrink-0 shadow-xs">
                    <span className="material-symbols-outlined text-[24px]">auto_awesome</span>
                </div>

                <div className="flex-1 min-w-0">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FFB700]/25 text-[#2D2926] text-[10px] font-black uppercase tracking-[0.12em] mb-1.5">
                        <span>New Feature · {year} Rewind</span>
                    </div>

                    <h2 className="text-lg sm:text-xl font-black text-[#2D2926] tracking-tight leading-snug">
                        Your {year} Year-End Review is Ready
                    </h2>

                    <p className="mt-1.5 text-sm text-[#2D2926]/85 font-medium leading-relaxed">
                        See everything you watched in {year}, top genres, and friends who inspired your queue.
                    </p>

                    <div className="mt-3 rounded-2xl bg-white/85 border border-[#FFB700]/40 px-3.5 py-2.5 text-xs text-[#2D2926] space-y-1">
                        <p className="font-bold">
                            <span className="font-black">Where to find it anytime:</span> Profile → <span className="underline decoration-[#FFB700] decoration-2">Show Your Year-End Review</span>
                        </p>
                        <p className="text-[#525252] font-semibold">
                            <span className="font-black text-[#2D2926]">How to share:</span> Swipe to Slide 5 (or tap Share on any card) to export Story / Post cards or copy your link.
                        </p>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2.5">
                        <button
                            type="button"
                            onClick={onOpen}
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#FFB700] hover:bg-[#E59700] text-[#2D2926] font-black text-xs shadow-xs transition-all cursor-pointer active:scale-[0.98]"
                        >
                            <span className="material-symbols-outlined text-[17px]">play_circle</span>
                            <span>View &amp; Share {year} Review</span>
                        </button>
                        <button
                            type="button"
                            onClick={onDismiss}
                            className="px-3.5 py-2.5 rounded-xl bg-white/80 hover:bg-white border border-[#E5E5E5] text-[#525252] hover:text-[#2D2926] font-bold text-xs transition-colors cursor-pointer"
                        >
                            Got it
                        </button>
                    </div>
                </div>
            </div>
        </motion.section>
    );
};
