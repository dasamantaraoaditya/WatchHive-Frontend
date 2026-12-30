export interface PlaybackHms {
    hours: number;
    minutes: number;
    seconds: number;
}

export function clampPlaybackSeconds(seconds: number | null | undefined, maxSeconds = 86400): number {
    if (seconds == null || !Number.isFinite(seconds) || seconds <= 0) return 0;
    return Math.min(maxSeconds, Math.round(seconds));
}

export function splitSecondsToHms(totalSeconds: number | null | undefined): PlaybackHms {
    const safe = clampPlaybackSeconds(totalSeconds);
    const hours = Math.floor(safe / 3600);
    const minutes = Math.floor((safe % 3600) / 60);
    const seconds = safe % 60;
    return { hours, minutes, seconds };
}

export function hmsToSeconds(hours: number, minutes: number, seconds = 0): number {
    const h = Math.max(0, Math.floor(Number.isFinite(hours) ? hours : 0));
    const m = Math.max(0, Math.floor(Number.isFinite(minutes) ? minutes : 0));
    const s = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
    return clampPlaybackSeconds(h * 3600 + m * 60 + s);
}

/**
 * Formats seconds as a crisp human label for cards/badges (e.g. "1h 12m", "28m", "42m 15s").
 */
export function formatPlaybackTimestamp(totalSeconds: number | null | undefined): string {
    const safe = clampPlaybackSeconds(totalSeconds);
    if (safe <= 0) return '0m';
    const { hours, minutes, seconds } = splitSecondsToHms(safe);
    if (hours > 0) {
        return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
    }
    if (minutes > 0) {
        return seconds > 0 && minutes < 10 ? `${minutes}m ${seconds}s` : `${minutes}m`;
    }
    return `${seconds}s`;
}

/**
 * Formats seconds in clock format (e.g. "1:12:05" or "28:15").
 */
export function formatPlaybackClock(totalSeconds: number | null | undefined): string {
    const safe = clampPlaybackSeconds(totalSeconds);
    const { hours, minutes, seconds } = splitSecondsToHms(safe);
    const pad = (n: number) => String(n).padStart(2, '0');
    if (hours > 0) {
        return `${hours}:${pad(minutes)}:${pad(seconds)}`;
    }
    return `${minutes}:${pad(seconds)}`;
}

export function computePlaybackPercent(
    progressSeconds: number | null | undefined,
    totalRuntimeSeconds: number | null | undefined
): number | null {
    if (!progressSeconds || progressSeconds <= 0 || !totalRuntimeSeconds || totalRuntimeSeconds <= 0) {
        return null;
    }
    return Math.min(100, Math.max(1, Math.round((progressSeconds / totalRuntimeSeconds) * 100)));
}
