import apiClient from './api';
import { User, UpdateUserData } from '../types';

export const userService = {
    async getMe(): Promise<User> {
        return apiClient.get<User>('/users/me');
    },

    async getUser(userId: string): Promise<User> {
        return apiClient.get<User>(`/users/${userId}`);
    },

    async updateUserData(data: UpdateUserData): Promise<User> {
        return apiClient.put<User>('/users/me', data);
    },

    async followUser(userId: string): Promise<{ message?: string; status?: 'following' | 'requested' }> {
        return await apiClient.post<{ message?: string; status?: 'following' | 'requested' }>(`/follows/${userId}`);
    },

    async unfollowUser(userId: string): Promise<void> {
        await apiClient.delete(`/follows/${userId}`);
    },

    async getFollowStatus(userId: string): Promise<{ isFollowing: boolean }> {
        return apiClient.get(`/follows/${userId}/status`);
    },

    async uploadAvatar(file: File): Promise<User> {
        const formData = new FormData();
        formData.append('avatar', file);
        return apiClient.post('/users/me/avatar', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        });
    },

    async deleteAvatar(): Promise<User> {
        return apiClient.delete<User>('/users/me/avatar');
    },

    async getFollowStats(userId: string): Promise<{ followersCount: number; followingCount: number }> {
        return apiClient.get(`/follows/stats/${userId}`);
    },

    async getFollowers(userId?: string): Promise<User[]> {
        let targetId = userId?.trim();
        if (!targetId) {
            const me = await this.getMe();
            targetId = me.id;
        }
        const response: any = await apiClient.get(`/follows/${targetId}/followers?limit=100`);
        return response.followers || [];
    },

    async getFollowing(userId?: string): Promise<User[]> {
        let targetId = userId?.trim();
        if (!targetId) {
            const me = await this.getMe();
            targetId = me.id;
        }
        const response: any = await apiClient.get(`/follows/${targetId}/following?limit=100`);
        return response.following || [];
    },

    async searchUsers(query: string, page = 1, limit = 10): Promise<{ users: User[], hasMore: boolean }> {
        const response: any = await apiClient.get(`/users/search?q=${encodeURIComponent(query)}&page=${page}&limit=${limit}`);
        return {
            users: response.users || [],
            hasMore: response.hasMore || false
        };
    },
    async getSuggestedUsers(options?: { limit?: number; refresh?: boolean; excludeIds?: string[] }): Promise<User[]> {
        const params: Record<string, string | number> = {};
        if (options?.limit) params.limit = options.limit;
        if (options?.refresh) params.refresh = 'true';
        if (options?.excludeIds && options.excludeIds.length > 0) {
            params.excludeIds = options.excludeIds.join(',');
        }
        const response: any = await apiClient.get('/users/suggested', { params });
        return response.users || [];
    },

    async getTaggableFriends(query = '', limit = 15): Promise<any[]> {
        const response: any = await apiClient.get(`/users/taggable-friends?q=${encodeURIComponent(query)}&limit=${limit}`);
        return response?.users || response?.data || (Array.isArray(response) ? response : []);
    },

    async getDetailedStats(days = 30, type?: string, genre?: string, minRating?: number): Promise<any> {
        return apiClient.get('/stats/detailed', { params: { days, type, genre, minRating } });
    },

    async updatePreferences(preferences: any, hasCompletedOnboarding = true): Promise<User> {
        const response: any = await apiClient.put('/users/me/preferences', { preferences, hasCompletedOnboarding });
        return response?.user || response;
    },

    async dismissAnnouncement(key: string): Promise<{ success: boolean; preferences?: any }> {
        return await apiClient.post('/users/me/announcements/dismiss', { key });
    },

    async deleteAccount(): Promise<void> {
        return apiClient.delete('/users/me');
    },

    async exportData(): Promise<any> {
        return apiClient.get('/users/me/export');
    },
};

export default userService;
