'use client';

import { useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { useOrganization } from '@/components/providers/organization-provider';

function getWsBaseUrl(): string {
  if (process.env.NEXT_PUBLIC_API_URL) {
    return process.env.NEXT_PUBLIC_API_URL.replace('/api/v1', '');
  }
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    return `http://${host}:4000`;
  }
  return 'http://localhost:4000';
}

type RealtimeHandlers = {
  onSyncUpdate?: (payload: unknown) => void;
  onQueueUpdate?: (payload: unknown) => void;
  onNotification?: (payload: unknown) => void;
};

export function useRealtime(handlers: RealtimeHandlers = {}) {
  const { organizationId } = useOrganization();
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    if (!organizationId) return;

    let socket: Socket | null = io(`${getWsBaseUrl()}/realtime`, {
      transports: ['websocket'],
      query: { organizationId },
    });

    socket.on('sync:started', (payload) => handlersRef.current.onSyncUpdate?.(payload));
    socket.on('sync:completed', (payload) => handlersRef.current.onSyncUpdate?.(payload));
    socket.on('sync:failed', (payload) => handlersRef.current.onSyncUpdate?.(payload));
    socket.on('queue:update', (payload) => handlersRef.current.onQueueUpdate?.(payload));
    socket.on('notification', (payload) => handlersRef.current.onNotification?.(payload));

    return () => {
      socket?.disconnect();
      socket = null;
    };
  }, [organizationId]);
}
