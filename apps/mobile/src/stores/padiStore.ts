import { create } from 'zustand';

export interface PadiMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: Date;
  isStreaming?: boolean;
}

interface PadiState {
  messages: PadiMessage[];
  isLoading: boolean;
  sessionId: string;

  addMessage: (msg: PadiMessage) => void;
  updateLastMessage: (content: string, isStreaming: boolean) => void;
  setLoading: (loading: boolean) => void;
  // PADI chat clears every 24hrs (privacy by design)
  clearHistory: () => void;
}

export const usePadiStore = create<PadiState>((set) => ({
  messages: [],
  isLoading: false,
  sessionId: `padi_${Date.now()}`,

  addMessage: (msg) =>
    set((s) => ({ messages: [...s.messages, msg] })),

  updateLastMessage: (content, isStreaming) =>
    set((s) => {
      const msgs = [...s.messages];
      const last = msgs[msgs.length - 1];
      if (last?.role === 'assistant') {
        msgs[msgs.length - 1] = { ...last, content, isStreaming };
      }
      return { messages: msgs };
    }),

  setLoading: (isLoading) => set({ isLoading }),

  clearHistory: () =>
    set({ messages: [], sessionId: `padi_${Date.now()}` }),
}));
