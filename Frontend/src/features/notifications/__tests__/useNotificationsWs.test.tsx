import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const hooks = vi.hoisted(() => ({
  dispatch: vi.fn(),
  apiFetch: vi.fn(),
  authStatus: 'authenticated' as 'authenticated' | 'unauthenticated',
}));

vi.mock('@/shared/store/hooks', () => ({
  useAppDispatch: () => hooks.dispatch,
  useAppSelector: () => hooks.authStatus,
}));
vi.mock('@/shared/api/client', () => ({ apiFetch: hooks.apiFetch }));
vi.mock('@/shared/store/cloudSync', () => ({ requestCloudRefresh: vi.fn() }));

import { useNotificationsWs } from '../useNotificationsWs';

class MockWebSocket {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;
  static instances: MockWebSocket[] = [];

  readyState = MockWebSocket.CONNECTING;
  onopen: ((event: Event) => void) | null = null;
  onclose: ((event: CloseEvent) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  onmessage: ((event: MessageEvent) => void) | null = null;
  closeStateAtCall: number | null = null;
  close = vi.fn(() => {
    this.closeStateAtCall = this.readyState;
    this.readyState = MockWebSocket.CLOSED;
    this.onclose?.({ code: 1006, reason: '', wasClean: false } as CloseEvent);
  });

  constructor() {
    MockWebSocket.instances.push(this);
  }

  emitOpen() {
    this.readyState = MockWebSocket.OPEN;
    this.onopen?.(new Event('open'));
  }

  emitClose(code: number, reason = '') {
    this.readyState = MockWebSocket.CLOSED;
    this.onclose?.({ code, reason, wasClean: code === 1000 } as CloseEvent);
  }

  emitError() {
    this.onerror?.(new Event('error'));
  }

  emitMessage(data: unknown) {
    this.onmessage?.({ data } as MessageEvent);
  }
}

describe('useNotificationsWs lifecycle', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    hooks.dispatch.mockReset();
    hooks.apiFetch.mockReset().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ ok: true, notifications: [], unreadCount: 0 }),
    });
    hooks.authStatus = 'authenticated';
    MockWebSocket.instances = [];
    vi.stubGlobal('WebSocket', MockWebSocket);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  const mount = () => renderHook(() => useNotificationsWs());

  const mountAndStart = () => {
    const hook = mount();
    act(() => vi.advanceTimersByTime(0));
    return hook;
  };

  it('retrieves existing notifications from the REST endpoint on authenticated mount', async () => {
    const existing = { _id: 'notification-1', read: false };
    hooks.apiFetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ ok: true, notifications: [existing], unreadCount: 1 }),
    });
    mount();
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(hooks.apiFetch).toHaveBeenCalledWith(expect.stringContaining('/notifications?limit=50'));
    expect(hooks.dispatch.mock.calls.some(([action]) =>
      action?.type === 'notifications/setNotifications' && action.payload[0]._id === existing._id,
    )).toBe(true);
  });

  it('StrictMode setup-cleanup-setup creates only one socket after the probe', () => {
    renderHook(() => useNotificationsWs(), { reactStrictMode: true });

    expect(MockWebSocket.instances).toHaveLength(0);
    act(() => vi.advanceTimersByTime(0));

    expect(MockWebSocket.instances).toHaveLength(1);
    expect(MockWebSocket.instances[0].close).not.toHaveBeenCalled();
    act(() => MockWebSocket.instances[0].emitOpen());
    expect(MockWebSocket.instances[0].readyState).toBe(MockWebSocket.OPEN);
  });

  it('does not recreate a connection on ordinary rerenders', () => {
    const hook = mountAndStart();
    hook.rerender();
    hook.rerender();
    expect(MockWebSocket.instances).toHaveLength(1);
  });

  it('keeps a successful connection open without scheduling a reconnect', () => {
    mountAndStart();
    const ws = MockWebSocket.instances[0];
    act(() => ws.emitOpen());
    act(() => vi.advanceTimersByTime(60_000));

    expect(MockWebSocket.instances).toHaveLength(1);
    expect(ws.close).not.toHaveBeenCalled();
  });

  it('recovers from a transient close with one reconnect timer', () => {
    mountAndStart();
    const first = MockWebSocket.instances[0];
    act(() => first.emitOpen());
    act(() => first.emitClose(1006));
    act(() => first.emitClose(1006));
    act(() => vi.advanceTimersByTime(999));
    expect(MockWebSocket.instances).toHaveLength(1);
    act(() => vi.advanceTimersByTime(1));
    expect(MockWebSocket.instances).toHaveLength(2);
  });

  it.each([4001, 4003])('does not retry terminal server close code %s', (code) => {
    mountAndStart();
    act(() => MockWebSocket.instances[0].emitClose(code));
    act(() => vi.advanceTimersByTime(60_000));

    expect(MockWebSocket.instances).toHaveLength(1);
  });

  it('ignores a stale close callback after a replacement socket is active', () => {
    mountAndStart();
    const first = MockWebSocket.instances[0];
    act(() => first.emitClose(1006));
    act(() => vi.advanceTimersByTime(1000));
    const second = MockWebSocket.instances[1];
    act(() => second.emitOpen());
    act(() => first.emitClose(1006));
    act(() => vi.advanceTimersByTime(5000));

    expect(MockWebSocket.instances).toHaveLength(2);
    expect(second.readyState).toBe(MockWebSocket.OPEN);
  });

  it('waits for close after a connecting-socket error before scheduling recovery', () => {
    mountAndStart();
    const first = MockWebSocket.instances[0];
    act(() => first.emitError());

    expect(first.close).not.toHaveBeenCalled();
    expect(MockWebSocket.instances).toHaveLength(1);
    act(() => first.emitClose(1006));
    act(() => vi.advanceTimersByTime(1000));
    expect(MockWebSocket.instances).toHaveLength(2);
  });

  it('cleans up the socket and reconnect timer on unmount', () => {
    const hook = mountAndStart();
    const first = MockWebSocket.instances[0];
    act(() => first.emitClose(1006));
    hook.unmount();
    act(() => vi.advanceTimersByTime(60_000));

    expect(first.close).not.toHaveBeenCalled();
    expect(MockWebSocket.instances).toHaveLength(1);
  });

  it('closes an active socket and removes its listeners on unmount', () => {
    const hook = mountAndStart();
    const ws = MockWebSocket.instances[0];
    act(() => ws.emitOpen());
    hook.unmount();

    expect(ws.close).toHaveBeenCalledTimes(1);
    expect(ws.onopen).toBeNull();
    expect(ws.onmessage).toBeNull();
    expect(ws.onerror).toBeNull();
    expect(ws.onclose).toBeNull();
    act(() => vi.advanceTimersByTime(60_000));
    expect(MockWebSocket.instances).toHaveLength(1);
  });

  it('intentionally closes a CONNECTING socket on unmount without reconnecting', () => {
    const hook = mountAndStart();
    const ws = MockWebSocket.instances[0];
    expect(ws.readyState).toBe(MockWebSocket.CONNECTING);
    hook.unmount();

    expect(ws.close).toHaveBeenCalledTimes(1);
    expect(ws.closeStateAtCall).toBe(MockWebSocket.CONNECTING);
    expect(ws.onclose).toBeNull();
    act(() => vi.advanceTimersByTime(60_000));
    expect(MockWebSocket.instances).toHaveLength(1);
  });

  it('stops reconnecting when authentication changes to signed out', () => {
    const hook = mountAndStart();
    const first = MockWebSocket.instances[0];
    act(() => first.emitClose(1006));
    hooks.authStatus = 'unauthenticated';
    hook.rerender();
    act(() => vi.advanceTimersByTime(60_000));

    expect(MockWebSocket.instances).toHaveLength(1);
  });

  it('cancels a pending connection when unmounted before the deferred connect', () => {
    const hook = mount();
    hook.unmount();
    act(() => vi.advanceTimersByTime(0));

    expect(MockWebSocket.instances).toHaveLength(0);
  });
});
