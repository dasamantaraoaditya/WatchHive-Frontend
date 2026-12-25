import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { FeedAddFriendsCard } from './FeedAddFriendsCard';
import { SearchUsersPage } from '../../pages/SearchUsersPage';
import { userService } from '../../services/userService';
import { searchService } from '../../services/search.service';

vi.mock('../../services/userService', () => {
    const mockUserService = {
        followUser: vi.fn(),
        unfollowUser: vi.fn(),
        getSuggestedUsers: vi.fn(),
    };
    return {
        default: mockUserService,
        userService: mockUserService,
    };
});

vi.mock('../../services/search.service', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../../services/search.service')>();
    const mockSearchService = {
        ...actual.searchService,
        getRecentSearches: vi.fn(() => []),
        getSuggestedUsers: vi.fn(),
        getCommunityTrending: vi.fn(async () => []),
        getTrending: vi.fn(async () => []),
        getPopular: vi.fn(async () => []),
        searchMedia: vi.fn(async () => ({ results: [], page: 1, totalPages: 0, correctedQuery: null })),
        searchUsers: vi.fn(async () => ({ users: [], hasMore: false })),
        addRecentSearch: vi.fn(() => []),
        removeRecentSearch: vi.fn(() => []),
        clearRecentSearches: vi.fn(),
    };
    return {
        ...actual,
        default: mockSearchService,
        searchService: mockSearchService,
    };
});

vi.mock('../../hooks/useOnlineStatus', () => ({
    useOnlineStatus: () => true,
}));

vi.mock('../../hooks/useInfiniteScroll', () => ({
    useInfiniteScroll: () => ({ observerTarget: { current: null } }),
}));

vi.mock('../../contexts', () => ({
    useUI: () => ({ setPageTitle: vi.fn(), setPageIcon: vi.fn(), isModalOpen: false }),
    useAuth: () => ({ user: { id: 'me', username: 'me' }, isAuthenticated: true, isLoading: false }),
}));

vi.mock('../layout', () => ({
    PageLayout: ({ children }: any) => <div>{children}</div>,
}));

import { User } from '../../types';

const makeUser = (overrides: Partial<User> & Pick<User, 'id' | 'username'>): User => ({
    displayName: overrides.username,
    email: '',
    bio: null,
    profilePictureUrl: null,
    location: null,
    isPrivate: false,
    privacyLevel: 'PUBLIC',
    showWatchEntries: true,
    showCurrentlyWatching: true,
    showWatchlist: true,
    xp: 0,
    level: 1,
    badges: [],
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
    ...overrides,
});

describe('Friend Suggestions Follow State Consistency', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        globalThis.IntersectionObserver = class {
            observe() {}
            unobserve() {}
            disconnect() {}
        } as unknown as typeof IntersectionObserver;
    });

    it('FeedAddFriendsCard shows Requested for private users and Following for public users, and supports cancelling', async () => {
        const onFollow = vi.fn(async (id: string) => (id === 'u-private' ? 'requested' : 'following')) as any;
        const onUnfollow = vi.fn(async () => {});

        render(
            <MemoryRouter>
                <FeedAddFriendsCard
                    suggestedUsers={[
                        makeUser({ id: 'u-public', username: 'alice', displayName: 'Alice' }),
                        makeUser({
                            id: 'u-private',
                            username: 'bob',
                            displayName: 'Bob',
                            isPrivate: true,
                            privacyLevel: 'FOLLOWERS_ONLY',
                        }),
                    ]}
                    onFollow={onFollow}
                    onUnfollow={onUnfollow}
                    onDismiss={vi.fn()}
                />
            </MemoryRouter>
        );

        const followButtons = screen.getAllByRole('button', { name: /Follow/i });
        expect(followButtons).toHaveLength(2);

        fireEvent.click(followButtons[0]);
        await waitFor(() => {
            expect(screen.getByRole('button', { name: /Following/i })).toBeInTheDocument();
        });

        fireEvent.click(followButtons[1]);
        await waitFor(() => {
            expect(screen.getByRole('button', { name: /Requested/i })).toBeInTheDocument();
        });

        fireEvent.click(screen.getByRole('button', { name: /Requested/i }));
        await waitFor(() => {
            expect(onUnfollow).toHaveBeenCalledWith('u-private');
        });
    });

    it('SearchUsersPage Suggested Friends carousel updates private suggested friend button to Requested 🔒 instead of staying Follow', async () => {
        vi.mocked(searchService.getSuggestedUsers).mockResolvedValue([
            makeUser({
                id: 'u-priv-search',
                username: 'privatefriend',
                displayName: 'Private Friend',
                isPrivate: true,
                privacyLevel: 'FOLLOWERS_ONLY',
            }),
        ]);
        vi.mocked(userService.followUser).mockResolvedValue({ status: 'requested', message: 'Follow request sent' });

        render(
            <MemoryRouter>
                <SearchUsersPage />
            </MemoryRouter>
        );

        const followBtn = await waitFor(() => screen.getByRole('button', { name: /^Follow$/i }));
        fireEvent.click(followBtn);

        await waitFor(() => {
            expect(userService.followUser).toHaveBeenCalledWith('u-priv-search');
            expect(screen.getByRole('button', { name: /Requested/i })).toBeInTheDocument();
        });
    });
});
