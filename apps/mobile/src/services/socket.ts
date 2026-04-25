import { io, Socket } from 'socket.io-client';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://192.168.18.7:3000';

let socket: Socket | null = null;

export function getSocket(): Socket | null {
  return socket;
}

export function connectSocket(accessToken: string): Socket {
  if (socket?.connected) {
    console.log('[Socket] Already connected');
    return socket;
  }

  console.log('[Socket] Connecting to:', API_URL, 'with auth token');

  try {
    socket = io(API_URL, {
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      reconnectionAttempts: 10,
      transports: ['websocket', 'polling'],
      auth: { token: accessToken },
      rejectUnauthorized: false,
      secure: false,
      path: '/socket.io/', // Explicit Socket.io path
    });

    socket.on('connect', () => {
      console.log('[Socket] ✓ Connected');
    });

    socket.on('disconnect', (reason) => {
      console.log('[Socket] Disconnected:', reason);
    });

    socket.on('connect_error', (error) => {
      console.error('[Socket] Connection error:', error.message || error);
    });

    socket.on('error', (error) => {
      console.error('[Socket] Error:', error);
    });
  } catch (error) {
    console.error('[Socket] Failed to initialize:', error);
    socket = null;
    throw error;
  }

  return socket;
}

export function closeSocket(): void {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}
