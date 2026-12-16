import React from 'react';

interface DropdownHeaderProps {
    label: string;
    onClose: () => void;
    borderClass?: string;
}

/**
 * Standardized inline dropdown header with a close button for search/friend pickers.
 */
export const DropdownHeader: React.FC<DropdownHeaderProps> = ({
    label,
    onClose,
    borderClass = 'border-slate-100',
}) => (
    <div className={`flex items-center justify-between px-2.5 py-1 border-b ${borderClass} mb-0.5`}>
        <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
            {label}
        </span>
        <button
            type="button"
            onClick={onClose}
            className="w-5 h-5 flex items-center justify-center rounded-full hover:bg-slate-100 text-slate-400 hover:text-[#2D2926] transition-colors text-xs cursor-pointer font-bold"
            title="Close list"
            aria-label="Close list"
        >
            ✕
        </button>
    </div>
);
