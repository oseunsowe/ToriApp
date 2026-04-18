import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { formatAmount, formatAmountCompact } from '@toriapp/shared';
import { createStorageAdapter } from '../services/storage';

const storageAdapter = createStorageAdapter('wallet-store');

export interface Transaction {
  id: string;
  reference: string;
  type: 'credit' | 'debit';
  amountKobo: number;
  balanceAfterKobo: number;
  description: string;
  recipientId?: string;
  conversationId?: string;
  status: 'pending' | 'success' | 'failed' | 'reversed';
  createdAt: string;
}

interface WalletState {
  balanceKobo: number;
  transactions: Transaction[];
  isLoading: boolean;

  // Derived (computed on access)
  formattedBalance: string;
  compactBalance: string;

  // Actions
  setBalance: (kobo: number) => void;
  addTransaction: (tx: Transaction) => void;
  setTransactions: (txs: Transaction[]) => void;
  setLoading: (loading: boolean) => void;
}

export const useWalletStore = create<WalletState>()(
  persist(
    (set, get) => ({
      balanceKobo: 0,
      transactions: [],
      isLoading: false,

      get formattedBalance() {
        return formatAmount(get().balanceKobo);
      },
      get compactBalance() {
        return formatAmountCompact(get().balanceKobo);
      },

      setBalance: (balanceKobo) => set({ balanceKobo }),

      addTransaction: (tx) =>
        set((s) => {
          const exists = s.transactions.some((t) => t.id === tx.id);
          if (exists) return s;
          const next = [tx, ...s.transactions].slice(0, 200); // Keep last 200
          return { transactions: next };
        }),

      setTransactions: (transactions) => set({ transactions }),
      setLoading: (isLoading) => set({ isLoading }),
    }),
    {
      name: 'wallet',
      storage: createJSONStorage(() => storageAdapter),
      partialize: (s) => ({ balanceKobo: s.balanceKobo, transactions: s.transactions }),
    }
  )
);
