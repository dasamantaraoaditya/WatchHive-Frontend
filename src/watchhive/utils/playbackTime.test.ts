import { describe, it, expect } from 'vitest';
import {
    computePlaybackPercent,
    formatPlaybackClock,
    formatPlaybackTimestamp,
    hmsToSeconds,
    splitSecondsToHms,
} from './playbackTime';

describe('playbackTime utilities', () => {
    it('splits and recombines hours, minutes, and seconds cleanly', () => {
        expect(splitSecondsToHms(4325)).toEqual({ hours: 1, minutes: 12, seconds: 5 });
        expect(hmsToSeconds(1, 12, 5)).toBe(4325);
        expect(hmsToSeconds(-2, 15, 0)).toBe(900);
    });

    it('formats human badges and clock readouts accurately', () => {
        expect(formatPlaybackTimestamp(4320)).toBe('1h 12m');
        expect(formatPlaybackTimestamp(3600)).toBe('1h');
        expect(formatPlaybackTimestamp(1680)).toBe('28m');
        expect(formatPlaybackTimestamp(195)).toBe('3m 15s');
        expect(formatPlaybackClock(4325)).toBe('1:12:05');
        expect(formatPlaybackClock(1695)).toBe('28:15');
    });

    it('computes bounded runtime percentages', () => {
        expect(computePlaybackPercent(3600, 7200)).toBe(50);
        expect(computePlaybackPercent(9000, 7200)).toBe(100);
        expect(computePlaybackPercent(0, 7200)).toBeNull();
        expect(computePlaybackPercent(1200, null)).toBeNull();
    });
});
