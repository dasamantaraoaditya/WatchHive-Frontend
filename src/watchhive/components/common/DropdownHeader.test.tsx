import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { DropdownHeader } from './DropdownHeader';

describe('DropdownHeader', () => {
    it('renders the header label and invokes onClose when close button is clicked', () => {
        const handleClose = vi.fn();
        render(<DropdownHeader label="Suggested by" onClose={handleClose} />);

        expect(screen.getByText('Suggested by')).toBeInTheDocument();

        const closeBtn = screen.getByRole('button', { name: /close list/i });
        expect(closeBtn).toBeInTheDocument();

        fireEvent.click(closeBtn);
        expect(handleClose).toHaveBeenCalledTimes(1);
    });
});
