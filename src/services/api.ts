import axios from 'axios';
import type {
  BookingRecord,
  ChecklistItemRecord,
  DashboardAlertsResponse,
  DashboardStatsResponse,
  DocumentRecord,
  NotificationRecord,
  ReadinessSummary,
  TravellerRecord,
  TripDetailResponse,
  TripRecord,
  UserProfile,
} from '../types';

// Keep auth token strictly in JS memory (never in localStorage or sessionStorage).
// Refresh persistence is handled securely via HttpOnly cookie + GET /api/auth/me.
let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryToken = token;
}

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  withCredentials: true,
  headers: {
    'X-Requested-With': 'XMLHttpRequest',
  },
});

apiClient.interceptors.request.use((config) => {
  if (inMemoryToken) {
    config.headers.Authorization = `Bearer ${inMemoryToken}`;
  }
  return config;
});

export function extractErrorMessage(err: unknown, fallback = 'Something went wrong.'): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { message?: string } | undefined;
    if (data?.message) return data.message;
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

export const authApi = {
  async register(payload: {
    name: string;
    email: string;
    password: string;
    confirmPassword: string;
  }): Promise<{ token: string; user: UserProfile }> {
    const { data } = await apiClient.post('/auth/register', payload);
    return data.data;
  },
  async login(payload: {
    email: string;
    password: string;
    rememberMe?: boolean;
  }): Promise<{ token: string; user: UserProfile }> {
    const { data } = await apiClient.post('/auth/login', payload);
    return data.data;
  },
  async logout(): Promise<void> {
    await apiClient.post('/auth/logout');
    setAuthToken(null);
  },
  async me(): Promise<{ token?: string; user: UserProfile }> {
    const { data } = await apiClient.get('/auth/me');
    return data.data;
  },
};

export const dashboardApi = {
  async getStats(): Promise<DashboardStatsResponse> {
    const { data } = await apiClient.get('/dashboard/stats');
    return data.data;
  },
  async getUpcomingTrips(): Promise<TripRecord[]> {
    const { data } = await apiClient.get('/dashboard/upcoming-trips');
    return data.data.trips;
  },
  async getAlerts(): Promise<DashboardAlertsResponse> {
    const { data } = await apiClient.get('/dashboard/alerts');
    return data.data;
  },
};

export const tripsApi = {
  async list(params?: {
    search?: string;
    status?: string;
    timeframe?: string;
    page?: number;
    limit?: number;
  }): Promise<{
    trips: TripRecord[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }> {
    const { data } = await apiClient.get('/trips', { params });
    return data.data;
  },
  async getById(id: string): Promise<TripDetailResponse> {
    const { data } = await apiClient.get(`/trips/${id}`);
    return data.data;
  },
  async create(payload: Record<string, unknown>): Promise<TripRecord> {
    const { data } = await apiClient.post('/trips', payload);
    return data.data.trip;
  },
  async update(id: string, payload: Record<string, unknown>): Promise<TripRecord> {
    const { data } = await apiClient.put(`/trips/${id}`, payload);
    return data.data.trip;
  },
  async remove(id: string): Promise<void> {
    await apiClient.delete(`/trips/${id}`);
  },
};

export const travellersApi = {
  async list(tripId: string): Promise<TravellerRecord[]> {
    const { data } = await apiClient.get(`/trips/${tripId}/travellers`);
    return data.data.travellers;
  },
  async create(tripId: string, payload: Record<string, unknown>): Promise<TravellerRecord> {
    const { data } = await apiClient.post(`/trips/${tripId}/travellers`, payload);
    return data.data.traveller;
  },
  async update(id: string, payload: Record<string, unknown>): Promise<TravellerRecord> {
    const { data } = await apiClient.put(`/travellers/${id}`, payload);
    return data.data.traveller;
  },
  async remove(id: string): Promise<void> {
    await apiClient.delete(`/travellers/${id}`);
  },
};

export const documentsApi = {
  async listAll(params?: {
    status?: string;
    search?: string;
    tripId?: string;
  }): Promise<DocumentRecord[]> {
    const { data } = await apiClient.get('/documents', { params });
    return data.data.documents;
  },
  async listByTrip(
    tripId: string,
    params?: { status?: string; travellerId?: string; search?: string }
  ): Promise<DocumentRecord[]> {
    const { data } = await apiClient.get(`/trips/${tripId}/documents`, { params });
    return data.data.documents;
  },
  async create(tripId: string, payload: Record<string, unknown>): Promise<DocumentRecord> {
    const { data } = await apiClient.post(`/trips/${tripId}/documents`, payload);
    return data.data.document;
  },
  async update(id: string, payload: Record<string, unknown>): Promise<DocumentRecord> {
    const { data } = await apiClient.put(`/documents/${id}`, payload);
    return data.data.document;
  },
  async remove(id: string): Promise<void> {
    await apiClient.delete(`/documents/${id}`);
  },
  async uploadFile(id: string, file: File): Promise<DocumentRecord> {
    const formData = new FormData();
    formData.append('file', file);
    const { data } = await apiClient.post(`/documents/${id}/upload`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data.data.document;
  },
  async downloadFile(id: string, fallbackName: string): Promise<void> {
    const response = await apiClient.get(`/documents/${id}/download`, {
      responseType: 'blob',
    });
    const contentType =
      typeof response.headers['content-type'] === 'string'
        ? response.headers['content-type']
        : 'application/octet-stream';
    const blob = new Blob([response.data], {
      type: contentType,
    });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fallbackName || 'document';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
};

export const checklistApi = {
  async list(tripId: string): Promise<{
    items: ChecklistItemRecord[];
    readiness: ReadinessSummary;
  }> {
    const { data } = await apiClient.get(`/trips/${tripId}/checklist`);
    return data.data;
  },
  async create(
    tripId: string,
    payload: Record<string, unknown>
  ): Promise<{ item: ChecklistItemRecord; readiness: ReadinessSummary }> {
    const { data } = await apiClient.post(`/trips/${tripId}/checklist`, payload);
    return data.data;
  },
  async update(
    id: string,
    payload: Record<string, unknown>
  ): Promise<{ item: ChecklistItemRecord; readiness?: ReadinessSummary }> {
    const { data } = await apiClient.put(`/checklist/${id}`, payload);
    return data.data;
  },
  async remove(id: string): Promise<{ readiness?: ReadinessSummary }> {
    const { data } = await apiClient.delete(`/checklist/${id}`);
    return data.data;
  },
};

export const bookingsApi = {
  async listAll(): Promise<BookingRecord[]> {
    const { data } = await apiClient.get('/bookings');
    return data.data.bookings;
  },
  async listByTrip(tripId: string): Promise<{
    bookings: BookingRecord[];
    missingExpectedBookings: string[];
  }> {
    const { data } = await apiClient.get(`/trips/${tripId}/bookings`);
    return data.data;
  },
  async create(
    tripId: string,
    payload: Record<string, unknown>
  ): Promise<{ booking: BookingRecord; missingExpectedBookings: string[] }> {
    const { data } = await apiClient.post(`/trips/${tripId}/bookings`, payload);
    return data.data;
  },
  async update(id: string, payload: Record<string, unknown>): Promise<BookingRecord> {
    const { data } = await apiClient.put(`/bookings/${id}`, payload);
    return data.data.booking;
  },
  async remove(id: string): Promise<void> {
    await apiClient.delete(`/bookings/${id}`);
  },
};

export const notificationsApi = {
  async list(): Promise<{ notifications: NotificationRecord[]; unreadCount: number }> {
    const { data } = await apiClient.get('/notifications');
    return data.data;
  },
  async markRead(id: string): Promise<void> {
    await apiClient.patch(`/notifications/${id}/read`);
  },
  async markAllRead(): Promise<void> {
    await apiClient.patch('/notifications/read-all');
  },
};
