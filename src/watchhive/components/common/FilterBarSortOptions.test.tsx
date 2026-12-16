import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { FilterBar } from './FilterBar';

describe('FilterBar sort options', () => {
    it('renders Newly Watched and Oldest Watched without Newly/Oldest Added in watch history options', () => {
        const onSortChange = vi.fn();
        render(
            <FilterBar
                search=""
                onSearchChange={vi.fn()}
                sortBy="completedAt-desc"
                onSortChange={onSortChange}
                sortOptions={[
                    { value: 'loggedAt-desc', label: 'Recently Logged' },
                    { value: 'loggedAt-asc', label: 'Oldest Logged' },
                    { value: 'completedAt-desc', label: 'Newly Watched' },
                    { value: 'completedAt-asc', label: 'Oldest Watched' },
                ]}
            />
        );

        const select = screen.getByRole('combobox') as HTMLSelectElement;
        expect(select.value).toBe('completedAt-desc');
        expect(screen.getByRole('option', { name: /Newly Watched|New Watch/i })).toBeInTheDocument();
        expect(screen.getByRole('option', { name: /Oldest Watched|Oldest Watch/i })).toBeInTheDocument();
        expect(screen.queryByRole('option', { name: /Newly Added/i })).toBeNull();
        expect(screen.queryByRole('option', { name: /Oldest Added/i })).toBeNull();

        fireEvent.change(select, { target: { value: 'completedAt-asc' } });
        expect(onSortChange).toHaveBeenCalledWith('completedAt-asc');
    });
});
