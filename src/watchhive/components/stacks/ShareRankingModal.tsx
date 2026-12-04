import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import apiClient from '../../services/api';
import type { List, ListItem } from '../../services/lists.service';
import {
    renderRankingStoryCanvas,
    buildRankingShareUrl,
    buildLeaderboardShareText,
    type RankingShareLayout,
    type RankingShareOwner,
} from '../../utils/rankingShareCanvas';
import { BeeLoader } from '../common/BeeLoader';

export interface ShareRankingModalProps {
    isOpen: boolean;
    onClose: () => void;
    stack: List;
    items: ListItem[];
    owner?: RankingShareOwner | null;
}

export const ShareRankingModal: React.FC<ShareRankingModalProps> = ({
    isOpen,
    onClose,
    stack,
    items,
    owner,
}) => {
    const [layout, setLayout] = useState<RankingShareLayout>('leaderboard');
    const [enrichedItems, setEnrichedItems] = useState<ListItem[]>(items);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [posterBlob, setPosterBlob] = useState<Blob | null>(null);
    const [isGenerating, setIsGenerating] = useState(false);
    const [notice, setNotice] = useState<string | null>(null);

    const ownerId = owner?.id || stack.userId;
    const ownerUsername = owner?.username;
    const ownerDisplayName = owner?.displayName;
    const shareUrl = buildRankingShareUrl(ownerId, stack.id);

    // Body scroll lock
    useEffect(() => {
        if (!isOpen) return;
        const original = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        document.body.setAttribute('data-modal-open', 'true');
        return () => {
            document.body.style.overflow = original;
            document.body.removeAttribute('data-modal-open');
        };
    }, [isOpen]);

    // Enrich any items missing TMDB poster/title metadata so the exported collage/leaderboard always looks sharp
    useEffect(() => {
        if (!isOpen) return;
        let cancelled = false;

        const hydrateItems = async () => {
            const targetItems = items.slice(0, 10);
            const updated = await Promise.all(
                targetItems.map(async (item) => {
                    if (item.posterPath && item.title && !item.title.startsWith('Media #') && !item.title.startsWith('Movie #')) {
                        return item;
                    }
                    try {
                        const endpoint = item.mediaType === 'tv' ? 'tv' : 'movie';
                        const data: any = await apiClient.get(`/tmdb/${endpoint}/${item.tmdbId}`);
                        return {
                            ...item,
                            title: item.title || data.title || data.name || `Media #${item.tmdbId}`,
                            posterPath: item.posterPath || data.poster_path || null,
                            backdropPath: item.backdropPath || data.backdrop_path || null,
                            releaseDate: item.releaseDate || data.release_date || data.first_air_date || null,
                            voteAverage: item.voteAverage ?? data.vote_average ?? null,
                        };
                    } catch {
                        return item;
                    }
                })
            );
            if (!cancelled) {
                setEnrichedItems(updated);
            }
        };

        hydrateItems();
        return () => {
            cancelled = true;
        };
    }, [isOpen, items]);

    // Render crisp 1080x1920 Story PNG whenever layout or items update
    useEffect(() => {
        if (!isOpen) return;
        let cancelled = false;
        let createdObjectUrl: string | null = null;

        const generate = async () => {
            setIsGenerating(true);
            try {
                const blob = await renderRankingStoryCanvas({
                    stackId: stack.id,
                    stackName: stack.name,
                    stackDescription: stack.description,
                    items: enrichedItems,
                    owner: ownerId || ownerUsername || ownerDisplayName
                        ? { id: ownerId, username: ownerUsername, displayName: ownerDisplayName }
                        : { id: stack.userId },
                    layout,
                    shareUrl,
                });
                if (cancelled) return;
                createdObjectUrl = URL.createObjectURL(blob);
                setPosterBlob(blob);
                setPreviewUrl((prev) => {
                    if (prev) URL.revokeObjectURL(prev);
                    return createdObjectUrl;
                });
            } catch (err) {
                console.error('Failed to render ranking story card:', err);
            } finally {
                if (!cancelled) setIsGenerating(false);
            }
        };

        generate();
        return () => {
            cancelled = true;
            if (createdObjectUrl) {
                URL.revokeObjectURL(createdObjectUrl);
            }
        };
    }, [isOpen, layout, enrichedItems, stack.id, stack.name, stack.description, stack.userId, ownerId, ownerUsername, ownerDisplayName, shareUrl]);

    const showToast = useCallback((msg: string) => {
        setNotice(msg);
        setTimeout(() => setNotice(null), 3800);
    }, []);

    const safeFileSlug = (stack.name || 'rankings')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'rankings';

    const handleDownloadPng = useCallback(() => {
        if (!posterBlob) return;
        const url = URL.createObjectURL(posterBlob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `watchershive-${safeFileSlug}-${layout}.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showToast('Downloaded 1080×1920 Story PNG! Ready to post on Instagram Stories 📸');
    }, [posterBlob, safeFileSlug, layout, showToast]);

    const handleShareStory = async () => {
        // Always copy link so user can paste into Instagram Link Sticker seamlessly
        try {
            await navigator.clipboard.writeText(shareUrl);
        } catch {
            // ignore clipboard failure in non-HTTPS contexts
        }

        const shareText = buildLeaderboardShareText(stack.name, enrichedItems, shareUrl, owner);

        if (posterBlob && typeof navigator !== 'undefined' && navigator.share) {
            const file = new File([posterBlob], `watchershive-${safeFileSlug}-${layout}.png`, {
                type: 'image/png',
            });
            try {
                if (navigator.canShare && navigator.canShare({ files: [file] })) {
                    await navigator.share({
                        title: `WatchersHive: ${stack.name}`,
                        text: shareText,
                        files: [file],
                    });
                    showToast('Shared! Link copied to clipboard for Instagram Sticker 🔗');
                    return;
                }
            } catch (err: any) {
                if (err?.name === 'AbortError') return;
                console.warn('File share unavailable, falling back:', err);
            }
        }

        // Desktop / browser fallback: download PNG image + copy link
        if (posterBlob) {
            handleDownloadPng();
            return;
        }

        if (navigator.share) {
            try {
                await navigator.share({
                    title: `WatchersHive: ${stack.name}`,
                    text: shareText,
                    url: shareUrl,
                });
                showToast('Leaderboard shared! Link copied 📋');
                return;
            } catch (err: any) {
                if (err?.name === 'AbortError') return;
            }
        }

        try {
            await navigator.clipboard.writeText(shareText);
            showToast('Leaderboard & link copied to clipboard! 📋');
        } catch {
            // fallback
        }
    };

    const handleCopyLink = async () => {
        try {
            await navigator.clipboard.writeText(shareUrl);
            showToast('Stack link copied to clipboard! 📋');
        } catch {
            // fallback
        }
    };

    const handleShareText = async () => {
        const shareText = buildLeaderboardShareText(stack.name, enrichedItems, shareUrl, owner);
        if (navigator.share) {
            try {
                await navigator.share({
                    title: `WatchersHive: ${stack.name}`,
                    text: shareText,
                });
                return;
            } catch (err: any) {
                if (err?.name === 'AbortError') return;
            }
        }
        try {
            await navigator.clipboard.writeText(shareText);
            showToast('Leaderboard text copied to clipboard! 🏆');
        } catch {
            // fallback
        }
    };

    if (!isOpen) return null;

    const modal = (
        <div
            className="fixed inset-0 z-[4000] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-fadeIn"
            onClick={onClose}
            role="dialog"
            aria-modal="true"
            aria-label={`Share ${stack.name} leaderboard`}
        >
            <div
                className="relative w-full max-w-md bg-[#FFF9F0] rounded-3xl shadow-2xl border-2 border-[#FFB700]/40 overflow-hidden flex flex-col max-h-[94vh]"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="flex items-center justify-between px-5 pt-4 pb-2 border-b border-[#E5E5E5]">
                    <div>
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FFB700] text-[#262626] font-black text-[10px] tracking-wider uppercase shadow-2xs">
                            🏆 SHARE RANKINGS
                        </span>
                        <h3 className="text-base font-black text-[#262626] leading-tight mt-1 truncate max-w-[300px]">
                            {stack.name}
                        </h3>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="p-1.5 text-[#737373] hover:text-[#262626] hover:bg-black/5 rounded-full transition-colors cursor-pointer"
                        aria-label="Close share modal"
                    >
                        <span className="material-symbols-outlined">close</span>
                    </button>
                </div>

                {/* Layout Style Switcher (Leaderboard vs Collage) */}
                <div className="px-5 pt-3 pb-2">
                    <div className="grid grid-cols-2 gap-1.5 p-1 bg-white rounded-2xl border border-[#E5E5E5] shadow-2xs">
                        <button
                            type="button"
                            onClick={() => setLayout('leaderboard')}
                            className={`py-2 px-3 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                                layout === 'leaderboard'
                                    ? 'bg-[#FFB700] text-[#262626] shadow-xs'
                                    : 'text-[#737373] hover:text-[#262626]'
                            }`}
                        >
                            <span>🏆</span>
                            <span>Leaderboard</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setLayout('collage')}
                            className={`py-2 px-3 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                                layout === 'collage'
                                    ? 'bg-[#FFB700] text-[#262626] shadow-xs'
                                    : 'text-[#737373] hover:text-[#262626]'
                            }`}
                        >
                            <span>🎞️</span>
                            <span>Collage</span>
                        </button>
                    </div>
                    {stack.isPublic === false && (
                        <p className="mt-2 text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-1.5">
                            Private stack: the story image can still be shared, though visitors need Public visibility to open the link.
                        </p>
                    )}
                </div>

                {/* Toast Notice */}
                {notice && (
                    <div className="mx-5 mb-2 px-3 py-2 rounded-xl bg-[#FFB700] text-[#262626] text-xs font-bold flex items-center gap-2 shadow-sm">
                        <span>✨</span>
                        <span className="flex-1">{notice}</span>
                    </div>
                )}

                {/* Live 9:16 Preview */}
                <div className="px-5 py-2 overflow-y-auto flex-1 flex items-center justify-center">
                    <div className="relative w-full max-w-[270px] aspect-[9/16] rounded-2xl overflow-hidden border-2 border-[#FFB700]/50 shadow-xl bg-white flex items-center justify-center">
                        {previewUrl ? (
                            <img
                                src={previewUrl}
                                alt={`${stack.name} ${layout} story card`}
                                className="w-full h-full object-contain"
                            />
                        ) : (
                            <div className="flex flex-col items-center justify-center gap-2 p-6 text-center">
                                <BeeLoader size="small" />
                                <span className="text-xs font-bold text-[#737373]">Crafting your story card...</span>
                            </div>
                        )}
                        {isGenerating && previewUrl && (
                            <div className="absolute inset-0 bg-[#FFF9F0]/60 backdrop-blur-[1px] flex items-center justify-center">
                                <BeeLoader size="small" />
                            </div>
                        )}
                    </div>
                </div>

                {/* Actions */}
                <div className="px-5 pb-4 pt-2 flex flex-col gap-2 bg-[#FFF9F0] border-t border-[#E5E5E5]">
                    <button
                        type="button"
                        disabled={isGenerating || !posterBlob}
                        onClick={handleShareStory}
                        className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#FFB700] hover:bg-[#E59700] text-[#262626] font-black text-sm shadow-md transition-all active:scale-[0.98] disabled:opacity-50 cursor-pointer"
                    >
                        <span className="material-symbols-outlined text-[18px]">share</span>
                        <span>Share to Instagram / Stories</span>
                    </button>

                    <div className="grid grid-cols-3 gap-2">
                        <button
                            type="button"
                            disabled={!posterBlob}
                            onClick={handleDownloadPng}
                            className="flex items-center justify-center gap-1 py-2 px-2 rounded-xl bg-white hover:bg-[#FFF3E0] text-[#262626] font-bold text-xs border border-[#E5E5E5] transition-all cursor-pointer disabled:opacity-50"
                        >
                            <span className="material-symbols-outlined text-[15px] text-[#E59700]">download</span>
                            <span>Save PNG</span>
                        </button>
                        <button
                            type="button"
                            onClick={handleCopyLink}
                            className="flex items-center justify-center gap-1 py-2 px-2 rounded-xl bg-white hover:bg-[#FFF3E0] text-[#262626] font-bold text-xs border border-[#E5E5E5] transition-all cursor-pointer"
                        >
                            <span className="material-symbols-outlined text-[15px] text-[#E59700]">link</span>
                            <span>Copy Link</span>
                        </button>
                        <button
                            type="button"
                            onClick={handleShareText}
                            className="flex items-center justify-center gap-1 py-2 px-2 rounded-xl bg-white hover:bg-[#FFF3E0] text-[#262626] font-bold text-xs border border-[#E5E5E5] transition-all cursor-pointer"
                        >
                            <span className="material-symbols-outlined text-[15px] text-[#E59700]">format_list_numbered</span>
                            <span>Text List</span>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );

    return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
};

export default ShareRankingModal;
