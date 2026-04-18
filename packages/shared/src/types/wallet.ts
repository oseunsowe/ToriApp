// All monetary values stored in KOBO (1 NGN = 100 KOBO) — never floats
export type Kobo = number;

export type TransactionType = 'credit' | 'debit';
export type TransactionStatus = 'pending' | 'success' | 'failed' | 'reversed';

export interface Wallet {
  id: string;
  userId: string;
  balanceKobo: Kobo;         // Never use NGN floats — always kobo integers
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface Transaction {
  id: string;
  reference: string;         // Unique idempotency key
  walletId: string;
  type: TransactionType;
  amountKobo: Kobo;
  balanceBeforeKobo: Kobo;
  balanceAfterKobo: Kobo;
  status: TransactionStatus;
  description: string;
  recipientId?: string;
  conversationId?: string;   // For in-chat payments
  metadata?: Record<string, unknown>;
  createdAt: Date;
}
