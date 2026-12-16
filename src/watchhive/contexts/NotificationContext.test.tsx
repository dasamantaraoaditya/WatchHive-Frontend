import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { NotificationProvider, useNotifications } from './NotificationContext';

const mockGetNotifications = vi.fn();
const mockMarkAsRead = vi.fn();
const mockMarkAllAsRead = vi.fn();

vi.mock('../services/notifications.service', () => ({
    default: {
        getNotifications: (...args: any[]) => mockGetNotifications(...args),
        markAsRead: (...args: any[]) => mockMarkAsRead(...args),
        markAllAsRead: (...args: any[]) => mockMarkAllAsRead(...args),
    },
}));

vi.mock('../services/follows.service', () => ({
    default: {
        acceptRequest: vi.fn(),
        rejectRequest: vi.fn(),
    },
}));

const mockUser = { id: 'user-1', username: 'aditya' };

vi.mock('./AuthContext', () => ({
    useAuth: () => ({ user: mockUser }),
}));

vi.mock('../components/notifications/NotificationToast', () => ({
    NotificationToast: () => null,
}));

vi.mock('../components/notifications/PushPromptModal', () => ({
    PushPromptModal: () => null,
}));

vi.mock('../services/pushNotification.service', () => ({
    default: {
        getPermissionState: () => 'default',
        isSupported: () => false,
        subscribe: vi.fn(),
        unsubscribe: vi.fn(),
    },
}));

const ProbeConsumer: React.FC = () => {
    const { notifications, unreadCount, markAllAsRead } = useNotifications();
    return (
        <div>
            <span data-testid="unread-count">{unreadCount}</span>
            <span data-testid="first-read">{String(notifications[0]?.isRead ?? 'none')}</span>
            <button onClick={() => markAllAsRead()}>MarkAll</button>
        </div>
    );
};

describe('NotificationContext markAllAsRead & race guards', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        localStorage.clear();
    });

    it('marks notifications read immediately and ignores stale in-flight GET responses', async () => {
        let resolveStaleFetch: ((val: any) => void) | null = null;
        mockGetNotifications
            .mockResolvedValueOnce({
                notifications: [{ id: 'n1', type: 'LIKE', isRead: false, createdAt: '2026-12-16T00:00:00Z', content: {} }],
                unreadCount: 1,
                pagination: { page: 1, limit: 20 },
            })
            .mockImplementationOnce(
                () =>
                    new Promise((resolve) => {
                        resolveStaleFetch = resolve;
                    })
            );
        mockMarkAllAsRead.mockResolvedValue({ success: true });

        render(
            <NotificationProvider>
                <ProbeConsumer />
            </NotificationProvider>
        );

        await waitFor(() => {
            expect(screen.getByTestId('unread-count').textContent).toBe('1');
            expect(screen.getByTestId('first-read').textContent).toBe('false');
        });

        fireEvent.click(screen.getByText('MarkAll'));

        await waitFor(() => {
            expect(mockMarkAllAsRead).toHaveBeenCalledTimes(1);
            expect(screen.getByTestId('unread-count').textContent).toBe('0');
            expect(screen.getByTestId('first-read').textContent).toBe('true');
        });

        // Even if a pre-mark in-flight fetch resolved late, unread state stays 0 / read
        if (resolveStaleFetch) {
            (resolveStaleFetch as any)({
                notifications: [{ id: 'n1', type: 'LIKE', isRead: false, createdAt: '2026-12-16T00:00:00Z', content: {} }],
                unreadCount: 1,
                pagination: { page: 1, limit: 20 },
            });
        }
        expect(screen.getByTestId('unread-count').textContent).toBe('0');
        expect(screen.getByTestId('first-read').textContent).toBe('true');
    });
});
