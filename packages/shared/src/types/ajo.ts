import type { Kobo } from './wallet';

export type AjoCycle = 'daily' | 'weekly' | 'monthly';
export type AjoStatus = 'pending' | 'active' | 'completed' | 'paused' | 'dissolved';

export interface AjoGroup {
  id: string;
  conversationId: string;    // Ajo is always tied to a group chat
  name: string;
  contributionAmountKobo: Kobo;
  cycle: AjoCycle;
  totalMembers: number;
  rotationOrder: string[];   // Ordered array of userId strings
  currentRound: number;      // 0-indexed
  status: AjoStatus;
  nextDueAt: Date;
  createdBy: string;
  createdAt: Date;
}

export interface AjoContribution {
  id: string;
  ajoGroupId: string;
  userId: string;
  round: number;
  amountKobo: Kobo;
  paidAt: Date;
  transactionId: string;
}
