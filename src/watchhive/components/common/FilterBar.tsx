import React from 'react';
import { BeeLoader } from './BeeLoader';

interface SortOption {
    value: string;
    label: string;
}

export interface TypeFilterOption {
    value: string | null;
    label: string;
    icon?: string;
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
    placeholder = "Search items...",
    count,
    countLabel = "items",
    isLoading = false
}) => {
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

            {/* Type Filter Chips Row (if onTypeFilterChange is provided) */}
            {onTypeFilterChange && (
                <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar py-0.5">
                    {currentTypeOptions.map((opt) => {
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
                </div>
            )}
        </div>
    );
};
