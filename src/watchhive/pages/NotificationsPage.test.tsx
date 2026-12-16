import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import NotificationsPage from './NotificationsPage';

const mockNavigate = vi.fn();
const mockFetchNotifications = vi.fn();
const mockMarkAllAsRead = vi.fn();

let mockNotificationsState: Array<any> = [];
let mockUnreadCount = 0;

vi.mock('react-router-dom', async () => {
    const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
    return {
        ...actual,
        useNavigate: () => mockNavigate,
    };
});

vi.mock('../contexts/NotificationContext', () => ({
    useNotifications: () => ({
        notifications: mockNotificationsState,
        unreadCount: mockUnreadCount,
        loading: false,
        error: null,
        hasMore: false,
        fetchNotifications: mockFetchNotifications,
        fetchMore: vi.fn(),
        markAsRead: vi.fn(),
        markAllAsRead: mockMarkAllAsRead,
        acceptFollowRequest: vi.fn(),
        rejectFollowRequest: vi.fn(),
    }),
}));

vi.mock('../contexts', () => ({
    useUI: () => ({
        setPageTitle: vi.fn(),
        setPageIcon: vi.fn(),
    }),
}));

vi.mock('../hooks/useInfiniteScroll', () => ({
    useInfiniteScroll: () => ({ observerTarget: { current: null } }),
}));

vi.mock('../components/layout', () => ({
    PageLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock('../components/notifications/PushOptInBanner', () => ({
    PushOptInBanner: () => null,
}));

describe('NotificationsPage ActivityHub header actions', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockUnreadCount = 1;
        mockNotificationsState = [
            {
                id: 'n-1',
                type: 'FOLLOW',
                isRead: false,
                createdAt: new Date().toISOString(),
                content: { actorId: 'u-1', actorName: 'Harsh' },
            },
        ];
    });

    it('removes Refresh and Clear All, shows Honey Gold Mark All as Read, and uses WatchersHive Close button', () => {
        render(
            <MemoryRouter>
                <NotificationsPage />
            </MemoryRouter>
        );

        expect(screen.queryByRole('button', { name: /refresh/i })).toBeNull();
        expect(screen.queryByRole('button', { name: /clear all/i })).toBeNull();

        const markAllBtn = screen.getByRole('button', { name: /mark all as read/i });
        expect(markAllBtn).toBeEnabled();
        expect(markAllBtn.className).toContain('bg-[#ffb700]');
        expect(markAllBtn.className).toContain('text-[#2D2926]');

        fireEvent.click(markAllBtn);
        expect(mockMarkAllAsRead).toHaveBeenCalledTimes(1);

        const closeBtn = screen.getByRole('button', { name: /close activity hub/i });
        expect(closeBtn.className).toContain('rounded-2xl');
        expect(closeBtn.className).toContain('text-[#2D2926]');
        fireEvent.click(closeBtn);
        expect(mockNavigate).toHaveBeenCalledTimes(1);
    });

    it('disables Mark All as Read with warm cream styling when all notifications are already read', () => {
        mockUnreadCount = 0;
        mockNotificationsState = [
            {
                id: 'n-2',
                type: 'FOLLOW',
                isRead: true,
                createdAt: new Date().toISOString(),
                content: { actorId: 'u-1', actorName: 'Harsh' },
            },
        ];

        render(
            <MemoryRouter>
                <NotificationsPage />
            </MemoryRouter>
        );

        const markAllBtn = screen.getByRole('button', { name: /mark all as read/i });
        expect(markAllBtn).toBeDisabled();
        expect(markAllBtn.className).toContain('bg-[#FFF9F0]');
    });
});
