import { YearReviewData, yearReviewService } from '../services/yearReview.service';

export type YearReviewCardKind = 'overview' | 'influencers' | 'genres' | 'favorites' | 'summary';
export type YearReviewExportFormat = 'story' | 'post';

function drawRoundedRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.closePath();
}

function loadCorsImage(url: string): Promise<HTMLImageElement | null> {
    return new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        const timer = setTimeout(() => resolve(null), 5000);
        img.onload = () => {
            clearTimeout(timer);
            resolve(img);
        };
        img.onerror = () => {
            clearTimeout(timer);
            resolve(null);
        };
        img.src = url;
    });
}

function drawTruncatedText(
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    maxWidth: number
) {
    let display = text;
    while (display.length > 1 && ctx.measureText(display).width > maxWidth) {
        display = `${display.slice(0, -2)}…`;
    }
    ctx.fillText(display, x, y);
}

/**
 * Generates a high-resolution PNG Blob for Instagram Stories (1080x1920) or Feed Posts (1080x1350)
 * strictly following the Warm Honey & Cream + Golden Contrast aesthetic (#FFB700, #FFF9F0, #2D2926).
 */
export async function generateYearReviewCardBlob(
    data: YearReviewData,
    kind: YearReviewCardKind,
    format: YearReviewExportFormat
): Promise<Blob> {
    const width = 1080;
    const height = format === 'story' ? 1920 : 1350;
    const isStory = format === 'story';

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D unavailable');

    // 1. Warm Cream Background (#FFF9F0) with soft Honey Gold radial highlights
    ctx.fillStyle = '#FFF9F0';
    ctx.fillRect(0, 0, width, height);

    const topGlow = ctx.createRadialGradient(width * 0.85, height * 0.12, 40, width * 0.85, height * 0.12, 520);
    topGlow.addColorStop(0, 'rgba(255, 183, 0, 0.28)');
    topGlow.addColorStop(1, 'rgba(255, 249, 240, 0)');
    ctx.fillStyle = topGlow;
    ctx.fillRect(0, 0, width, height);

    const bottomGlow = ctx.createRadialGradient(width * 0.15, height * 0.88, 40, width * 0.15, height * 0.88, 520);
    bottomGlow.addColorStop(0, 'rgba(255, 218, 64, 0.24)');
    bottomGlow.addColorStop(1, 'rgba(255, 249, 240, 0)');
    ctx.fillStyle = bottomGlow;
    ctx.fillRect(0, 0, width, height);

    // Respect Instagram Story top/bottom safe margins when in 9:16 mode
    const topMargin = isStory ? 220 : 72;
    const bottomMargin = isStory ? 180 : 64;
    const padX = 72;
    const innerW = width - padX * 2;

    // 2. Top Brand Pill + Year Pill
    drawRoundedRect(ctx, padX, topMargin, 280, 54, 27);
    ctx.fillStyle = '#FFB700';
    ctx.fill();
    ctx.fillStyle = '#2D2926';
    ctx.font = '800 22px Inter, system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText('WATCHERSHIVE', padX + 28, topMargin + 27);

    drawRoundedRect(ctx, width - padX - 180, topMargin, 180, 54, 27);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#E5E5E5';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#2D2926';
    ctx.font = '900 24px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${data.year} REWIND`, width - padX - 90, topMargin + 27);
    ctx.textAlign = 'left';

    // 3. Headline
    const headerY = topMargin + 96;
    ctx.fillStyle = '#2D2926';
    ctx.font = '900 50px Inter, system-ui, sans-serif';
    const headlines: Record<YearReviewCardKind, string> = {
        overview: `${data.user.displayName || data.user.username}'s ${data.year}`,
        influencers: 'Top Hive Influencers',
        genres: 'Genres I Lived In',
        favorites: 'My Top-Rated Favorites',
        summary: `${data.year} Year in Cinema`,
    };
    drawTruncatedText(ctx, headlines[kind], padX, headerY, innerW);

    ctx.fillStyle = '#525252';
    ctx.font = '600 26px Inter, system-ui, sans-serif';
    ctx.fillText(`@${data.user.username}  •  ${data.summary.totalWatches} Titles Logged`, padX, headerY + 52);

    const contentTop = headerY + 110;
    const contentBottom = height - bottomMargin - 90;
    const contentH = contentBottom - contentTop;

    // Helper for card surface
    const drawCard = (x: number, y: number, w: number, h: number, highlight = false) => {
        drawRoundedRect(ctx, x, y, w, h, 32);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.strokeStyle = highlight ? '#FFB700' : '#E5E5E5';
        ctx.lineWidth = highlight ? 4 : 2;
        ctx.stroke();
    };

    // Preload poster images needed for favorites / influencers / summary
    const posterTargets = data.favorites.topRatedOverall.slice(0, 4);
    const loadedPosters = await Promise.all(
        posterTargets.map((item) => {
            const url = yearReviewService.getPosterProxyUrl(item.posterPath, 'w342');
            return url ? loadCorsImage(url) : Promise.resolve(null);
        })
    );

    if (kind === 'overview' || kind === 'summary') {
        // Stat Row
        const statCardH = isStory ? 210 : 170;
        const gap = 22;
        const statW = (innerW - gap * 2) / 3;
        const stats = [
            { label: 'WATCHED', value: `${data.summary.totalWatches}`, sub: `${data.summary.moviesCount}M · ${data.summary.tvShowsCount}TV` },
            { label: 'AVG RATING', value: data.summary.averageRating > 0 ? `★ ${data.summary.averageRating}` : '—', sub: `${data.summary.ratedCount} Rated` },
            { label: 'PEAK MONTH', value: data.summary.topMonth?.month || '—', sub: `${data.summary.topMonth?.count || 0} Logged` },
        ];
        stats.forEach((st, idx) => {
            const sx = padX + idx * (statW + gap);
            drawCard(sx, contentTop, statW, statCardH, idx === 0);
            ctx.fillStyle = '#737373';
            ctx.font = '800 20px Inter, system-ui, sans-serif';
            ctx.fillText(st.label, sx + 28, contentTop + 44);
            ctx.fillStyle = '#2D2926';
            ctx.font = '900 54px Inter, system-ui, sans-serif';
            ctx.fillText(st.value, sx + 28, contentTop + 108);
            ctx.fillStyle = '#525252';
            ctx.font = '600 22px Inter, system-ui, sans-serif';
            ctx.fillText(st.sub, sx + 28, contentTop + statCardH - 34);
        });

        // Favorites Strip
        const favY = contentTop + statCardH + 28;
        const favH = isStory ? 500 : 380;
        drawCard(padX, favY, innerW, favH);
        ctx.fillStyle = '#2D2926';
        ctx.font = '900 28px Inter, system-ui, sans-serif';
        ctx.fillText('TOP-RATED FAVORITES', padX + 32, favY + 46);

        const items = data.favorites.topRatedOverall.slice(0, 3);
        if (items.length === 0) {
            ctx.fillStyle = '#737373';
            ctx.font = '600 26px Inter, system-ui, sans-serif';
            ctx.fillText('No favorites logged yet this year.', padX + 32, favY + 120);
        } else {
            const posterGap = 24;
            const colW = (innerW - 64 - posterGap * 2) / 3;
            const imgH = favH - 155;
            items.forEach((item, idx) => {
                const px = padX + 32 + idx * (colW + posterGap);
                const py = favY + 84;
                drawRoundedRect(ctx, px, py, colW, imgH, 20);
                ctx.fillStyle = '#FFF3E0';
                ctx.fill();

                const img = loadedPosters[idx];
                if (img) {
                    ctx.save();
                    drawRoundedRect(ctx, px, py, colW, imgH, 20);
                    ctx.clip();
                    ctx.drawImage(img, px, py, colW, imgH);
                    ctx.restore();
                } else {
                    ctx.fillStyle = '#2D2926';
                    ctx.font = '800 24px Inter, system-ui, sans-serif';
                    drawTruncatedText(ctx, item.title, px + 14, py + imgH / 2, colW - 28);
                }

                // Rating pill
                if (item.rating != null) {
                    drawRoundedRect(ctx, px + 12, py + 12, 92, 38, 19);
                    ctx.fillStyle = '#FFB700';
                    ctx.fill();
                    ctx.fillStyle = '#2D2926';
                    ctx.font = '900 20px Inter, system-ui, sans-serif';
                    ctx.fillText(`★ ${item.rating}`, px + 24, py + 32);
                }

                ctx.fillStyle = '#2D2926';
                ctx.font = '800 22px Inter, system-ui, sans-serif';
                drawTruncatedText(ctx, `#${idx + 1} ${item.title}`, px, py + imgH + 34, colW);
            });
        }

        // Bottom Twin Cards: Top Influencer + Top Genres
        const bottomRowY = favY + favH + 28;
        const bottomRowH = Math.max(220, contentBottom - bottomRowY);
        const halfW = (innerW - 24) / 2;

        drawCard(padX, bottomRowY, halfW, bottomRowH, true);
        ctx.fillStyle = '#737373';
        ctx.font = '800 20px Inter, system-ui, sans-serif';
        ctx.fillText('TOP INFLUENCERS', padX + 28, bottomRowY + 42);
        const mostUser = data.influencers.mostSuggestedBy;
        const bestUser = data.influencers.bestSuggester;
        ctx.fillStyle = '#2D2926';
        ctx.font = '900 26px Inter, system-ui, sans-serif';
        drawTruncatedText(
            ctx,
            mostUser ? `Most: @${mostUser.username} (${mostUser.suggestedCount})` : 'Most: —',
            padX + 28,
            bottomRowY + 96,
            halfW - 56
        );
        drawTruncatedText(
            ctx,
            bestUser ? `Best: @${bestUser.username}${bestUser.avgRating ? ` (★${bestUser.avgRating})` : ''}` : 'Best: —',
            padX + 28,
            bottomRowY + 148,
            halfW - 56
        );

        drawCard(padX + halfW + 24, bottomRowY, halfW, bottomRowH);
        ctx.fillStyle = '#737373';
        ctx.font = '800 20px Inter, system-ui, sans-serif';
        ctx.fillText('FAVORITE GENRES', padX + halfW + 52, bottomRowY + 42);
        const topGenres = data.genres.favoriteGenres.slice(0, 3);
        ctx.fillStyle = '#2D2926';
        ctx.font = '900 26px Inter, system-ui, sans-serif';
        topGenres.forEach((g, i) => {
            drawTruncatedText(
                ctx,
                `${i + 1}. ${g.name} (${g.count})`,
                padX + halfW + 52,
                bottomRowY + 92 + i * 44,
                halfW - 56
            );
        });
        if (topGenres.length === 0) {
            ctx.fillText('Explore more genres!', padX + halfW + 52, bottomRowY + 96);
        }
    } else if (kind === 'influencers') {
        const cardH = Math.min(270, (contentH - 60) / 3);
        const most = data.influencers.mostSuggestedBy;
        const best = data.influencers.bestSuggester;

        drawCard(padX, contentTop, innerW, cardH, true);
        ctx.fillStyle = '#737373';
        ctx.font = '800 22px Inter, system-ui, sans-serif';
        ctx.fillText('SUGGESTED YOU THE MOST', padX + 36, contentTop + 52);
        ctx.fillStyle = '#2D2926';
        ctx.font = '900 44px Inter, system-ui, sans-serif';
        drawTruncatedText(ctx, most ? (most.displayName || `@${most.username}`) : 'No suggestions yet', padX + 36, contentTop + 120, innerW - 72);
        ctx.fillStyle = '#525252';
        ctx.font = '700 26px Inter, system-ui, sans-serif';
        if (most) {
            drawTruncatedText(ctx, `@${most.username} • ${most.suggestedCount} picks • ${most.watchedCount} watched`, padX + 36, contentTop + 178, innerW - 72);
        }

        const secondY = contentTop + cardH + 24;
        drawCard(padX, secondY, innerW, cardH, true);
        ctx.fillStyle = '#737373';
        ctx.font = '800 22px Inter, system-ui, sans-serif';
        ctx.fillText('GAVE YOU THE BEST SUGGESTIONS', padX + 36, secondY + 52);
        ctx.fillStyle = '#2D2926';
        ctx.font = '900 44px Inter, system-ui, sans-serif';
        drawTruncatedText(ctx, best ? (best.displayName || `@${best.username}`) : 'Rate suggested titles to unlock', padX + 36, secondY + 120, innerW - 72);
        ctx.fillStyle = '#525252';
        ctx.font = '700 26px Inter, system-ui, sans-serif';
        if (best) {
            const bestPickText = best.bestPick ? ` • Best: ${best.bestPick.title}` : '';
            drawTruncatedText(ctx, `@${best.username}${best.avgRating ? ` • Avg ★ ${best.avgRating}/10` : ''}${bestPickText}`, padX + 36, secondY + 178, innerW - 72);
        }

        const listY = secondY + cardH + 24;
        const listH = Math.max(220, contentBottom - listY);
        drawCard(padX, listY, innerW, listH);
        ctx.fillStyle = '#2D2926';
        ctx.font = '900 26px Inter, system-ui, sans-serif';
        ctx.fillText('LEADERBOARD', padX + 36, listY + 48);
        data.influencers.topInfluencers.slice(0, 4).forEach((inf, idx) => {
            const rowY = listY + 98 + idx * 54;
            ctx.fillStyle = '#2D2926';
            ctx.font = '800 25px Inter, system-ui, sans-serif';
            drawTruncatedText(
                ctx,
                `#${idx + 1}  @${inf.username} — ${inf.suggestedCount} picks (${inf.watchedCount} watched${inf.avgRating ? ` · ★${inf.avgRating}` : ''})`,
                padX + 36,
                rowY,
                innerW - 72
            );
        });
    } else if (kind === 'genres') {
        const topCardH = 260;
        drawCard(padX, contentTop, innerW, topCardH, true);
        ctx.fillStyle = '#737373';
        ctx.font = '800 22px Inter, system-ui, sans-serif';
        ctx.fillText('FAVORITE GENRES', padX + 36, contentTop + 48);
        data.genres.favoriteGenres.forEach((g, idx) => {
            ctx.fillStyle = '#2D2926';
            ctx.font = idx === 0 ? '900 42px Inter, system-ui, sans-serif' : '800 30px Inter, system-ui, sans-serif';
            drawTruncatedText(
                ctx,
                `#${idx + 1} ${g.name} — ${g.count} titles (${g.percentage}%)${g.avgRating ? ` · ★${g.avgRating}` : ''}`,
                padX + 36,
                contentTop + 106 + idx * 54,
                innerW - 72
            );
        });

        const allY = contentTop + topCardH + 26;
        const allH = Math.max(240, contentBottom - allY);
        drawCard(padX, allY, innerW, allH);
        ctx.fillStyle = '#737373';
        ctx.font = '800 22px Inter, system-ui, sans-serif';
        ctx.fillText(`ALL GENRES WATCHED (${data.genres.allGenres.length})`, padX + 36, allY + 48);

        data.genres.allGenres.slice(0, 10).forEach((g, idx) => {
            const ry = allY + 98 + idx * 52;
            ctx.fillStyle = '#2D2926';
            ctx.font = '800 24px Inter, system-ui, sans-serif';
            ctx.fillText(g.name, padX + 36, ry);
            const barX = padX + 260;
            const barMaxW = innerW - 380;
            const fillW = Math.max(24, (g.percentage / 100) * barMaxW);
            drawRoundedRect(ctx, barX, ry - 12, barMaxW, 24, 12);
            ctx.fillStyle = '#FFF3E0';
            ctx.fill();
            drawRoundedRect(ctx, barX, ry - 12, fillW, 24, 12);
            ctx.fillStyle = '#FFB700';
            ctx.fill();
            ctx.fillStyle = '#2D2926';
            ctx.font = '800 22px Inter, system-ui, sans-serif';
            ctx.fillText(`${g.count}`, barX + barMaxW + 18, ry);
        });
    } else if (kind === 'favorites') {
        const items = data.favorites.topRatedOverall.slice(0, 4);
        const cols = 2;
        const gap = 24;
        const cardW = (innerW - gap) / cols;
        const cardH = Math.floor((contentH - gap) / 2);

        items.forEach((item, idx) => {
            const col = idx % cols;
            const row = Math.floor(idx / cols);
            const cx = padX + col * (cardW + gap);
            const cy = contentTop + row * (cardH + gap);
            drawCard(cx, cy, cardW, cardH, idx === 0);

            const posterW = cardW - 40;
            const posterH = cardH - 120;
            const px = cx + 20;
            const py = cy + 20;
            const img = loadedPosters[idx];
            if (img) {
                ctx.save();
                drawRoundedRect(ctx, px, py, posterW, posterH, 20);
                ctx.clip();
                ctx.drawImage(img, px, py, posterW, posterH);
                ctx.restore();
            } else {
                drawRoundedRect(ctx, px, py, posterW, posterH, 20);
                ctx.fillStyle = '#FFF3E0';
                ctx.fill();
            }

            if (item.rating != null) {
                drawRoundedRect(ctx, px + 14, py + 14, 108, 42, 21);
                ctx.fillStyle = '#FFB700';
                ctx.fill();
                ctx.fillStyle = '#2D2926';
                ctx.font = '900 22px Inter, system-ui, sans-serif';
                ctx.fillText(`★ ${item.rating}`, px + 28, py + 36);
            }

            ctx.fillStyle = '#2D2926';
            ctx.font = '900 26px Inter, system-ui, sans-serif';
            drawTruncatedText(ctx, `#${idx + 1} ${item.title}`, cx + 20, cy + posterH + 58, cardW - 40);
            ctx.fillStyle = '#525252';
            ctx.font = '700 20px Inter, system-ui, sans-serif';
            ctx.fillText(item.mediaType === 'tv' ? 'TV Series' : 'Movie', cx + 20, cy + posterH + 92);
        });
    }

    // 4. Footer Branding Bar
    const footerY = height - bottomMargin - 64;
    drawRoundedRect(ctx, padX, footerY, innerW, 64, 20);
    ctx.fillStyle = '#2D2926';
    ctx.fill();
    ctx.fillStyle = '#FFB700';
    ctx.font = '900 22px Inter, system-ui, sans-serif';
    ctx.fillText('WatchersHive Year-End Review', padX + 26, footerY + 32);
    ctx.fillStyle = '#FFF9F0';
    ctx.font = '700 20px Inter, system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`watchershive.com`, width - padX - 26, footerY + 32);
    ctx.textAlign = 'left';

    return new Promise((resolve, reject) => {
        canvas.toBlob((blob) => {
            if (blob) resolve(blob);
            else reject(new Error('Failed to render card PNG'));
        }, 'image/png', 0.95);
    });
}

export async function downloadYearReviewImage(
    data: YearReviewData,
    kind: YearReviewCardKind,
    format: YearReviewExportFormat
): Promise<void> {
    const blob = await generateYearReviewCardBlob(data, kind, format);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `watchershive-${data.year}-${kind}-${format}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function shareYearReviewCard(params: {
    data: YearReviewData;
    kind: YearReviewCardKind;
    format: YearReviewExportFormat;
    shareUrl: string;
}): Promise<'shared' | 'downloaded' | 'cancelled'> {
    const { data, kind, format, shareUrl } = params;
    const blob = await generateYearReviewCardBlob(data, kind, format);
    const file = new File([blob], `watchershive-${data.year}-${kind}-${format}.png`, { type: 'image/png' });
    const text = `🎬 Check out my ${data.year} WatchersHive Year-End Review! 🐝\n${data.summary.totalWatches} titles watched · ${shareUrl}`;

    if (typeof navigator !== 'undefined' && navigator.share && navigator.canShare?.({ files: [file] })) {
        try {
            await navigator.share({
                title: `${data.user.displayName || data.user.username}'s ${data.year} WatchersHive Review`,
                text,
                url: shareUrl,
                files: [file],
            });
            return 'shared';
        } catch (err: any) {
            if (err?.name === 'AbortError') return 'cancelled';
        }
    }

    // Fallback: download PNG ready for Instagram Stories / Post + copy link
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `watchershive-${data.year}-${kind}-${format}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    try {
        await navigator.clipboard?.writeText(shareUrl);
    } catch {
        // Ignore clipboard denial
    }
    return 'downloaded';
}
