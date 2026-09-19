// -----------------------------------------------------------------------------
// Data hooks — every server interaction the UI needs, built on TanStack Query,
// plus the bridge that turns realtime SSE events into precise cache
// invalidations. Components call these hooks and never touch `api` or fetch
// directly, so caching, loading/error states and live updates are consistent
// across the whole app.
// -----------------------------------------------------------------------------

import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryOptions,
} from '@tanstack/react-query';
import { useEffect } from 'react';
import { api, type LocationRef } from './api';
import { useRealtimeEvent } from './realtime';
import type {
  BookingInput,
  RegisterInput,
  RealtimeEvent,
} from './types';

// ── Query keys ────────────────────────────────────────────────────────────────
// Arrays are hashed deterministically by TanStack Query, so passing a ref object
// is safe (structural equality). Partial keys let us invalidate whole families.

export const qk = {
  health: ['health'] as const,
  demoState: ['demo', 'state'] as const,
  centres: (ref?: LocationRef) => ['centres', ref ?? null] as const,
  recommendations: (ref?: LocationRef, limit?: number) => ['recommendations', ref ?? null, limit ?? null] as const,
  centre: (id: string, ref?: LocationRef) => ['centre', id, ref ?? null] as const,
  availability: (centreId: string, date?: string) => ['availability', centreId, date ?? 'today'] as const,
  officialQueue: (centreId: string) => ['officialQueue', centreId] as const,
  liveQueue: (centreId: string) => ['liveQueue', centreId] as const,
  bookingStatus: (bookingId: string) => ['bookingStatus', bookingId] as const,
  farmerStatus: (farmerId: string) => ['farmerStatus', farmerId] as const,
  notifications: (farmerId: string) => ['notifications', farmerId] as const,
  overview: ['overview'] as const,
  dashboardCentres: ['dashboardCentres'] as const,
  analytics: ['analytics'] as const,
};

// ── Queries ─────────────────────────────────────────────────────────────────

export function useHealth() {
  return useQuery({ queryKey: qk.health, queryFn: api.health, staleTime: 30_000 });
}

export function useDemoState() {
  return useQuery({ queryKey: qk.demoState, queryFn: api.demoState, staleTime: 10_000 });
}

export function useCentres(ref?: LocationRef) {
  return useQuery({ queryKey: qk.centres(ref), queryFn: () => api.listCentres(ref), staleTime: 5_000 });
}

export function useRecommendations(ref?: LocationRef, limit?: number, enabled = true) {
  return useQuery({
    queryKey: qk.recommendations(ref, limit),
    queryFn: () => api.recommendations(ref, limit),
    enabled: enabled && !!ref,
    staleTime: 5_000,
  });
}

export function useCentre(id: string | undefined, ref?: LocationRef) {
  return useQuery({
    queryKey: qk.centre(id ?? '', ref),
    queryFn: () => api.getCentre(id!, ref),
    enabled: !!id,
    staleTime: 5_000,
  });
}

export function useAvailability(centreId: string | undefined, date?: string) {
  return useQuery({
    queryKey: qk.availability(centreId ?? '', date),
    queryFn: () => api.availability(centreId!, date),
    enabled: !!centreId,
    staleTime: 5_000,
  });
}

export function useOfficialQueue(centreId: string | undefined, options?: Partial<UseQueryOptions<Awaited<ReturnType<typeof api.officialQueue>>>>) {
  return useQuery({
    queryKey: qk.officialQueue(centreId ?? ''),
    queryFn: () => api.officialQueue(centreId!),
    enabled: !!centreId,
    staleTime: 2_000,
    ...options,
  });
}

export function useLiveQueue(centreId: string | undefined) {
  return useQuery({
    queryKey: qk.liveQueue(centreId ?? ''),
    queryFn: () => api.liveQueue(centreId!),
    enabled: !!centreId,
    staleTime: 2_000,
  });
}

export function useBookingStatus(bookingId: string | undefined) {
  return useQuery({
    queryKey: qk.bookingStatus(bookingId ?? ''),
    queryFn: () => api.bookingStatus(bookingId!),
    enabled: !!bookingId,
    staleTime: 2_000,
  });
}

export function useFarmerStatus(farmerId: string | undefined) {
  return useQuery({
    queryKey: qk.farmerStatus(farmerId ?? ''),
    queryFn: () => api.farmerStatus(farmerId!),
    enabled: !!farmerId,
    staleTime: 2_000,
  });
}

export function useNotifications(farmerId: string | undefined) {
  return useQuery({
    queryKey: qk.notifications(farmerId ?? ''),
    queryFn: () => api.notifications(farmerId!),
    enabled: !!farmerId,
    staleTime: 5_000,
  });
}

export function useOverview() {
  return useQuery({ queryKey: qk.overview, queryFn: api.overview, staleTime: 3_000 });
}

export function useDashboardCentres() {
  return useQuery({ queryKey: qk.dashboardCentres, queryFn: api.dashboardCentres, staleTime: 3_000 });
}

export function useAnalytics() {
  return useQuery({ queryKey: qk.analytics, queryFn: api.analytics, staleTime: 5_000 });
}

// ── Mutations ─────────────────────────────────────────────────────────────────

export function useRegisterFarmer() {
  return useMutation({ mutationFn: (input: RegisterInput) => api.registerFarmer(input) });
}

export function useBook() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: BookingInput) => api.book(input),
    onSuccess: (conf) => {
      qc.invalidateQueries({ queryKey: ['availability', conf.booking.centreId] });
      qc.invalidateQueries({ queryKey: ['centres'] });
      qc.invalidateQueries({ queryKey: qk.overview });
    },
  });
}

/** Shared invalidation for the official queue actions (check-in/start/complete). */
function useQueueAction(mutationFn: (bookingId: string, counter?: number) => Promise<unknown>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ bookingId, counter }: { bookingId: string; counter?: number }) => mutationFn(bookingId, counter),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['officialQueue'] });
      qc.invalidateQueries({ queryKey: ['liveQueue'] });
      qc.invalidateQueries({ queryKey: qk.overview });
      qc.invalidateQueries({ queryKey: qk.analytics });
    },
  });
}

export const useCheckIn = () => useQueueAction((id) => api.checkIn(id));
export const useStartProcessing = () => useQueueAction((id, counter) => api.startProcessing(id, counter));
export const useComplete = () => useQueueAction((id) => api.complete(id));
export const useNoShow = () => useQueueAction((id) => api.noShow(id));

export function useMarkNotificationRead(farmerId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.markNotificationRead(id),
    onSuccess: () => farmerId && qc.invalidateQueries({ queryKey: qk.notifications(farmerId) }),
  });
}

export function useMarkAllNotificationsRead(farmerId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.markAllNotificationsRead(farmerId!),
    onSuccess: () => farmerId && qc.invalidateQueries({ queryKey: qk.notifications(farmerId) }),
  });
}

export function useDemoControls() {
  const qc = useQueryClient();
  const invalidateAll = () => qc.invalidateQueries();
  const setMode = useMutation({ mutationFn: (on: boolean) => api.setDemoMode(on), onSuccess: invalidateAll });
  const reset = useMutation({ mutationFn: () => api.resetDemo(), onSuccess: invalidateAll });
  const tick = useMutation({ mutationFn: () => api.tickDemo() });
  return { setMode, reset, tick };
}

// ── Realtime → cache invalidation ─────────────────────────────────────────────

/**
 * Mount once near the app root. Translates each realtime event into the precise
 * set of query invalidations it implies, so screens update the instant the
 * backend changes. On (re)connect the backend sends a `hello` event; we treat
 * that as a signal to resync everything, covering any events missed while the
 * connection was briefly down.
 */
export function useRealtimeInvalidation(): void {
  const qc = useQueryClient();

  useRealtimeEvent('all', (e: RealtimeEvent) => {
    const centreId = e.centreId;
    const farmerId = e.farmerId;
    const bookingId =
      e.payload && typeof e.payload === 'object' && 'bookingId' in e.payload
        ? String((e.payload as { bookingId: unknown }).bookingId)
        : undefined;

    switch (e.type) {
      case 'hello':
        // Fresh connection — resync all cached data.
        qc.invalidateQueries();
        break;

      case 'queue:update':
        if (centreId) {
          qc.invalidateQueries({ queryKey: qk.liveQueue(centreId) });
          qc.invalidateQueries({ queryKey: qk.officialQueue(centreId) });
          qc.invalidateQueries({ queryKey: ['availability', centreId] });
          qc.invalidateQueries({ queryKey: ['centre', centreId] });
        }
        qc.invalidateQueries({ queryKey: ['centres'] });
        qc.invalidateQueries({ queryKey: qk.dashboardCentres });
        break;

      case 'booking:created':
        if (centreId) {
          qc.invalidateQueries({ queryKey: qk.liveQueue(centreId) });
          qc.invalidateQueries({ queryKey: qk.officialQueue(centreId) });
          qc.invalidateQueries({ queryKey: ['availability', centreId] });
        }
        if (farmerId) qc.invalidateQueries({ queryKey: qk.farmerStatus(farmerId) });
        qc.invalidateQueries({ queryKey: ['centres'] });
        qc.invalidateQueries({ queryKey: qk.dashboardCentres });
        break;

      case 'status:update':
        if (farmerId) qc.invalidateQueries({ queryKey: qk.farmerStatus(farmerId) });
        if (bookingId) qc.invalidateQueries({ queryKey: qk.bookingStatus(bookingId) });
        break;

      case 'notification':
        if (farmerId) qc.invalidateQueries({ queryKey: qk.notifications(farmerId) });
        break;

      case 'centre:update':
        if (centreId) qc.invalidateQueries({ queryKey: ['centre', centreId] });
        qc.invalidateQueries({ queryKey: ['centres'] });
        qc.invalidateQueries({ queryKey: qk.dashboardCentres });
        break;

      case 'dashboard:update':
        qc.invalidateQueries({ queryKey: qk.overview });
        qc.invalidateQueries({ queryKey: qk.analytics });
        qc.invalidateQueries({ queryKey: qk.dashboardCentres });
        break;

      case 'demo:tick':
        // The whole board can move on a tick — refresh every live surface.
        qc.invalidateQueries({ queryKey: ['liveQueue'] });
        qc.invalidateQueries({ queryKey: ['officialQueue'] });
        qc.invalidateQueries({ queryKey: ['farmerStatus'] });
        qc.invalidateQueries({ queryKey: ['bookingStatus'] });
        qc.invalidateQueries({ queryKey: ['centres'] });
        qc.invalidateQueries({ queryKey: ['availability'] });
        qc.invalidateQueries({ queryKey: qk.dashboardCentres });
        qc.invalidateQueries({ queryKey: qk.overview });
        qc.invalidateQueries({ queryKey: qk.analytics });
        break;

      case 'demo:mode':
        qc.invalidateQueries({ queryKey: qk.demoState });
        qc.invalidateQueries({ queryKey: qk.health });
        qc.invalidateQueries({ queryKey: qk.overview });
        break;
    }
  });

  // Also refetch the moment the tab regains focus (belt-and-suspenders).
  useEffect(() => {
    const onFocus = () => qc.invalidateQueries({ queryKey: ['overview'] });
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [qc]);
}
