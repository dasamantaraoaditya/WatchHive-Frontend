import QRCode from 'qrcode';
import type { ListItem } from '../services/lists.service';

export type RankingShareLayout = 'leaderboard' | 'collage';

export interface RankingShareOwner {
    id?: string;
    username?: string | null;
    displayName?: string | null;
    profilePictureUrl?: string | null;
}

export interface RankingShareCanvasOptions {
    stackId: string;
    stackName: string;
    stackDescription?: string | null;
    items: ListItem[];
    owner?: RankingShareOwner | null;
    layout: RankingShareLayout;
    shareUrl: string;
}

export const STORY_WIDTH = 1080;
export const STORY_HEIGHT = 1920;

export function buildRankingShareUrl(userId: string | undefined | null, stackId: string, origin?: string): string {
    const base = origin || (typeof window !== 'undefined' ? window.location.origin : 'https://www.watchershive.com');
    const cleanStackId = encodeURIComponent(stackId);
    if (userId && userId.trim().length > 0) {
        return `${base}/watch-hive/profile/${encodeURIComponent(userId.trim())}?tab=rankings&stackId=${cleanStackId}`;
    }
    return `${base}/watch-hive/rankings/${cleanStackId}`;
}

export function buildLeaderboardShareText(
    stackName: string,
    items: ListItem[],
    shareUrl: string,
    owner?: RankingShareOwner | null
): string {
    const authorLabel = (owner?.displayName || owner?.username || '').trim();
    const header = authorLabel
        ? `🏆 ${authorLabel}'s "${stackName}" Rankings on WatchersHive 🐝`
        : `🏆 My "${stackName}" Rankings on WatchersHive 🐝`;

    const medals = ['🥇', '🥈', '🥉'];
    const topItems = items.slice(0, 10);
    const lines = topItems.map((item, idx) => {
        const prefix = medals[idx] || `#${idx + 1}`;
        const rawRating = item.localRating ?? item.voteAverage;
        const ratingStr = rawRating != null && Number(rawRating) > 0
            ? ` (★ ${Number(rawRating).toFixed(1)})`
            : '';
        const yearStr = item.releaseDate ? ` (${String(item.releaseDate).slice(0, 4)})` : '';
        return `${prefix} #${idx + 1} ${item.title || `Media #${item.tmdbId}`}${yearStr}${ratingStr}`;
    });

    return [header, '', ...lines, '', `View full stack: ${shareUrl}`].join('\n');
}

/**
 * Splits items into balanced horizontal rows for the Collage layout.
 */
export function computeCollageRows<T>(items: T[]): T[][] {
    const count = items.length;
    if (count === 0) return [];
    if (count === 1) return [items];
    if (count === 2) return [items];
    if (count === 3) return [[items[0]], [items[1], items[2]]];
    if (count === 4) return [[items[0], items[1]], [items[2], items[3]]];
    if (count === 5) return [[items[0], items[1]], [items[2], items[3], items[4]]];
    if (count === 6) return [[items[0], items[1], items[2]], [items[3], items[4], items[5]]];
    if (count === 7) return [[items[0], items[1]], [items[2], items[3], items[4]], [items[5], items[6]]];
    if (count === 8) return [[items[0], items[1], items[2]], [items[3], items[4], items[5]], [items[6], items[7]]];
    if (count === 9) return [[items[0], items[1], items[2]], [items[3], items[4], items[5]], [items[6], items[7], items[8]]];
    // 10 items: top podium duo + two 4-card rows
    return [items.slice(0, 2), items.slice(2, 6), items.slice(6, 10)];
}

function loadCorsImage(url: string, timeoutMs = 6000): Promise<HTMLImageElement | null> {
    return new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        const timer = setTimeout(() => {
            img.onload = null;
            img.onerror = null;
            resolve(null);
        }, timeoutMs);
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

function drawRoundedRectPath(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
}

function fillRoundedRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    fill: string | CanvasGradient
) {
    drawRoundedRectPath(ctx, x, y, w, h, r);
    ctx.fillStyle = fill;
    ctx.fill();
}

function strokeRoundedRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    stroke: string,
    lineWidth = 2
) {
    drawRoundedRectPath(ctx, x, y, w, h, r);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
}

function drawCoverImage(
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    x: number,
    y: number,
    w: number,
    h: number,
    r = 0
) {
    ctx.save();
    if (r > 0) {
        drawRoundedRectPath(ctx, x, y, w, h, r);
        ctx.clip();
    }
    const imgRatio = img.width / img.height;
    const boxRatio = w / h;
    let drawW = w;
    let drawH = h;
    let drawX = x;
    let drawY = y;
    if (imgRatio > boxRatio) {
        drawW = h * imgRatio;
        drawX = x - (drawW - w) / 2;
    } else {
        drawH = w / imgRatio;
        drawY = y - (drawH - h) / 2;
    }
    ctx.drawImage(img, drawX, drawY, drawW, drawH);
    ctx.restore();
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
    if (ctx.measureText(text).width <= maxWidth) return text;
    let low = 0;
    let high = text.length;
    while (low < high) {
        const mid = Math.ceil((low + high) / 2);
        const candidate = `${text.slice(0, mid)}...`;
        if (ctx.measureText(candidate).width <= maxWidth) {
            low = mid;
        } else {
            high = mid - 1;
        }
    }
    return `${text.slice(0, low)}...`;
}

function wrapTitleLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines = 2): string[] {
    const words = text.trim().split(/\s+/);
    const lines: string[] = [];
    let current = '';

    for (const word of words) {
        const candidate = current ? `${current} ${word}` : word;
        if (ctx.measureText(candidate).width <= maxWidth) {
            current = candidate;
        } else {
            if (current) lines.push(current);
            current = word;
            if (lines.length === maxLines - 1) break;
        }
    }
    if (current && lines.length < maxLines) {
        lines.push(current);
    }
    // Truncate last line if overflow remains
    if (lines.length === maxLines) {
        const usedWordCount = lines.join(' ').split(/\s+/).length;
        if (usedWordCount < words.length) {
            lines[maxLines - 1] = truncateText(ctx, `${lines[maxLines - 1]}...`, maxWidth);
        } else {
            lines[maxLines - 1] = truncateText(ctx, lines[maxLines - 1], maxWidth);
        }
    }
    return lines;
}

function getRankBadgeColors(rank: number): { bg: string; fg: string; border: string; emoji: string } {
    if (rank === 1) return { bg: '#FFB700', fg: '#262626', border: '#E59700', emoji: '🥇' };
    if (rank === 2) return { bg: '#E2E8F0', fg: '#262626', border: '#CBD5E1', emoji: '🥈' };
    if (rank === 3) return { bg: '#D97706', fg: '#FFFFFF', border: '#B45309', emoji: '🥉' };
    return { bg: '#FFFFFF', fg: '#2D2926', border: '#E5E5E5', emoji: '' };
}

/**
 * Renders a 1080x1920 PNG Blob ready for Instagram Stories / Social Sharing.
 */
export async function renderRankingStoryCanvas(options: RankingShareCanvasOptions): Promise<Blob> {
    const { stackName, stackDescription, items, owner, layout, shareUrl } = options;
    const topItems = items.slice(0, 10);

    const canvas = document.createElement('canvas');
    canvas.width = STORY_WIDTH;
    canvas.height = STORY_HEIGHT;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
        throw new Error('Canvas 2D context unavailable');
    }

    // Load poster images + QR canvas in parallel
    const qrCanvas = document.createElement('canvas');
    const posterPromises = topItems.map((item) => {
        if (!item.posterPath) return Promise.resolve(null);
        const size = layout === 'collage' ? 'w342' : 'w185';
        return loadCorsImage(`https://image.tmdb.org/t/p/${size}${item.posterPath}`);
    });

    const backdropPath = topItems[0]?.backdropPath || topItems[0]?.posterPath;
    const backdropPromise = backdropPath
        ? loadCorsImage(`https://image.tmdb.org/t/p/w780${backdropPath}`)
        : Promise.resolve(null);

    const qrPromise = QRCode.toCanvas(qrCanvas, shareUrl, {
        width: 148,
        margin: 0,
        color: {
            dark: '#2D2926',
            light: '#FFFFFF',
        },
    }).catch(() => null);

    const [posterImages, backdropImg] = await Promise.all([
        Promise.all(posterPromises),
        backdropPromise,
        qrPromise,
    ]);

    // 1. Background Warm Honey & Cream Gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 0, STORY_HEIGHT);
    bgGrad.addColorStop(0, '#FFFDF7');
    bgGrad.addColorStop(0.5, '#FFF9F0');
    bgGrad.addColorStop(1, '#FFF3DE');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, STORY_WIDTH, STORY_HEIGHT);

    // Subtle washed backdrop of #1 item
    if (backdropImg) {
        ctx.save();
        ctx.globalAlpha = 0.08;
        drawCoverImage(ctx, backdropImg, 0, 0, STORY_WIDTH, STORY_HEIGHT);
        ctx.restore();
    }

    // Warm Honey Glow Orbs
    ctx.save();
    const topOrb = ctx.createRadialGradient(STORY_WIDTH - 80, 140, 20, STORY_WIDTH - 80, 140, 420);
    topOrb.addColorStop(0, 'rgba(255, 183, 0, 0.24)');
    topOrb.addColorStop(1, 'rgba(255, 183, 0, 0)');
    ctx.fillStyle = topOrb;
    ctx.fillRect(STORY_WIDTH - 520, 0, 520, 580);

    const botOrb = ctx.createRadialGradient(90, STORY_HEIGHT - 120, 20, 90, STORY_HEIGHT - 120, 440);
    botOrb.addColorStop(0, 'rgba(255, 218, 64, 0.22)');
    botOrb.addColorStop(1, 'rgba(255, 218, 64, 0)');
    ctx.fillStyle = botOrb;
    ctx.fillRect(0, STORY_HEIGHT - 560, 540, 560);
    ctx.restore();

    // Instagram Story Safe Zones:
    // Top safe start: ~290px (clears Instagram profile handle & close icon)
    // Bottom safe end: ~1695px (clears Instagram "Send message" reply bar)
    const padX = 56;
    const contentWidth = STORY_WIDTH - padX * 2;
    let cursorY = 278;

    // 2. Top Status Capsule Pill
    const statusLabel = layout === 'collage' ? '🎞️ TOP PICKS COLLAGE' : '🏆 TOP RANKINGS';
    const handleText = owner?.username
        ? `@${owner.username}`
        : owner?.displayName?.trim() || 'WatchersHive';

    ctx.font = '900 24px Inter, system-ui, -apple-system, sans-serif';
    const statusW = ctx.measureText(statusLabel).width;
    ctx.font = '700 24px Inter, system-ui, -apple-system, sans-serif';
    const handleW = Math.min(ctx.measureText(handleText).width, 320);

    const pillH = 60;
    const innerTagW = statusW + 34;
    const pillW = Math.min(contentWidth, innerTagW + handleW + 76);
    const pillX = (STORY_WIDTH - pillW) / 2;

    fillRoundedRect(ctx, pillX, cursorY, pillW, pillH, 30, 'rgba(255, 255, 255, 0.96)');
    strokeRoundedRect(ctx, pillX, cursorY, pillW, pillH, 30, 'rgba(255, 183, 0, 0.55)', 2.5);

    // Left badge inside capsule
    fillRoundedRect(ctx, pillX + 10, cursorY + 9, innerTagW, pillH - 18, 22, '#FFF3D6');
    strokeRoundedRect(ctx, pillX + 10, cursorY + 9, innerTagW, pillH - 18, 22, '#E59700', 2);
    ctx.font = '900 23px Inter, system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#995700';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(statusLabel, pillX + 10 + innerTagW / 2, cursorY + pillH / 2);

    // Dot + handle inside capsule
    const dotX = pillX + innerTagW + 26;
    ctx.beginPath();
    ctx.arc(dotX, cursorY + pillH / 2, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#737373';
    ctx.fill();

    ctx.font = '700 24px Inter, system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#2D2926';
    ctx.textAlign = 'left';
    ctx.fillText(truncateText(ctx, handleText, 310), dotX + 14, cursorY + pillH / 2);

    cursorY += pillH + 28;

    // 3. Stack Title & Subtitle
    ctx.font = '900 54px Inter, system-ui, -apple-system, sans-serif';
    const titleLines = wrapTitleLines(ctx, stackName || 'My Top Rankings', contentWidth - 20, 2);
    ctx.fillStyle = '#2D2926';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (const line of titleLines) {
        ctx.fillText(line, STORY_WIDTH / 2, cursorY);
        cursorY += 62;
    }

    const subtitleText = stackDescription && stackDescription.trim().length > 0
        ? truncateText(ctx, stackDescription.trim(), contentWidth - 40)
        : `TOP ${topItems.length} ${topItems.length === 1 ? 'PICK' : 'PICKS'} • CURATED LEADERBOARD`;
    ctx.font = '700 24px Inter, system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#737373';
    ctx.fillText(subtitleText, STORY_WIDTH / 2, cursorY + 4);
    cursorY += 46;

    // Bottom CTA Card geometry reserved from 1465 -> 1680
    const ctaTopY = 1468;
    const middleAreaTop = cursorY + 12;
    const middleAreaHeight = ctaTopY - middleAreaTop - 22;

    // 4. Center Content: Leaderboard OR Collage
    if (layout === 'leaderboard') {
        const count = topItems.length;
        if (count === 0) {
            fillRoundedRect(ctx, padX, middleAreaTop + 120, contentWidth, 240, 28, '#FFFFFF');
            strokeRoundedRect(ctx, padX, middleAreaTop + 120, contentWidth, 240, 28, '#E5E5E5', 2);
            ctx.font = '800 32px Inter, system-ui, sans-serif';
            ctx.fillStyle = '#737373';
            ctx.textAlign = 'center';
            ctx.fillText('No titles in this stack yet', STORY_WIDTH / 2, middleAreaTop + 225);
        } else {
            const gap = count <= 5 ? 18 : count <= 7 ? 14 : 10;
            const maxRowH = count <= 4 ? 148 : count <= 6 ? 124 : 92;
            const rawRowH = Math.floor((middleAreaHeight - gap * (count - 1)) / count);
            const rowH = Math.max(76, Math.min(maxRowH, rawRowH));
            const totalListH = rowH * count + gap * (count - 1);
            let rowY = middleAreaTop + Math.max(0, (middleAreaHeight - totalListH) / 2);

            for (let i = 0; i < count; i++) {
                const item = topItems[i];
                const rank = i + 1;
                const badge = getRankBadgeColors(rank);
                const isTop3 = rank <= 3;

                // Card surface
                fillRoundedRect(
                    ctx,
                    padX,
                    rowY,
                    contentWidth,
                    rowH,
                    22,
                    rank === 1 ? '#FFFBEB' : 'rgba(255, 255, 255, 0.96)'
                );
                strokeRoundedRect(
                    ctx,
                    padX,
                    rowY,
                    contentWidth,
                    rowH,
                    22,
                    rank === 1 ? '#FFB700' : isTop3 ? 'rgba(255, 183, 0, 0.45)' : '#E5E5E5',
                    rank === 1 ? 3 : 2
                );

                // Rank badge square
                const badgeSize = Math.min(58, rowH - 18);
                const badgeX = padX + 16;
                const badgeY = rowY + (rowH - badgeSize) / 2;
                fillRoundedRect(ctx, badgeX, badgeY, badgeSize, badgeSize, 14, badge.bg);
                strokeRoundedRect(ctx, badgeX, badgeY, badgeSize, badgeSize, 14, badge.border, 2);

                ctx.font = `900 ${badgeSize > 48 ? 24 : 20}px Inter, system-ui, sans-serif`;
                ctx.fillStyle = badge.fg;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(`#${rank}`, badgeX + badgeSize / 2, badgeY + badgeSize / 2);

                // Poster thumbnail
                const posterH = rowH - 14;
                const posterW = Math.round(posterH * (2 / 3));
                const posterX = badgeX + badgeSize + 14;
                const posterY = rowY + 7;
                const posterImg = posterImages[i];
                if (posterImg) {
                    drawCoverImage(ctx, posterImg, posterX, posterY, posterW, posterH, 10);
                } else {
                    fillRoundedRect(ctx, posterX, posterY, posterW, posterH, 10, '#FFF3E0');
                    ctx.font = '700 22px Inter, system-ui, sans-serif';
                    ctx.fillStyle = '#E59700';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText('🎬', posterX + posterW / 2, posterY + posterH / 2);
                }

                // Right rating badge (optional)
                const rawRating = item.localRating ?? item.voteAverage;
                const hasRating = rawRating != null && Number(rawRating) > 0;
                const ratingPillW = hasRating ? 112 : 0;

                // Title & subtitle metadata
                const textX = posterX + posterW + 18;
                const textMaxW = padX + contentWidth - textX - ratingPillW - 24;
                const titleText = `${item.title || `Media #${item.tmdbId}`}${badge.emoji ? ` ${badge.emoji}` : ''}`;

                const compactMode = rowH < 92;
                ctx.font = `800 ${compactMode ? 24 : 27}px Inter, system-ui, sans-serif`;
                ctx.fillStyle = '#2D2926';
                ctx.textAlign = 'left';
                ctx.textBaseline = 'middle';
                const clippedTitle = truncateText(ctx, titleText, textMaxW);

                const year = item.releaseDate ? String(item.releaseDate).slice(0, 4) : '';
                const typeBadge = item.mediaType === 'tv' ? 'SERIES' : 'MOVIE';
                const metaLabel = [typeBadge, year].filter(Boolean).join(' • ');

                if (compactMode) {
                    ctx.fillText(clippedTitle, textX, rowY + rowH * 0.37);
                    ctx.font = '700 18px Inter, system-ui, sans-serif';
                    ctx.fillStyle = '#737373';
                    ctx.fillText(metaLabel, textX, rowY + rowH * 0.69);
                } else {
                    ctx.fillText(clippedTitle, textX, rowY + rowH * 0.36);
                    ctx.font = '700 20px Inter, system-ui, sans-serif';
                    ctx.fillStyle = '#737373';
                    ctx.fillText(metaLabel, textX, rowY + rowH * 0.68);
                }

                if (hasRating) {
                    const rPillH = 42;
                    const rPillX = padX + contentWidth - ratingPillW - 16;
                    const rPillY = rowY + (rowH - rPillH) / 2;
                    fillRoundedRect(ctx, rPillX, rPillY, ratingPillW, rPillH, 12, '#FFF3D6');
                    strokeRoundedRect(ctx, rPillX, rPillY, ratingPillW, rPillH, 12, 'rgba(255, 183, 0, 0.5)', 1.5);
                    ctx.font = '900 22px Inter, system-ui, sans-serif';
                    ctx.fillStyle = '#262626';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(`★ ${Number(rawRating).toFixed(1)}`, rPillX + ratingPillW / 2, rPillY + rPillH / 2);
                }

                rowY += rowH + gap;
            }
        }
    } else {
        // Collage Layout
        const indexedItems = topItems.map((item, idx) => ({ item, idx, img: posterImages[idx] }));
        const rows = computeCollageRows(indexedItems);
        const rowCount = rows.length;
        const rowGap = 18;
        const colGap = 18;
        const maxGridH = middleAreaHeight;
        const availRowH = Math.floor((maxGridH - rowGap * Math.max(0, rowCount - 1)) / Math.max(1, rowCount));

        // Calculate row height while keeping poster aspect ratio clean (approx 2:3)
        const totalRowsHeight = rows.reduce((acc, row) => {
            const cols = row.length;
            const tileW = Math.floor((contentWidth - colGap * (cols - 1)) / cols);
            const idealH = Math.min(availRowH, Math.round(tileW * 1.48));
            return acc + idealH;
        }, 0) + rowGap * Math.max(0, rowCount - 1);

        let curY = middleAreaTop + Math.max(0, (middleAreaHeight - totalRowsHeight) / 2);

        for (const row of rows) {
            const cols = row.length;
            const maxTileW = Math.floor((contentWidth - colGap * (cols - 1)) / cols);
            const tileH = Math.min(availRowH, Math.round(maxTileW * 1.48));
            const tileW = Math.min(maxTileW, Math.round(tileH * 0.72));
            const rowWidth = tileW * cols + colGap * (cols - 1);
            let curX = (STORY_WIDTH - rowWidth) / 2;

            for (const entry of row) {
                const rank = entry.idx + 1;
                const badge = getRankBadgeColors(rank);

                // Frame glow for #1
                if (rank === 1) {
                    fillRoundedRect(ctx, curX - 4, curY - 4, tileW + 8, tileH + 8, 22, 'rgba(255, 183, 0, 0.35)');
                }

                // Poster background
                fillRoundedRect(ctx, curX, curY, tileW, tileH, 18, '#23201D');

                if (entry.img) {
                    drawCoverImage(ctx, entry.img, curX, curY, tileW, tileH, 18);
                } else {
                    ctx.font = '800 44px Inter, system-ui, sans-serif';
                    ctx.fillStyle = '#FFB700';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText('🎬', curX + tileW / 2, curY + tileH / 2);
                }

                // Bottom scrim gradient for readability
                ctx.save();
                drawRoundedRectPath(ctx, curX, curY, tileW, tileH, 18);
                ctx.clip();
                const scrim = ctx.createLinearGradient(0, curY + tileH * 0.48, 0, curY + tileH);
                scrim.addColorStop(0, 'rgba(0,0,0,0)');
                scrim.addColorStop(1, 'rgba(18,16,14,0.88)');
                ctx.fillStyle = scrim;
                ctx.fillRect(curX, curY + tileH * 0.45, tileW, tileH * 0.55);
                ctx.restore();

                // Border frame
                strokeRoundedRect(
                    ctx,
                    curX,
                    curY,
                    tileW,
                    tileH,
                    18,
                    rank === 1 ? '#FFB700' : 'rgba(255,255,255,0.85)',
                    rank === 1 ? 4 : 2.5
                );

                // Floating rank badge top-left
                const pillSize = tileW > 260 ? 54 : 44;
                const pillText = rank <= 3 ? `${badge.emoji} #${rank}` : `#${rank}`;
                ctx.font = `900 ${tileW > 260 ? 22 : 18}px Inter, system-ui, sans-serif`;
                const badgePillW = Math.max(pillSize + 18, ctx.measureText(pillText).width + 24);
                fillRoundedRect(ctx, curX + 12, curY + 12, badgePillW, pillSize * 0.72, 12, badge.bg);
                strokeRoundedRect(ctx, curX + 12, curY + 12, badgePillW, pillSize * 0.72, 12, badge.border, 2);
                ctx.fillStyle = badge.fg;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(pillText, curX + 12 + badgePillW / 2, curY + 12 + (pillSize * 0.72) / 2);

                // Rating top-right if wide enough
                const rawRating = entry.item.localRating ?? entry.item.voteAverage;
                if (rawRating != null && Number(rawRating) > 0 && tileW >= 200) {
                    const rStr = `★ ${Number(rawRating).toFixed(1)}`;
                    ctx.font = '800 18px Inter, system-ui, sans-serif';
                    const rw = ctx.measureText(rStr).width + 20;
                    fillRoundedRect(ctx, curX + tileW - rw - 12, curY + 12, rw, 34, 10, 'rgba(255, 249, 240, 0.94)');
                    ctx.fillStyle = '#262626';
                    ctx.fillText(rStr, curX + tileW - rw / 2 - 12, curY + 29);
                }

                // Title at bottom of poster
                const titleFontPx = tileW > 280 ? 24 : tileW > 210 ? 20 : 17;
                ctx.font = `800 ${titleFontPx}px Inter, system-ui, sans-serif`;
                ctx.fillStyle = '#FFFFFF';
                ctx.textAlign = 'left';
                ctx.textBaseline = 'bottom';
                const label = truncateText(ctx, entry.item.title || `#${rank}`, tileW - 24);
                ctx.fillText(label, curX + 12, curY + tileH - 14);

                curX += tileW + colGap;
            }
            curY += tileH + rowGap;
        }
    }

    // 5. Bottom WatchersHive Brand & QR Discovery Card (within Instagram Safe Zone)
    const cardW = contentWidth;
    const cardH = 212;
    const cardX = padX;
    const cardY = ctaTopY;

    fillRoundedRect(ctx, cardX, cardY, cardW, cardH, 28, '#FFFFFF');
    strokeRoundedRect(ctx, cardX, cardY, cardW, cardH, 28, 'rgba(255, 183, 0, 0.65)', 3);

    // QR Code Container
    const qrBoxSize = 156;
    const qrBoxX = cardX + 26;
    const qrBoxY = cardY + (cardH - qrBoxSize) / 2;
    fillRoundedRect(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 16, '#FFFFFF');
    strokeRoundedRect(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 16, 'rgba(255, 183, 0, 0.5)', 2);
    if (qrCanvas.width > 0) {
        ctx.drawImage(qrCanvas, qrBoxX + 10, qrBoxY + 10, qrBoxSize - 20, qrBoxSize - 20);
    }

    // Brand + CTA details
    const ctaTextX = qrBoxX + qrBoxSize + 26;
    const ctaTextMaxW = cardX + cardW - ctaTextX - 24;

    // 🐝 WatchersHive
    fillRoundedRect(ctx, ctaTextX, cardY + 28, 40, 40, 10, '#FFB700');
    ctx.font = '800 24px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#262626';
    ctx.fillText('🐝', ctaTextX + 20, cardY + 48);

    ctx.font = '900 30px Inter, system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#262626';
    ctx.fillText('WatchersHive', ctaTextX + 52, cardY + 49);

    ctx.font = '700 22px Inter, system-ui, sans-serif';
    ctx.fillStyle = '#737373';
    ctx.fillText(truncateText(ctx, `View "${stackName}" leaderboard & ratings`, ctaTextMaxW), ctaTextX, cardY + 104);

    // High-Contrast Honey Gold Action Pill (Golden Contrast Rule: #262626 on #FFB700)
    const domainPillText = 'watchershive.com  →';
    ctx.font = '900 23px Inter, system-ui, sans-serif';
    const domainPillW = Math.min(ctaTextMaxW, ctx.measureText(domainPillText).width + 38);
    fillRoundedRect(ctx, ctaTextX, cardY + 134, domainPillW, 48, 12, '#FFB700');
    ctx.fillStyle = '#262626';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(domainPillText, ctaTextX + domainPillW / 2, cardY + 158);

    return await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((blob) => {
            if (blob) resolve(blob);
            else reject(new Error('Failed to export PNG poster'));
        }, 'image/png', 1.0);
    });
}
