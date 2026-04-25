import { create } from 'zustand';
import { v4 as uuidv4 } from 'uuid';
import type { ToastMessage, ToastType } from '../components/ui/Toast';

interface ToastState {
  messages: ToastMessage[];
  showToast: (title: string, body?: string, type?: ToastType, duration?: number) => void;
  dismissToast: (id: string) => void;
  clearAll: () => void;
}

export const useToastStore = create<ToastState>((set) => ({
  messages: [],

  showToast: (title, body, type = 'info', duration) =>
    set((state) => ({
      messages: [
        ...state.messages,
        {
          id: uuidv4(),
          title,
          body,
          type,
          duration,
        },
      ],
    })),

  dismissToast: (id) =>
    set((state) => ({
      messages: state.messages.filter((m) => m.id !== id),
    })),

  clearAll: () => set({ messages: [] }),
}));

// Convenience functions
export const showSuccessToast = (title: string, body?: string) =>
  useToastStore.getState().showToast(title, body, 'success', 2000);

export const showErrorToast = (title: string, body?: string) =>
  useToastStore.getState().showToast(title, body, 'error', 3000);

export const showInfoToast = (title: string, body?: string) =>
  useToastStore.getState().showToast(title, body, 'info', 2000);

export const showWarningToast = (title: string, body?: string) =>
  useToastStore.getState().showToast(title, body, 'warning', 3000);
