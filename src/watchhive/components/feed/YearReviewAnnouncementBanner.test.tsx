import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import {
    YearReviewAnnouncementBanner,
    YEAR_REVIEW_BANNER_KEY,
} from './YearReviewAnnouncementBanner';

describe('YearReviewAnnouncementBanner', () => {
    it('shows location and sharing directions and invokes open/dismiss callbacks', () => {
        const onOpen = vi.fn();
        const onDismiss = vi.fn();

        render(
            <YearReviewAnnouncementBanner
                year={2026}
                onOpen={onOpen}
                onDismiss={onDismiss}
            />
        );

        expect(YEAR_REVIEW_BANNER_KEY(2026)).toBe('year_review_2026');
        expect(screen.getByText(/Your 2026 Year-End Review is Ready/i)).toBeTruthy();
        expect(screen.getByText(/Profile →/i)).toBeTruthy();
        expect(screen.getByText(/Swipe to Slide 5/i)).toBeTruthy();

        fireEvent.click(screen.getByRole('button', { name: /View & Share 2026 Review/i }));
        expect(onOpen).toHaveBeenCalledTimes(1);

        fireEvent.click(screen.getByRole('button', { name: /Got it/i }));
        expect(onDismiss).toHaveBeenCalledTimes(1);
    });
});
