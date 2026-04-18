/**
 * Ajo/Esusu rotating savings service.
 *
 * Lifecycle:
 *   pending  → (all members joined) → active
 *   active   → (all rounds complete) → completed
 *   active   → (organiser dissolves) → dissolved
 *   active   → (admin pause)        → paused
 *
 * Each cycle:
 *   1. Cron fires on nextDueAt
 *   2. Auto-deduct contributionAmount from every active member
 *   3. Payout pooled total to rotationOrder[currentRound] winner
 *   4. Advance currentRound; compute next nextDueAt
 *   5. If currentRound === totalMembers → complete the group
 */
import { eq, and, inArray } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import {
  db,
  ajoGroups, ajoContributions,
  wallets, transactions, users,
  conversationMembers,
} from '../../db';
import { getOrCreateWallet } from '../wallet/wallet.service';
import { redis } from '../../lib/redis';

// ─── Create ───────────────────────────────────────────────────────────────────

export interface CreateAjoParams {
  createdBy: string;
  conversationId: string;
  name: string;
  contributionAmountKobo: number;
  cycle: 'daily' | 'weekly' | 'monthly';
  totalMembers: number;
}

export async function createAjoGroup(params: CreateAjoParams) {
  if (params.totalMembers < 2 || params.totalMembers > 50) {
    throw new Error('Ajo group must have between 2 and 50 members.');
  }
  if (params.contributionAmountKobo < 5000) {
    throw new Error('Minimum contribution is ₦50 per cycle.');
  }

  const existing = await db.query.ajoGroups.findFirst({
    where: eq(ajoGroups.conversationId, params.conversationId),
  });
  if (existing) throw new Error('An Ajo group already exists for this conversation.');

  const id = randomUUID();
  await db.insert(ajoGroups).values({
    id,
    conversationId: params.conversationId,
    name: params.name,
    contributionAmountKobo: params.contributionAmountKobo,
    cycle: params.cycle,
    totalMembers: params.totalMembers,
    rotationOrder: [params.createdBy], // Organiser is first member
    currentRound: 0,
    status: 'pending',
    createdBy: params.createdBy,
  });

  return db.query.ajoGroups.findFirst({ where: eq(ajoGroups.id, id) });
}

// ─── List user's groups ────────────────────────────────────────────────────────

export async function listUserAjoGroups(userId: string) {
  const allGroups = await db.query.ajoGroups.findMany();
  // Filter to groups where user is in rotationOrder
  return allGroups.filter((g) => g.rotationOrder.includes(userId));
}

// ─── Get group by ID ──────────────────────────────────────────────────────────

export async function getAjoGroupById(ajoGroupId: string, requesterId: string) {
  const group = await db.query.ajoGroups.findFirst({ where: eq(ajoGroups.id, ajoGroupId) });
  if (!group) throw new Error('Ajo group not found.');
  if (!group.rotationOrder.includes(requesterId)) throw new Error('Access denied.');
  return group;
}

// ─── Get group ─────────────────────────────────────────────────────────────────

export async function getAjoGroup(conversationId: string, requesterId: string) {
  const group = await db.query.ajoGroups.findFirst({
    where: eq(ajoGroups.conversationId, conversationId),
  });
  if (!group) throw new Error('No Ajo group found for this conversation.');

  const membership = await db.query.conversationMembers.findFirst({
    where: and(
      eq(conversationMembers.conversationId, conversationId),
      eq(conversationMembers.userId, requesterId)
    ),
  });
  if (!membership) throw new Error('You are not a member of this group.');

  return group;
}

// ─── Contribute (manual pay) ──────────────────────────────────────────────────

export async function contributeToAjo(
  ajoGroupId: string,
  userId: string
): Promise<{ contributed: boolean; newBalanceKobo: number }> {
  const group = await db.query.ajoGroups.findFirst({ where: eq(ajoGroups.id, ajoGroupId) });
  if (!group) throw new Error('Ajo group not found.');
  if (group.status !== 'active') throw new Error('Ajo group is not active.');

  // Check not already contributed this round
  const existing = await db.query.ajoContributions.findFirst({
    where: and(
      eq(ajoContributions.ajoGroupId, ajoGroupId),
      eq(ajoContributions.userId, userId),
      eq(ajoContributions.round, group.currentRound)
    ),
  });
  if (existing) throw new Error('You have already contributed for this round.');

  const wallet = await getOrCreateWallet(userId);
  if (wallet.balanceKobo < group.contributionAmountKobo) {
    throw new Error('Insufficient wallet balance to contribute.');
  }

  const newBalance = wallet.balanceKobo - group.contributionAmountKobo;
  const reference = `AJO-${ajoGroupId.slice(0, 8)}-R${group.currentRound}-${userId.slice(0, 8)}`;
  const txnId = randomUUID();

  await db.update(wallets).set({ balanceKobo: newBalance }).where(eq(wallets.id, wallet.id));
  await db.insert(transactions).values({
    id: txnId,
    reference,
    walletId: wallet.id,
    type: 'debit',
    status: 'success',
    amountKobo: group.contributionAmountKobo,
    balanceBeforeKobo: wallet.balanceKobo,
    balanceAfterKobo: newBalance,
    description: `Ajo contribution — ${group.name} Round ${group.currentRound + 1}`,
    metadata: { ajoGroupId, round: group.currentRound },
  });

  await db.insert(ajoContributions).values({
    id: randomUUID(),
    ajoGroupId,
    userId,
    round: group.currentRound,
    amountKobo: group.contributionAmountKobo,
    transactionId: txnId,
  });

  // Check if all members have contributed — if so, trigger payout
  const contributions = await db.query.ajoContributions.findMany({
    where: and(
      eq(ajoContributions.ajoGroupId, ajoGroupId),
      eq(ajoContributions.round, group.currentRound)
    ),
  });

  if (contributions.length >= group.rotationOrder.length) {
    await payoutCurrentWinner(group);
  }

  return { contributed: true, newBalanceKobo: newBalance };
}

// ─── Payout to winner ─────────────────────────────────────────────────────────

async function payoutCurrentWinner(group: Awaited<ReturnType<typeof db.query.ajoGroups.findFirst>> & object) {
  if (!group) return;
  const winnerId = group.rotationOrder[group.currentRound];
  const poolKobo = group.contributionAmountKobo * group.rotationOrder.length;

  const winnerWallet = await getOrCreateWallet(winnerId);
  const newBalance = winnerWallet.balanceKobo + poolKobo;

  await db.update(wallets).set({ balanceKobo: newBalance }).where(eq(wallets.id, winnerWallet.id));
  await db.insert(transactions).values({
    id: randomUUID(),
    reference: `AJO-PAYOUT-${group.id.slice(0, 8)}-R${group.currentRound}`,
    walletId: winnerWallet.id,
    type: 'credit',
    status: 'success',
    amountKobo: poolKobo,
    balanceBeforeKobo: winnerWallet.balanceKobo,
    balanceAfterKobo: newBalance,
    description: `Ajo payout — ${group.name} Round ${group.currentRound + 1}`,
    metadata: { ajoGroupId: group.id, round: group.currentRound, source: 'ajo_payout' },
  });

  const nextRound = group.currentRound + 1;
  const isComplete = nextRound >= group.rotationOrder.length;

  await db.update(ajoGroups).set({
    currentRound: nextRound,
    status: isComplete ? 'completed' : 'active',
    nextDueAt: isComplete ? null : computeNextDueAt(group.cycle),
  }).where(eq(ajoGroups.id, group.id));

  // Push notification to winner
  const winnerKey = `push_token:${winnerId}`;
  await redis.setex(winnerKey, 1, 'notify'); // Trigger push in cron
}

// ─── Add member to Ajo group ──────────────────────────────────────────────────

export async function addMemberToAjoGroup(
  ajoGroupId: string,
  userId: string,
  requesterId: string
) {
  const group = await db.query.ajoGroups.findFirst({ where: eq(ajoGroups.id, ajoGroupId) });
  if (!group) throw new Error('Ajo group not found.');
  if (group.createdBy !== requesterId) throw new Error('Only the creator can add members.');
  if (group.status !== 'pending') throw new Error('Can only add members to pending groups.');
  if (group.rotationOrder.length >= group.totalMembers) {
    throw new Error('Group is already full.');
  }
  if (group.rotationOrder.includes(userId)) throw new Error('User is already a member.');

  const newRotationOrder = [...group.rotationOrder, userId];
  await db.update(ajoGroups)
    .set({ rotationOrder: newRotationOrder })
    .where(eq(ajoGroups.id, ajoGroupId));

  return db.query.ajoGroups.findFirst({ where: eq(ajoGroups.id, ajoGroupId) });
}

// ─── Activate Ajo group ────────────────────────────────────────────────────────

export async function activateAjoGroup(ajoGroupId: string, requesterId: string) {
  const group = await db.query.ajoGroups.findFirst({ where: eq(ajoGroups.id, ajoGroupId) });
  if (!group) throw new Error('Ajo group not found.');
  if (group.createdBy !== requesterId) throw new Error('Only the creator can activate the group.');
  if (group.status !== 'pending') throw new Error('Group is not in pending status.');
  if (group.rotationOrder.length !== group.totalMembers) {
    throw new Error(`Group must have all ${group.totalMembers} members to activate.`);
  }

  const nextDue = computeNextDueAt(group.cycle);
  await db.update(ajoGroups)
    .set({ status: 'active', nextDueAt: nextDue })
    .where(eq(ajoGroups.id, ajoGroupId));

  return db.query.ajoGroups.findFirst({ where: eq(ajoGroups.id, ajoGroupId) });
}

// ─── Auto-deduct cron ─────────────────────────────────────────────────────────

/**
 * Called by the cron job when `nextDueAt` is reached.
 * Deducts from all members who haven't manually paid.
 */
export async function processAutoDeductions(): Promise<number> {
  const now = new Date();
  const dueGroups = await db.query.ajoGroups.findMany({
    where: and(
      eq(ajoGroups.status, 'active')
    ),
  });

  let processed = 0;
  for (const group of dueGroups) {
    if (!group.nextDueAt || group.nextDueAt > now) continue;

    // Find members who haven't contributed this round
    const contributed = await db.query.ajoContributions.findMany({
      where: and(
        eq(ajoContributions.ajoGroupId, group.id),
        eq(ajoContributions.round, group.currentRound)
      ),
    });
    const paidUserIds = new Set(contributed.map((c) => c.userId));
    const unpaid = group.rotationOrder.filter((uid) => !paidUserIds.has(uid));

    for (const userId of unpaid) {
      try {
        await contributeToAjo(group.id, userId);
      } catch {
        // Log failed deduction but continue — member may have insufficient balance
        console.warn(`[Ajo] Auto-deduct failed for user ${userId} in group ${group.id}`);
      }
    }
    processed++;
  }
  return processed;
}

// ─── Dissolve / pause ─────────────────────────────────────────────────────────

export async function dissolveAjoGroup(ajoGroupId: string, requesterId: string) {
  const group = await db.query.ajoGroups.findFirst({ where: eq(ajoGroups.id, ajoGroupId) });
  if (!group) throw new Error('Ajo group not found.');
  if (group.createdBy !== requesterId) throw new Error('Only the organiser can dissolve the group.');
  if (group.status === 'completed') throw new Error('Group is already completed.');

  // Refund all contributions from current round that haven't been paid out
  const roundContribs = await db.query.ajoContributions.findMany({
    where: and(
      eq(ajoContributions.ajoGroupId, ajoGroupId),
      eq(ajoContributions.round, group.currentRound)
    ),
  });

  for (const contrib of roundContribs) {
    const wallet = await getOrCreateWallet(contrib.userId);
    const newBalance = wallet.balanceKobo + contrib.amountKobo;
    await db.update(wallets).set({ balanceKobo: newBalance }).where(eq(wallets.id, wallet.id));
    await db.insert(transactions).values({
      id: randomUUID(),
      reference: `AJO-REFUND-${contrib.id.slice(0, 8)}`,
      walletId: wallet.id,
      type: 'credit',
      status: 'success',
      amountKobo: contrib.amountKobo,
      balanceBeforeKobo: wallet.balanceKobo,
      balanceAfterKobo: newBalance,
      description: `Ajo refund — ${group.name} dissolved`,
      metadata: { ajoGroupId, source: 'dissolution_refund' },
    });
  }

  await db.update(ajoGroups).set({ status: 'dissolved' }).where(eq(ajoGroups.id, ajoGroupId));
}

// ─── Statement (PDF data) ─────────────────────────────────────────────────────

export async function getAjoStatement(ajoGroupId: string, requesterId: string) {
  const group = await db.query.ajoGroups.findFirst({ where: eq(ajoGroups.id, ajoGroupId) });
  if (!group) throw new Error('Ajo group not found.');
  if (!group.rotationOrder.includes(requesterId)) throw new Error('Access denied.');

  const contributions = await db.query.ajoContributions.findMany({
    where: eq(ajoContributions.ajoGroupId, ajoGroupId),
  });

  // Fetch display names for all members
  const memberRows = await db
    .select({ id: users.id, displayName: users.displayName })
    .from(users)
    .where(inArray(users.id, group.rotationOrder));
  const nameMap = Object.fromEntries(memberRows.map((u) => [u.id, u.displayName]));

  const totalPoolPerRound = group.contributionAmountKobo * group.rotationOrder.length;

  return {
    group: {
      id: group.id,
      name: group.name,
      contributionAmountKobo: group.contributionAmountKobo,
      cycle: group.cycle,
      totalMembers: group.totalMembers,
      currentRound: group.currentRound,
      status: group.status,
      startedAt: group.createdAt,
    },
    rotationSchedule: group.rotationOrder.map((uid, idx) => ({
      round: idx + 1,
      recipientId: uid,
      recipientName: nameMap[uid] ?? 'Unknown',
      payoutAmountKobo: totalPoolPerRound,
      status: idx < group.currentRound ? 'paid' : idx === group.currentRound ? 'current' : 'upcoming',
    })),
    contributions: contributions.map((c) => ({
      round: c.round + 1,
      userId: c.userId,
      name: nameMap[c.userId] ?? 'Unknown',
      amountKobo: c.amountKobo,
      paidAt: c.paidAt,
    })),
    summary: {
      totalContributedKobo: contributions.reduce((s, c) => s + c.amountKobo, 0),
      roundsCompleted: group.currentRound,
      roundsRemaining: group.totalMembers - group.currentRound,
    },
  };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function computeNextDueAt(cycle: 'daily' | 'weekly' | 'monthly'): Date {
  const d = new Date();
  if (cycle === 'daily') d.setDate(d.getDate() + 1);
  else if (cycle === 'weekly') d.setDate(d.getDate() + 7);
  else d.setMonth(d.getMonth() + 1);
  return d;
}
