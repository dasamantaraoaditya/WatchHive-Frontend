import React, { useState, useRef, useEffect, useMemo } from 'react';
import { BeeLoader } from './BeeLoader';
import { Avatar } from './Avatar';

interface SortOption {
    value: string;
    label: string;
}

export interface TypeFilterOption {
    value: string | null;
    label: string;
    icon?: string;
}

export interface SuggestorFilterOption {
    id: string;
    username: string;
    displayName: string | null;
    profilePictureUrl: string | null;
    count: number;
    totalCount?: number;
    isFollowing?: boolean;
    isFriend?: boolean;
}

interface FilterBarProps {
    search?: string;
    onSearchChange?: (value: string) => void;
    sortBy: string;
    onSortChange: (value: string) => void;
    sortOptions: SortOption[];
    typeFilter?: string | null;
    onTypeFilterChange?: (value: string | null) => void;
    typeOptions?: TypeFilterOption[];
    suggestedByFilter?: string | null;
    onSuggestedByFilterChange?: (value: string | null) => void;
    suggestorOptions?: SuggestorFilterOption[];
    suggestorsLoading?: boolean;
    placeholder?: string;
    count?: number;
    countLabel?: string;
    isLoading?: boolean;
}

export const FilterBar: React.FC<FilterBarProps> = ({
    search = "",
    onSearchChange,
    sortBy,
    onSortChange,
    sortOptions,
    typeFilter,
    onTypeFilterChange,
    typeOptions,
    suggestedByFilter,
    onSuggestedByFilterChange,
    suggestorOptions = [],
    suggestorsLoading = false,
    placeholder = "Search items...",
    count,
    countLabel = "items",
    isLoading = false
}) => {
    const [suggestMenuOpen, setSuggestMenuOpen] = useState(false);
    const [friendSearch, setFriendSearch] = useState('');
    const suggestMenuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!suggestMenuOpen) {
            setFriendSearch('');
            return;
        }
        const handleClickOutside = (event: MouseEvent | TouchEvent) => {
            if (suggestMenuRef.current && !suggestMenuRef.current.contains(event.target as Node)) {
                setSuggestMenuOpen(false);
            }
        };
        const handleEscape = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setSuggestMenuOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('touchstart', handleClickOutside);
        document.addEventListener('keydown', handleEscape);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('touchstart', handleClickOutside);
            document.removeEventListener('keydown', handleEscape);
        };
    }, [suggestMenuOpen]);

    const selectedSuggestor = useMemo(
        () => (suggestedByFilter && suggestedByFilter !== 'any'
            ? suggestorOptions.find((u) => u.id === suggestedByFilter) || null
            : null),
        [suggestedByFilter, suggestorOptions]
    );

    const filteredSuggestors = useMemo(() => {
        const q = friendSearch.trim().toLowerCase();
        if (!q) return suggestorOptions;
        return suggestorOptions.filter(
            (u) =>
                u.username.toLowerCase().includes(q) ||
                (u.displayName && u.displayName.toLowerCase().includes(q))
        );
    }, [suggestorOptions, friendSearch]);

    const totalSuggestionsInTab = useMemo(
        () => suggestorOptions.reduce((sum, s) => sum + s.count, 0),
        [suggestorOptions]
    );

    const defaultTypeOptions: TypeFilterOption[] = [
        { value: null, label: 'All', icon: 'grid_view' },
        { value: 'MOVIE', label: 'Movies', icon: 'movie' },
        { value: 'TV_SHOW', label: 'TV Shows', icon: 'tv' },
    ];

    const currentTypeOptions = typeOptions || defaultTypeOptions;

    return (
        <div className="flex flex-col gap-2.5 w-full py-1">
            <div className={`flex flex-row items-center ${onSearchChange ? 'justify-between' : 'justify-end'} gap-2 sm:gap-4 w-full`}>
                {onSearchChange && (
                    <div className="flex-1 relative group max-w-2xl min-w-0">
                        {isLoading ? (
                            <div className="absolute left-2.5 sm:left-4 top-1/2 -translate-y-1/2 flex items-center justify-center pointer-events-none">
                                <BeeLoader size="mini" message="" />
                            </div>
                        ) : (
                            <span className="material-symbols-outlined absolute left-2.5 sm:left-4 top-1/2 -translate-y-1/2 text-[#2D2926]/40 group-focus-within:text-[#ffb700] transition-colors text-[18px] sm:text-[20px] pointer-events-none">
                                search
                            </span>
                        )}
                        <input
                            type="text"
                            placeholder={placeholder}
                            value={search}
                            onChange={(e) => onSearchChange(e.target.value)}
                            className="w-full pl-9 sm:pl-11 pr-8 sm:pr-10 py-2 sm:py-2.5 bg-slate-50 border border-[#ffb700]/15 rounded-xl sm:rounded-2xl text-xs sm:text-sm font-medium text-[#2D2926] placeholder-[#2D2926]/40 focus:outline-none focus:ring-2 focus:ring-[#ffb700]/20 focus:border-[#ffb700] transition-all shadow-xs group-hover:bg-white"
                        />
                        {search && !isLoading && (
                            <button
                                onClick={() => onSearchChange('')}
                                className="absolute inset-y-0 right-0 flex items-center pr-2.5 sm:pr-3 text-slate-400 hover:text-[#ffb700] transition-colors cursor-pointer"
                                title="Clear Search"
                            >
                                <span className="material-symbols-outlined text-[16px] sm:text-[18px]">close</span>
                            </button>
                        )}
                    </div>
                )}

                <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
                    {count !== undefined && (
                        <div className="hidden lg:flex items-center">
                            <span className="text-[10px] font-black bg-[#ffb700]/5 text-[#ffb700]/70 px-4 py-2 rounded-xl uppercase tracking-widest border border-[#ffb700]/10">
                                {count} {countLabel}
                            </span>
                        </div>
                    )}

                    <div className="flex items-center gap-1 sm:gap-2 bg-[#ffb700]/10 hover:bg-[#ffb700]/15 px-2.5 py-2 sm:px-4 sm:py-2.5 rounded-xl sm:rounded-2xl border border-[#ffb700]/25 shadow-xs transition-all group cursor-pointer relative shrink-0">
                        <span className="material-symbols-outlined text-[15px] sm:text-[17px] text-[#2D2926] font-bold shrink-0">sort</span>
                        <select
                            className="bg-transparent border-none text-[11px] sm:text-xs font-black text-[#2D2926] focus:ring-0 cursor-pointer p-0 pr-4 sm:pr-6 uppercase tracking-wider outline-none appearance-none -webkit-appearance-none -moz-appearance-none"
                            value={sortBy}
                            onChange={(e) => onSortChange(e.target.value)}
                            style={{
                                appearance: 'none',
                                WebkitAppearance: 'none',
                                MozAppearance: 'none',
                                backgroundImage: 'none'
                            }}
                        >
                            {sortOptions.map(option => {
                                // Map lengthy labels to super clean, intuitive, and short terms for mobile layout
                                let shortLabel = option.label;
                                const lower = option.label.toLowerCase();

                                if (window.innerWidth < 640 || (window.matchMedia && window.matchMedia('(max-width: 640px)').matches)) {
                                    if (lower.includes('recently logged') || lower.includes('recent log')) {
                                        shortLabel = 'Recent Log';
                                    } else if (lower.includes('oldest logged')) {
                                        shortLabel = 'Oldest Log';
                                    } else if (lower.includes('newly watched')) {
                                        shortLabel = 'New Watch';
                                    } else if (lower.includes('recently watched') || lower.includes('recent watch')) {
                                        shortLabel = 'Recent Watch';
                                    } else if (lower.includes('oldest watched')) {
                                        shortLabel = 'Oldest Watch';
                                    } else if (lower.includes('newly added') || lower.includes('recently added') || lower.includes('recent add')) {
                                        shortLabel = 'Recently Added';
                                    } else if (lower.includes('oldest added')) {
                                        shortLabel = 'Oldest Added';
                                    } else if (lower.includes('oldest')) {
                                        shortLabel = 'Oldest';
                                    } else if (lower.includes('highest rated') || lower.includes('highest rating') || lower.includes('top rated')) {
                                        shortLabel = 'Top Rated';
                                    } else if (lower.includes('lowest rated') || lower.includes('lowest rating')) {
                                        shortLabel = 'Lowest';
                                    } else if (lower.includes('recently suggested') || lower.includes('recent suggest')) {
                                        shortLabel = 'Suggested';
                                    } else if (lower.includes('title: a-z') || lower.includes('movie: a-z') || lower.includes('a-z')) {
                                        shortLabel = 'A to Z';
                                    } else if (lower.includes('title: z-a') || lower.includes('movie: z-a') || lower.includes('z-a')) {
                                        shortLabel = 'Z to A';
                                    }
                                } else {
                                    // Clean up desktop labels as well to keep them intuitive
                                    if (lower.includes('recently logged')) shortLabel = 'Recently Logged';
                                    if (lower.includes('oldest logged')) shortLabel = 'Oldest Logged';
                                    if (lower.includes('newly watched')) shortLabel = 'Newly Watched';
                                    if (lower.includes('newly added')) shortLabel = 'Newly Added';
                                    if (lower.includes('oldest added')) shortLabel = 'Oldest Added';
                                    if (lower.includes('recently watched')) shortLabel = 'Recently Watched';
                                    if (lower.includes('oldest watched')) shortLabel = 'Oldest Watched';
                                    if (lower.includes('highest rated')) shortLabel = 'Highest Rated';
                                    if (lower.includes('lowest rated')) shortLabel = 'Lowest Rated';
                                    if (lower.includes('recently added')) shortLabel = 'Recently Added';
                                    if (lower.includes('recently suggested')) shortLabel = 'Recently Suggested';
                                }

                                return (
                                    <option key={option.value} value={option.value} className="bg-white text-slate-700 font-bold uppercase tracking-wider text-[11px] py-2">
                                        {shortLabel}
                                    </option>
                                );
                            })}
                        </select>
                        {/* Floating mini arrow to prevent browser overlap issues */}
                        <span className="material-symbols-outlined text-[10px] text-[#b07d00] pointer-events-none absolute right-1.5 sm:right-2.5 top-1/2 -translate-y-1/2 select-none">
                            keyboard_arrow_down
                        </span>
                    </div>
                </div>
            </div>

            {/* Filter Chips Row: Media Type + Suggested By */}
            {(onTypeFilterChange || onSuggestedByFilterChange) && (
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 py-0.5 relative">
                    {onTypeFilterChange && currentTypeOptions.map((opt) => {
                        const isSelected = typeFilter === opt.value || (!typeFilter && opt.value === null);
                        return (
                            <button
                                key={String(opt.value)}
                                type="button"
                                onClick={() => onTypeFilterChange(opt.value)}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                                    isSelected
                                        ? 'bg-[#ffb700] text-[#2D2926] shadow-sm ring-1 ring-[#ffb700]'
                                        : 'bg-white/80 border border-black/5 text-[#2D2926]/60 hover:bg-white hover:text-[#2D2926] hover:border-[#ffb700]/30'
                                }`}
                            >
                                {opt.icon && (
                                    <span className="material-symbols-outlined text-[15px]">
                                        {opt.icon}
                                    </span>
                                )}
                                <span>{opt.label}</span>
                            </button>
                        );
                    })}

                    {onTypeFilterChange && onSuggestedByFilterChange && (
                        <span className="hidden sm:inline-block h-5 w-px bg-black/10 mx-0.5 shrink-0" aria-hidden="true" />
                    )}

                    {onSuggestedByFilterChange && (
                        <div className="relative" ref={suggestMenuRef}>
                            <div className="inline-flex items-center">
                                <button
                                    type="button"
                                    aria-haspopup="listbox"
                                    aria-expanded={suggestMenuOpen}
                                    onClick={() => setSuggestMenuOpen((open) => !open)}
                                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                                        suggestedByFilter
                                            ? 'bg-[#ffb700] text-[#2D2926] shadow-sm ring-1 ring-[#ffb700]'
                                            : 'bg-white/85 border border-[#ffb700]/30 text-[#2D2926]/80 hover:bg-[#FFF9F0] hover:text-[#2D2926] hover:border-[#ffb700]'
                                    } ${suggestedByFilter ? 'pr-7' : ''}`}
                                >
                                    {selectedSuggestor ? (
                                        <>
                                            <Avatar
                                                src={selectedSuggestor.profilePictureUrl}
                                                name={selectedSuggestor.displayName || selectedSuggestor.username}
                                                size="xxs"
                                                className="w-4 h-4 shrink-0"
                                            />
                                            <span className="normal-case tracking-normal font-extrabold max-w-[140px] truncate">
                                                From {selectedSuggestor.displayName || `@${selectedSuggestor.username}`}
                                            </span>
                                        </>
                                    ) : suggestedByFilter === 'any' ? (
                                        <>
                                            <span className="material-symbols-outlined text-[15px]">recommend</span>
                                            <span>All Suggestions</span>
                                        </>
                                    ) : suggestedByFilter ? (
                                        <>
                                            <span className="material-symbols-outlined text-[15px]">person_search</span>
                                            <span>Filtered Suggestor</span>
                                        </>
                                    ) : (
                                        <>
                                            <span className="material-symbols-outlined text-[15px] text-[#b07d00]">recommend</span>
                                            <span>Suggested By</span>
                                            <span className="material-symbols-outlined text-[15px] opacity-70">keyboard_arrow_down</span>
                                        </>
                                    )}
                                </button>

                                {suggestedByFilter && (
                                    <button
                                        type="button"
                                        aria-label="Clear Suggested By filter"
                                        title="Clear Suggested By filter"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            onSuggestedByFilterChange(null);
                                            setSuggestMenuOpen(false);
                                        }}
                                        className="absolute right-1.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full flex items-center justify-center text-[#2D2926] hover:bg-black/10 transition-colors cursor-pointer"
                                    >
                                        <span className="material-symbols-outlined text-[14px] font-bold">close</span>
                                    </button>
                                )}
                            </div>

                            {suggestMenuOpen && (
                                <>
                                    {/* Mobile subtle backdrop for quick tap-to-close */}
                                    <div
                                        className="fixed inset-0 z-40 sm:hidden bg-black/20"
                                        onClick={() => setSuggestMenuOpen(false)}
                                    />
                                    <div
                                        role="listbox"
                                        aria-label="Filter by who suggested to you"
                                        className="fixed inset-x-4 bottom-4 sm:inset-x-auto sm:bottom-auto sm:absolute sm:left-0 sm:top-full sm:mt-2 z-50 sm:w-80 bg-white rounded-2xl border border-[#ffb700]/30 shadow-xl overflow-hidden animate-[fade-in_0.15s_ease-out]"
                                    >
                                        <div className="flex items-center justify-between px-4 py-3 bg-[#FFF9F0] border-b border-[#ffb700]/20">
                                            <div className="flex items-center gap-2">
                                                <span className="material-symbols-outlined text-[18px] text-[#ffb700]">recommend</span>
                                                <span className="text-[11px] font-black uppercase tracking-wider text-[#2D2926]">
                                                    Suggested To Me By
                                                </span>
                                            </div>
                                            <button
                                                type="button"
                                                aria-label="Close Suggested By menu"
                                                onClick={() => setSuggestMenuOpen(false)}
                                                className="p-1 rounded-lg text-[#2D2926]/60 hover:text-[#2D2926] hover:bg-black/5 transition-colors cursor-pointer"
                                            >
                                                <span className="material-symbols-outlined text-[18px]">close</span>
                                            </button>
                                        </div>

                                        {suggestorOptions.length > 3 && (
                                            <div className="p-2.5 border-b border-black/5 bg-white">
                                                <div className="relative">
                                                    <span className="material-symbols-outlined text-[16px] text-[#2D2926]/40 absolute left-2.5 top-1/2 -translate-y-1/2">
                                                        search
                                                    </span>
                                                    <input
                                                        type="text"
                                                        value={friendSearch}
                                                        onChange={(e) => setFriendSearch(e.target.value)}
                                                        placeholder="Find a friend..."
                                                        className="w-full pl-8 pr-3 py-1.5 bg-[#FFF9F0]/60 border border-[#ffb700]/25 rounded-xl text-xs font-medium text-[#2D2926] placeholder-[#2D2926]/40 focus:outline-none focus:border-[#ffb700]"
                                                    />
                                                </div>
                                            </div>
                                        )}

                                        <div className="max-h-72 overflow-y-auto p-1.5 flex flex-col gap-0.5">
                                            <button
                                                type="button"
                                                role="option"
                                                aria-selected={!suggestedByFilter}
                                                onClick={() => {
                                                    onSuggestedByFilterChange(null);
                                                    setSuggestMenuOpen(false);
                                                }}
                                                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                                                    !suggestedByFilter
                                                        ? 'bg-[#ffb700]/20 text-[#2D2926]'
                                                        : 'text-[#2D2926]/80 hover:bg-[#FFF9F0]'
                                                }`}
                                            >
                                                <span className="flex items-center gap-2">
                                                    <span className="material-symbols-outlined text-[16px]">grid_view</span>
                                                    <span>All Titles</span>
                                                </span>
                                                {!suggestedByFilter && (
                                                    <span className="material-symbols-outlined text-[16px] text-[#b07d00]">check_circle</span>
                                                )}
                                            </button>

                                            <button
                                                type="button"
                                                role="option"
                                                aria-selected={suggestedByFilter === 'any'}
                                                onClick={() => {
                                                    onSuggestedByFilterChange('any');
                                                    setSuggestMenuOpen(false);
                                                }}
                                                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                                                    suggestedByFilter === 'any'
                                                        ? 'bg-[#ffb700]/20 text-[#2D2926]'
                                                        : 'text-[#2D2926]/80 hover:bg-[#FFF9F0]'
                                                }`}
                                            >
                                                <span className="flex items-center gap-2">
                                                    <span className="material-symbols-outlined text-[16px] text-[#b07d00]">auto_awesome</span>
                                                    <span>All Friend Suggestions</span>
                                                </span>
                                                <span className="flex items-center gap-1.5">
                                                    {totalSuggestionsInTab > 0 && (
                                                        <span className="text-[10px] font-black px-1.5 py-0.5 rounded-full bg-[#ffb700]/20 text-[#2D2926]">
                                                            {totalSuggestionsInTab}
                                                        </span>
                                                    )}
                                                    {suggestedByFilter === 'any' && (
                                                        <span className="material-symbols-outlined text-[16px] text-[#b07d00]">check_circle</span>
                                                    )}
                                                </span>
                                            </button>

                                            <div className="h-px bg-black/5 my-1" />

                                            {suggestorsLoading && suggestorOptions.length === 0 ? (
                                                <div className="py-4 text-center text-xs font-semibold text-[#2D2926]/50">
                                                    Loading friends...
                                                </div>
                                            ) : filteredSuggestors.length === 0 ? (
                                                <div className="py-4 px-3 text-center text-xs font-medium text-[#2D2926]/50">
                                                    {suggestorOptions.length === 0
                                                        ? 'No friend suggestions recorded yet.'
                                                        : `No friends matching "${friendSearch}"`}
                                                </div>
                                            ) : (
                                                filteredSuggestors.map((friend) => {
                                                    const isSelected = suggestedByFilter === friend.id;
                                                    const displayName = friend.displayName || friend.username;
                                                    return (
                                                        <button
                                                            key={friend.id}
                                                            type="button"
                                                            role="option"
                                                            aria-selected={isSelected}
                                                            onClick={() => {
                                                                onSuggestedByFilterChange(friend.id);
                                                                setSuggestMenuOpen(false);
                                                            }}
                                                            className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left transition-colors cursor-pointer ${
                                                                isSelected
                                                                    ? 'bg-[#ffb700]/20 text-[#2D2926]'
                                                                    : 'hover:bg-[#FFF9F0] text-[#2D2926]'
                                                            } ${friend.count === 0 ? 'opacity-65' : ''}`}
                                                        >
                                                            <div className="flex items-center gap-2.5 min-w-0">
                                                                <Avatar
                                                                    src={friend.profilePictureUrl}
                                                                    name={displayName}
                                                                    size="xs"
                                                                    className="shrink-0"
                                                                />
                                                                <div className="min-w-0">
                                                                    <div className="text-xs font-bold text-[#2D2926] truncate">
                                                                        {displayName}
                                                                    </div>
                                                                    <div className="text-[10px] font-semibold text-[#2D2926]/55 truncate">
                                                                        @{friend.username}
                                                                        {friend.isFriend === false && friend.count > 0 ? ' · Past suggestor' : ''}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                            <div className="flex items-center gap-1.5 shrink-0">
                                                                <span
                                                                    className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                                                                        friend.count > 0
                                                                            ? 'bg-[#ffb700] text-[#2D2926]'
                                                                            : 'bg-black/5 text-[#2D2926]/50'
                                                                    }`}
                                                                >
                                                                    {friend.count}
                                                                </span>
                                                                {isSelected && (
                                                                    <span className="material-symbols-outlined text-[16px] text-[#b07d00]">
                                                                        check_circle
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </button>
                                                    );
                                                })
                                            )}
                                        </div>
                                    </div>
                                </>
                            )}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};
