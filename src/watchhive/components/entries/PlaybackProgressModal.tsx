import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
    clampPlaybackSeconds,
    computePlaybackPercent,
    formatPlaybackClock,
    formatPlaybackTimestamp,
    hmsToSeconds,
    splitSecondsToHms,
} from '../../utils/playbackTime';

interface PlaybackProgressModalProps {
    isOpen: boolean;
    onClose: () => void;
    title: string;
    subtitle?: string;
    initialSeconds?: number | null;
    totalRuntimeSeconds?: number | null;
    onSave: (progressSeconds: number | null) => Promise<void> | void;
}

const PRESET_MINUTES = [15, 30, 45, 60, 90];

export const PlaybackProgressModal: React.FC<PlaybackProgressModalProps> = ({
    isOpen,
    onClose,
    title,
    subtitle,
    initialSeconds = 0,
    totalRuntimeSeconds = null,
    onSave,
}) => {
    const initialTotal = clampPlaybackSeconds(initialSeconds);
    const initialHms = splitSecondsToHms(initialTotal);

    const [hours, setHours] = useState<number>(initialHms.hours);
    const [minutes, setMinutes] = useState<number>(initialHms.minutes);
    const [seconds, setSeconds] = useState<number>(initialHms.seconds);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (isOpen) {
            const parsed = splitSecondsToHms(initialSeconds);
            setHours(parsed.hours);
            setMinutes(parsed.minutes);
            setSeconds(parsed.seconds);
            setError(null);
            setSaving(false);
        }
    }, [isOpen, initialSeconds]);

    if (!isOpen) return null;

    const totalSeconds = hmsToSeconds(hours, minutes, seconds);
    const safeMaxRuntime = totalRuntimeSeconds && totalRuntimeSeconds > 0 ? totalRuntimeSeconds : null;
    const progressPct = computePlaybackPercent(totalSeconds, safeMaxRuntime);
    const remainingSeconds = safeMaxRuntime && totalSeconds > 0
        ? Math.max(0, safeMaxRuntime - totalSeconds)
        : null;

    const applyTotalSeconds = (nextSec: number) => {
        const clamped = safeMaxRuntime ? Math.min(safeMaxRuntime, Math.max(0, nextSec)) : clampPlaybackSeconds(nextSec);
        const next = splitSecondsToHms(clamped);
        setHours(next.hours);
        setMinutes(next.minutes);
        setSeconds(next.seconds);
    };

    const handleSave = async () => {
        setSaving(true);
        setError(null);
        try {
            await onSave(totalSeconds > 0 ? totalSeconds : null);
            onClose();
        } catch (err: any) {
            setError(err?.response?.data?.error || err?.message || 'Could not save timestamp right now.');
        } finally {
            setSaving(false);
        }
    };

    const handleClear = async () => {
        setSaving(true);
        setError(null);
        try {
            await onSave(null);
            onClose();
        } catch (err: any) {
            setError(err?.response?.data?.error || err?.message || 'Could not clear timestamp.');
        } finally {
            setSaving(false);
        }
    };

    return createPortal(
        <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-[3600] flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm"
            onClick={onClose}
        >
            <div
                className="bg-[#FFF9F0] w-full max-w-md rounded-[28px] border border-[#FFB700]/35 shadow-2xl overflow-hidden"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="bg-[#FFFFFF] px-5 py-4 border-b border-[#E5E5E5] flex items-center justify-between gap-3">
                    <div className="min-w-0 flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-[#FFF3E0] border border-[#FFB700]/40 flex items-center justify-center shrink-0">
                            <span className="material-symbols-outlined text-[20px] text-[#E59700]">bookmark_added</span>
                        </div>
                        <div className="min-w-0">
                            <h3 className="text-sm sm:text-base font-black text-[#2D2926] truncate !mb-0">
                                Where You Left Off
                            </h3>
                            <p className="text-xs font-bold text-[#525252] truncate !mb-0">
                                {title}{subtitle ? ` • ${subtitle}` : ''}
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close"
                        className="w-8 h-8 rounded-full bg-[#FFF9F0] hover:bg-[#FFF3E0] border border-[#E5E5E5] text-[#2D2926] flex items-center justify-center cursor-pointer shrink-0"
                    >
                        <span className="material-symbols-outlined text-lg">close</span>
                    </button>
                </div>

                {/* Body */}
                <div className="p-5 flex flex-col gap-4">
                    {/* Numeric H : MM : SS Card */}
                    <div className="bg-[#FFFFFF] rounded-2xl border border-[#E5E5E5] p-4 flex flex-col gap-3">
                        <div className="flex items-center justify-between">
                            <span className="text-[10px] font-black uppercase tracking-wider text-[#737373]">
                                Timestamp (H : MM : SS)
                            </span>
                            <span className="text-xs font-black text-[#2D2926] bg-[#FFF3E0] px-2.5 py-0.5 rounded-full border border-[#FFB700]/30">
                                {totalSeconds > 0 ? formatPlaybackClock(totalSeconds) : '0:00'}
                            </span>
                        </div>

                        <div className="grid grid-cols-3 gap-2.5">
                            {[
                                { label: 'Hours', val: hours, max: 23, setter: (v: number) => setHours(Math.max(0, Math.min(23, v))) },
                                { label: 'Minutes', val: minutes, max: 59, setter: (v: number) => setMinutes(Math.max(0, Math.min(59, v))) },
                                { label: 'Seconds', val: seconds, max: 59, setter: (v: number) => setSeconds(Math.max(0, Math.min(59, v))) },
                            ].map((unit) => (
                                <div
                                    key={unit.label}
                                    className="bg-[#FFF9F0] border border-[#E5E5E5] rounded-2xl p-2.5 flex flex-col items-center gap-1"
                                >
                                    <span className="text-[10px] font-black uppercase tracking-wider text-[#737373]">
                                        {unit.label}
                                    </span>
                                    <div className="flex items-center gap-1 w-full justify-between">
                                        <button
                                            type="button"
                                            onClick={() => unit.setter(unit.val - 1)}
                                            className="w-7 h-7 rounded-lg bg-[#FFFFFF] hover:bg-[#FFF3E0] border border-[#E5E5E5] text-[#2D2926] font-black text-sm flex items-center justify-center cursor-pointer"
                                            aria-label={`Decrease ${unit.label}`}
                                        >
                                            -
                                        </button>
                                        <input
                                            type="number"
                                            min={0}
                                            max={unit.max}
                                            value={unit.val}
                                            onChange={(e) => unit.setter(parseInt(e.target.value || '0', 10) || 0)}
                                            aria-label={unit.label}
                                            className="w-10 text-center bg-transparent text-base font-black text-[#2D2926] focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => unit.setter(unit.val + 1)}
                                            className="w-7 h-7 rounded-lg bg-[#FFFFFF] hover:bg-[#FFF3E0] border border-[#E5E5E5] text-[#2D2926] font-black text-sm flex items-center justify-center cursor-pointer"
                                            aria-label={`Increase ${unit.label}`}
                                        >
                                            +
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* Runtime Scrubber Slider when TMDb runtime is available */}
                        {safeMaxRuntime && (
                            <div className="pt-1 flex flex-col gap-1.5">
                                <input
                                    type="range"
                                    min={0}
                                    max={safeMaxRuntime}
                                    step={30}
                                    value={Math.min(safeMaxRuntime, totalSeconds)}
                                    onChange={(e) => applyTotalSeconds(parseInt(e.target.value, 10) || 0)}
                                    aria-label="Playback position scrubber"
                                    className="w-full accent-[#FFB700] cursor-pointer"
                                />
                                <div className="flex items-center justify-between text-[11px] font-bold text-[#525252]">
                                    <span>
                                        {progressPct ? `${progressPct}% watched` : 'Slide to scrub'}
                                    </span>
                                    <span>
                                        {remainingSeconds !== null && totalSeconds > 0
                                            ? `${formatPlaybackTimestamp(remainingSeconds)} left`
                                            : `Runtime: ${formatPlaybackTimestamp(safeMaxRuntime)}`}
                                    </span>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Quick Presets */}
                    <div className="flex flex-wrap items-center gap-1.5">
                        {PRESET_MINUTES.filter((m) => !safeMaxRuntime || m * 60 <= safeMaxRuntime).map((m) => (
                            <button
                                key={m}
                                type="button"
                                onClick={() => applyTotalSeconds(m * 60)}
                                className="px-2.5 py-1 rounded-xl bg-[#FFFFFF] hover:bg-[#FFF3E0] border border-[#E5E5E5] text-[11px] font-black text-[#2D2926] cursor-pointer transition-colors"
                            >
                                {m >= 60 ? `${m / 60}h${m % 60 ? ` ${m % 60}m` : ''}` : `${m}m`}
                            </button>
                        ))}
                        <button
                            type="button"
                            onClick={() => applyTotalSeconds(totalSeconds + 600)}
                            className="px-2.5 py-1 rounded-xl bg-[#FFF3E0] hover:bg-[#FFB700]/30 border border-[#FFB700]/40 text-[11px] font-black text-[#2D2926] cursor-pointer transition-colors"
                        >
                            +10m
                        </button>
                    </div>

                    {error && (
                        <p className="text-xs font-bold text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2 !mb-0">
                            {error}
                        </p>
                    )}

                    {/* Actions */}
                    <div className="flex items-center justify-between gap-2 pt-1">
                        <button
                            type="button"
                            disabled={saving || (!initialSeconds && totalSeconds === 0)}
                            onClick={handleClear}
                            className="px-4 py-2.5 rounded-xl bg-[#FFFFFF] hover:bg-[#FFF3E0] border border-[#E5E5E5] text-xs font-black text-[#525252] hover:text-[#2D2926] cursor-pointer disabled:opacity-40 transition-colors"
                        >
                            Clear Time
                        </button>
                        <button
                            type="button"
                            disabled={saving}
                            onClick={handleSave}
                            className="flex-1 py-2.5 px-5 rounded-xl bg-[#FFB700] hover:bg-[#E59700] text-[#262626] font-black text-xs uppercase tracking-wider shadow-sm cursor-pointer disabled:opacity-50 transition-colors"
                        >
                            {saving ? 'Saving...' : 'Save Timestamp'}
                        </button>
                    </div>
                </div>
            </div>
        </div>,
        document.body
    );
};

export default PlaybackProgressModal;
