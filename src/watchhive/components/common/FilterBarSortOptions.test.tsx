import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { FilterBar, SuggestorFilterOption } from './FilterBar';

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

    it('opens Suggested By menu, supports friend selection, Escape close, and quick clear', () => {
        const onSuggestedByFilterChange = vi.fn();
        const suggestorOptions: SuggestorFilterOption[] = [
            { id: 'u1', username: 'rohit', displayName: 'Rohit', profilePictureUrl: null, count: 3, totalCount: 5 },
            { id: 'u2', username: 'maya', displayName: 'Maya', profilePictureUrl: null, count: 0, totalCount: 2 },
        ];

        const { rerender } = render(
            <FilterBar
                search=""
                onSearchChange={vi.fn()}
                sortBy="loggedAt-desc"
                onSortChange={vi.fn()}
                sortOptions={[{ value: 'loggedAt-desc', label: 'Recently Logged' }]}
                suggestedByFilter={null}
                onSuggestedByFilterChange={onSuggestedByFilterChange}
                suggestorOptions={suggestorOptions}
            />
        );

        const trigger = screen.getByRole('button', { name: /Suggested By/i });
        fireEvent.click(trigger);

        expect(screen.getByRole('listbox', { name: /Filter by who suggested to you/i })).toBeInTheDocument();
        expect(screen.getByRole('option', { name: /All Friend Suggestions/i })).toBeInTheDocument();

        fireEvent.click(screen.getByRole('option', { name: /Rohit/i }));
        expect(onSuggestedByFilterChange).toHaveBeenCalledWith('u1');

        rerender(
            <FilterBar
                search=""
                onSearchChange={vi.fn()}
                sortBy="loggedAt-desc"
                onSortChange={vi.fn()}
                sortOptions={[{ value: 'loggedAt-desc', label: 'Recently Logged' }]}
                suggestedByFilter="u1"
                onSuggestedByFilterChange={onSuggestedByFilterChange}
                suggestorOptions={suggestorOptions}
            />
        );

        expect(screen.getByText(/From Rohit/i)).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: /Clear Suggested By filter/i }));
        expect(onSuggestedByFilterChange).toHaveBeenCalledWith(null);

        fireEvent.click(screen.getByRole('button', { name: /From Rohit/i }));
        expect(screen.getByRole('listbox')).toBeInTheDocument();
        fireEvent.keyDown(document, { key: 'Escape' });
        expect(screen.queryByRole('listbox')).toBeNull();
    });
});
