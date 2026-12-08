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
import { staticFallbackApi } from './staticFallback';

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

// Detect once whether the live Express + MongoDB backend is reachable.
// On localhost / Cloud Run / configured VITE_API_BASE_URL, this resolves to false (live MERN API).
// On static-only hosts like GitHub Pages where /api/health returns 404/HTML, it gracefully enables Static Preview Mode.
let backendModePromise: Promise<boolean> | null = null;

async function useStaticFallback(): Promise<boolean> {
  if (!backendModePromise) {
    backendModePromise = apiClient
      .get('/health', { timeout: 3500 })
      .then((res) => {
        const isTripReadyJson =
          res.data && typeof res.data === 'object' && res.data.service === 'TripReady API';
        return !isTripReadyJson;
      })
      .catch((err) => {
        const host = typeof window !== 'undefined' ? window.location.hostname : '';
        const hasConfiguredApi = Boolean(import.meta.env.VITE_API_BASE_URL);
        const status = axios.isAxiosError(err) ? err.response?.status : undefined;
        if (
          !hasConfiguredApi &&
          (host.endsWith('github.io') || host === '' || status === 404 || status === 405)
        ) {
          return true;
        }
        return false;
      });
  }
  return backendModePromise;
}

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
    if (await useStaticFallback()) return staticFallbackApi.auth.register(payload);
    const { data } = await apiClient.post('/auth/register', payload);
    return data.data;
  },
  async login(payload: {
    email: string;
    password: string;
    rememberMe?: boolean;
  }): Promise<{ token: string; user: UserProfile }> {
    if (await useStaticFallback()) return staticFallbackApi.auth.login(payload);
    const { data } = await apiClient.post('/auth/login', payload);
    return data.data;
  },
  async logout(): Promise<void> {
    if (await useStaticFallback()) {
      await staticFallbackApi.auth.logout();
      setAuthToken(null);
      return;
    }
    await apiClient.post('/auth/logout');
    setAuthToken(null);
  },
  async me(): Promise<{ token?: string; user: UserProfile }> {
    if (await useStaticFallback()) return staticFallbackApi.auth.me();
    const { data } = await apiClient.get('/auth/me');
    return data.data;
  },
};

export const dashboardApi = {
  async getStats(): Promise<DashboardStatsResponse> {
    if (await useStaticFallback()) return staticFallbackApi.dashboard.getStats();
    const { data } = await apiClient.get('/dashboard/stats');
    return data.data;
  },
  async getUpcomingTrips(): Promise<TripRecord[]> {
    if (await useStaticFallback()) return staticFallbackApi.dashboard.getUpcomingTrips();
    const { data } = await apiClient.get('/dashboard/upcoming-trips');
    return data.data.trips;
  },
  async getAlerts(): Promise<DashboardAlertsResponse> {
    if (await useStaticFallback()) return staticFallbackApi.dashboard.getAlerts();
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
    if (await useStaticFallback()) return staticFallbackApi.trips.list(params);
    const { data } = await apiClient.get('/trips', { params });
    return data.data;
  },
  async getById(id: string): Promise<TripDetailResponse> {
    if (await useStaticFallback()) return staticFallbackApi.trips.getById(id);
    const { data } = await apiClient.get(`/trips/${id}`);
    return data.data;
  },
  async create(payload: Record<string, unknown>): Promise<TripRecord> {
    if (await useStaticFallback()) return staticFallbackApi.trips.create(payload);
    const { data } = await apiClient.post('/trips', payload);
    return data.data.trip;
  },
  async update(id: string, payload: Record<string, unknown>): Promise<TripRecord> {
    if (await useStaticFallback()) return staticFallbackApi.trips.update(id, payload);
    const { data } = await apiClient.put(`/trips/${id}`, payload);
    return data.data.trip;
  },
  async remove(id: string): Promise<void> {
    if (await useStaticFallback()) return staticFallbackApi.trips.remove(id);
    await apiClient.delete(`/trips/${id}`);
  },
};

export const travellersApi = {
  async list(tripId: string): Promise<TravellerRecord[]> {
    if (await useStaticFallback()) return staticFallbackApi.travellers.list(tripId);
    const { data } = await apiClient.get(`/trips/${tripId}/travellers`);
    return data.data.travellers;
  },
  async create(tripId: string, payload: Record<string, unknown>): Promise<TravellerRecord> {
    if (await useStaticFallback()) return staticFallbackApi.travellers.create(tripId, payload);
    const { data } = await apiClient.post(`/trips/${tripId}/travellers`, payload);
    return data.data.traveller;
  },
  async update(id: string, payload: Record<string, unknown>): Promise<TravellerRecord> {
    if (await useStaticFallback()) return staticFallbackApi.travellers.update(id, payload);
    const { data } = await apiClient.put(`/travellers/${id}`, payload);
    return data.data.traveller;
  },
  async remove(id: string): Promise<void> {
    if (await useStaticFallback()) return staticFallbackApi.travellers.remove(id);
    await apiClient.delete(`/travellers/${id}`);
  },
};

export const documentsApi = {
  async listAll(params?: {
    status?: string;
    search?: string;
    tripId?: string;
  }): Promise<DocumentRecord[]> {
    if (await useStaticFallback()) return staticFallbackApi.documents.listAll(params);
    const { data } = await apiClient.get('/documents', { params });
    return data.data.documents;
  },
  async listByTrip(
    tripId: string,
    params?: { status?: string; travellerId?: string; search?: string }
  ): Promise<DocumentRecord[]> {
    if (await useStaticFallback()) return staticFallbackApi.documents.listByTrip(tripId);
    const { data } = await apiClient.get(`/trips/${tripId}/documents`, { params });
    return data.data.documents;
  },
  async create(tripId: string, payload: Record<string, unknown>): Promise<DocumentRecord> {
    if (await useStaticFallback()) return staticFallbackApi.documents.create(tripId, payload);
    const { data } = await apiClient.post(`/trips/${tripId}/documents`, payload);
    return data.data.document;
  },
  async update(id: string, payload: Record<string, unknown>): Promise<DocumentRecord> {
    if (await useStaticFallback()) return staticFallbackApi.documents.update(id, payload);
    const { data } = await apiClient.put(`/documents/${id}`, payload);
    return data.data.document;
  },
  async remove(id: string): Promise<void> {
    if (await useStaticFallback()) return staticFallbackApi.documents.remove(id);
    await apiClient.delete(`/documents/${id}`);
  },
  async uploadFile(id: string, file: File): Promise<DocumentRecord> {
    if (await useStaticFallback()) return staticFallbackApi.documents.uploadFile(id, file);
    const formData = new FormData();
    formData.append('file', file);
    const { data } = await apiClient.post(`/documents/${id}/upload`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data.data.document;
  },
  async downloadFile(id: string, fallbackName: string): Promise<void> {
    if (await useStaticFallback()) {
      throw new Error('File download requires the live Express backend server.');
    }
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
    if (await useStaticFallback()) return staticFallbackApi.checklist.list(tripId);
    const { data } = await apiClient.get(`/trips/${tripId}/checklist`);
    return data.data;
  },
  async create(
    tripId: string,
    payload: Record<string, unknown>
  ): Promise<{ item: ChecklistItemRecord; readiness: ReadinessSummary }> {
    if (await useStaticFallback()) return staticFallbackApi.checklist.create(tripId, payload);
    const { data } = await apiClient.post(`/trips/${tripId}/checklist`, payload);
    return data.data;
  },
  async update(
    id: string,
    payload: Record<string, unknown>
  ): Promise<{ item: ChecklistItemRecord; readiness?: ReadinessSummary }> {
    if (await useStaticFallback()) return staticFallbackApi.checklist.update(id, payload);
    const { data } = await apiClient.put(`/checklist/${id}`, payload);
    return data.data;
  },
  async remove(id: string): Promise<{ readiness?: ReadinessSummary }> {
    if (await useStaticFallback()) return staticFallbackApi.checklist.remove(id);
    const { data } = await apiClient.delete(`/checklist/${id}`);
    return data.data;
  },
};

export const bookingsApi = {
  async listAll(): Promise<BookingRecord[]> {
    if (await useStaticFallback()) return staticFallbackApi.bookings.listAll();
    const { data } = await apiClient.get('/bookings');
    return data.data.bookings;
  },
  async listByTrip(tripId: string): Promise<{
    bookings: BookingRecord[];
    missingExpectedBookings: string[];
  }> {
    if (await useStaticFallback()) return staticFallbackApi.bookings.listByTrip(tripId);
    const { data } = await apiClient.get(`/trips/${tripId}/bookings`);
    return data.data;
  },
  async create(
    tripId: string,
    payload: Record<string, unknown>
  ): Promise<{ booking: BookingRecord; missingExpectedBookings: string[] }> {
    if (await useStaticFallback()) return staticFallbackApi.bookings.create(tripId, payload);
    const { data } = await apiClient.post(`/trips/${tripId}/bookings`, payload);
    return data.data;
  },
  async update(id: string, payload: Record<string, unknown>): Promise<BookingRecord> {
    if (await useStaticFallback()) return staticFallbackApi.bookings.update(id, payload);
    const { data } = await apiClient.put(`/bookings/${id}`, payload);
    return data.data.booking;
  },
  async remove(id: string): Promise<void> {
    if (await useStaticFallback()) return staticFallbackApi.bookings.remove(id);
    await apiClient.delete(`/bookings/${id}`);
  },
};

export const notificationsApi = {
  async list(): Promise<{ notifications: NotificationRecord[]; unreadCount: number }> {
    if (await useStaticFallback()) return staticFallbackApi.notifications.list();
    const { data } = await apiClient.get('/notifications');
    return data.data;
  },
  async markRead(id: string): Promise<void> {
    if (await useStaticFallback()) return staticFallbackApi.notifications.markRead(id);
    await apiClient.patch(`/notifications/${id}/read`);
  },
  async markAllRead(): Promise<void> {
    if (await useStaticFallback()) return staticFallbackApi.notifications.markAllRead();
    await apiClient.patch('/notifications/read-all');
  },
};
