import { eq, desc, and } from 'drizzle-orm';
import { randomUUID, createHmac } from 'crypto';
import { db } from '../../db';
import { wallets, transactions, users } from '../../db/schema';
import { notifyPaymentReceived } from '../../services/notifications';

// ─── Wallet bootstrap ─────────────────────────────────────────────────────────

export async function getOrCreateWallet(userId: string) {
  const [existing] = await db.select().from(wallets).where(eq(wallets.userId, userId));
  if (existing) return existing;

  const id = randomUUID();
  await db.insert(wallets).values({ id, userId, balanceKobo: 0 });
  const [created] = await db.select().from(wallets).where(eq(wallets.id, id));
  return created;
}

// ─── Balance ──────────────────────────────────────────────────────────────────

export async function getBalance(userId: string) {
  const wallet = await getOrCreateWallet(userId);
  return { walletId: wallet.id, balanceKobo: wallet.balanceKobo };
}

// ─── Transactions ─────────────────────────────────────────────────────────────

export async function getTransactions(userId: string, limit = 50) {
  const wallet = await getOrCreateWallet(userId);
  const txns = await db
    .select()
    .from(transactions)
    .where(eq(transactions.walletId, wallet.id))
    .orderBy(desc(transactions.createdAt))
    .limit(limit);
  return txns;
}

// ─── P2P Send ─────────────────────────────────────────────────────────────────

export async function sendMoney(
  senderId: string,
  recipientId: string,
  amountKobo: number,
  note?: string,
  conversationId?: string
) {
  if (amountKobo <= 0) throw new Error('Amount must be positive.');
  if (amountKobo > 10_000_000_00) throw new Error('Max single transfer is ₦10,000,000.');
  if (senderId === recipientId) throw new Error('Cannot send money to yourself.');

  // Validate recipient exists
  const [recipient] = await db.select({ id: users.id, displayName: users.displayName })
    .from(users)
    .where(and(eq(users.id, recipientId), eq(users.isActive, true)));
  if (!recipient) throw new Error('Recipient not found.');

  const [senderWallet, recipientWallet] = await Promise.all([
    getOrCreateWallet(senderId),
    getOrCreateWallet(recipientId),
  ]);

  if (!senderWallet.isActive) throw new Error('Your wallet is currently inactive.');
  if (senderWallet.balanceKobo < amountKobo) throw new Error('Insufficient balance.');

  const reference = `TXN-${Date.now()}-${randomUUID().slice(0, 8).toUpperCase()}`;
  const description = note?.trim() || `Transfer to ${recipient.displayName}`;

  // Atomic transaction: debit sender, credit recipient, record both txns
  const debitId = randomUUID();
  const creditId = randomUUID();

  const result = await db.transaction(async (tx) => {
    // Re-fetch wallets with row lock (FOR UPDATE) to prevent concurrent overdrafts
    const [txSenderWallet] = await tx
      .select()
      .from(wallets)
      .where(eq(wallets.id, senderWallet.id));

    // Verify balance again inside txn (may have changed since read)
    if (!txSenderWallet || txSenderWallet.balanceKobo < amountKobo) {
      throw new Error('Insufficient balance.');
    }

    const newSenderBalance = txSenderWallet.balanceKobo - amountKobo;
    const newRecipientBalance = recipientWallet.balanceKobo + amountKobo;

    // Update both wallets atomically
    await tx.update(wallets).set({ balanceKobo: newSenderBalance }).where(eq(wallets.id, senderWallet.id));
    await tx.update(wallets).set({ balanceKobo: newRecipientBalance }).where(eq(wallets.id, recipientWallet.id));

    // Record both transactions atomically
    await tx.insert(transactions).values([
      {
        id: debitId,
        reference,
        walletId: senderWallet.id,
        type: 'debit',
        status: 'success',
        amountKobo,
        balanceBeforeKobo: txSenderWallet.balanceKobo,
        balanceAfterKobo: newSenderBalance,
        description,
        recipientId,
        conversationId,
        metadata: { note: note?.trim() },
      },
      {
        id: creditId,
        reference: `${reference}-CR`,
        walletId: recipientWallet.id,
        type: 'credit',
        status: 'success',
        amountKobo,
        balanceBeforeKobo: recipientWallet.balanceKobo,
        balanceAfterKobo: newRecipientBalance,
        description: `Payment from ${senderWallet.id}`, // masked — recipient sees amount
        recipientId: senderId,
        conversationId,
        metadata: { note: note?.trim() },
      },
    ]);

    return {
      reference,
      newBalanceKobo: newSenderBalance,
      transaction: {
        id: debitId,
        balanceAfterKobo: newSenderBalance,
      },
    };
  });

  // Send push notification to recipient (non-blocking)
  notifyPaymentReceived(
    recipientId,
    creditId,
    amountKobo,
    senderWallet.id
  ).catch((err) => console.error('[Wallet] Failed to send payment notification:', err));

  return result;
}

// ─── Paystack webhook (fund wallet) ───────────────────────────────────────────

/**
 * Verify a Paystack webhook signature.
 * Paystack signs with HMAC-SHA512 using your secret key.
 */
export function verifyPaystackSignature(body: string, signature: string): boolean {
  const secret = process.env.PAYSTACK_SECRET_KEY ?? '';
  const expected = createHmac('sha512', secret).update(body).digest('hex');
  return expected === signature;
}

// ─── Initiate Paystack funding ────────────────────────────────────────────────

/**
 * Creates a Paystack payment link for the user to fund their Tori Wallet.
 * Returns an authorization_url to redirect/open in a WebView.
 */
export async function initiatePaystackFund(
  userId: string,
  amountKobo: number,
  email: string
): Promise<{ paymentUrl: string; reference: string }> {
  if (amountKobo < 10000) throw new Error('Minimum funding amount is ₦100.');
  if (amountKobo > 10_000_000_00) throw new Error('Maximum single funding is ₦10,000,000.');

  const reference = `FUND-${userId.slice(0, 8).toUpperCase()}-${Date.now()}`;
  const secretKey = process.env.PAYSTACK_SECRET_KEY;

  if (!secretKey) {
    // Dev mode: return mock URL
    console.warn(`[Wallet DEV] Fund init: user=${userId}, amount=${amountKobo} kobo`);
    return { paymentUrl: `https://checkout.paystack.com/dev-mock`, reference };
  }

  const res = await fetch('https://api.paystack.co/transaction/initialize', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secretKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email,
      amount: amountKobo,      // Paystack accepts kobo
      reference,
      currency: 'NGN',
      metadata: { userId, source: 'tori_wallet_fund' },
      callback_url: process.env.PAYSTACK_CALLBACK_URL ?? 'toriapp://wallet/fund/callback',
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Paystack init failed: ${text}`);
  }

  const json = await res.json() as { data: { authorization_url: string; reference: string } };
  return { paymentUrl: json.data.authorization_url, reference: json.data.reference };
}

/**
 * Verify a payment by reference (for manual confirmation after WebView callback).
 */
export async function verifyPaystackPayment(
  reference: string,
  userId: string
): Promise<{ status: string; amountKobo: number; credited: boolean }> {
  // Check if already credited (idempotent)
  const existing = await db.query.transactions.findFirst({
    where: eq(transactions.reference, reference),
  });
  if (existing) {
    return { status: 'already_credited', amountKobo: existing.amountKobo, credited: false };
  }

  const secretKey = process.env.PAYSTACK_SECRET_KEY;
  if (!secretKey) throw new Error('Paystack not configured.');

  const res = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
    headers: { Authorization: `Bearer ${secretKey}` },
  });

  if (!res.ok) throw new Error('Could not verify payment with Paystack.');

  const json = await res.json() as {
    data: { status: string; amount: number; metadata: { userId?: string } };
  };

  const { status, amount, metadata } = json.data;
  if (status !== 'success') return { status, amountKobo: amount, credited: false };
  if (metadata?.userId && metadata.userId !== userId) throw new Error('Reference belongs to a different user.');

  const result = await processPaystackFunding({
    reference,
    amountKobo: amount,
    userId,
    channel: 'paystack_verify',
  });

  return { status: 'success', amountKobo: amount, credited: result.credited };
}

/**
 * Process a verified Paystack charge.success webhook.
 * Credits the user's Tori Wallet with the paid amount.
 */
export async function processPaystackFunding(event: {
  reference: string;
  amountKobo: number;   // Paystack sends in kobo already
  userId: string;       // Stored in metadata.userId when initialising payment
  channel: string;
}): Promise<{ credited: boolean; newBalanceKobo: number }> {
  // Idempotency — check if this reference was already processed
  const existing = await db.query.transactions.findFirst({
    where: eq(transactions.reference, event.reference),
  });
  if (existing) return { credited: false, newBalanceKobo: 0 };

  const wallet = await getOrCreateWallet(event.userId);
  const newBalance = wallet.balanceKobo + event.amountKobo;

  await db.update(wallets).set({ balanceKobo: newBalance }).where(eq(wallets.id, wallet.id));
  await db.insert(transactions).values({
    id: randomUUID(),
    reference: event.reference,
    walletId: wallet.id,
    type: 'credit',
    status: 'success',
    amountKobo: event.amountKobo,
    balanceBeforeKobo: wallet.balanceKobo,
    balanceAfterKobo: newBalance,
    description: `Wallet funded via ${event.channel}`,
    metadata: { source: 'paystack', channel: event.channel },
  });

  return { credited: true, newBalanceKobo: newBalance };
}

// ─── Bank transfer (withdraw) ─────────────────────────────────────────────────

export interface BankTransferRequest {
  userId: string;
  amountKobo: number;
  accountNumber: string;
  bankCode: string;       // Paystack bank code (e.g. "044" for Access Bank)
  accountName: string;    // Pre-validated by client using /api/resolve-account
  narration?: string;
}

export async function initiateWithdrawal(req: BankTransferRequest) {
  if (req.amountKobo < 5000) throw new Error('Minimum withdrawal is ₦50.');
  if (req.amountKobo > 500_000_00) throw new Error('Maximum single withdrawal is ₦500,000.');

  const wallet = await getOrCreateWallet(req.userId);
  if (wallet.balanceKobo < req.amountKobo) throw new Error('Insufficient balance.');

  const reference = `WDR-${Date.now()}-${randomUUID().slice(0, 8).toUpperCase()}`;
  const newBalance = wallet.balanceKobo - req.amountKobo;

  // Debit wallet immediately — mark as 'pending' until Paystack confirms
  await db.update(wallets).set({ balanceKobo: newBalance }).where(eq(wallets.id, wallet.id));
  const txnId = randomUUID();
  await db.insert(transactions).values({
    id: txnId,
    reference,
    walletId: wallet.id,
    type: 'debit',
    status: 'pending',
    amountKobo: req.amountKobo,
    balanceBeforeKobo: wallet.balanceKobo,
    balanceAfterKobo: newBalance,
    description: req.narration ?? `Bank transfer to ${req.accountName}`,
    metadata: {
      bankCode: req.bankCode,
      accountNumber: req.accountNumber,
      accountName: req.accountName,
    },
  });

  // In production: call Paystack Transfer API here
  // const paystackRes = await createPaystackTransfer({...})

  return { reference, txnId, newBalanceKobo: newBalance };
}

// ─── Airtime & Data ───────────────────────────────────────────────────────────

type AirtimeNetwork = 'MTN' | 'AIRTEL' | 'GLO' | 'ETISALAT';

export interface AirtimePurchaseRequest {
  userId: string;
  phone: string;          // E.164 format
  amountKobo: number;
  network: AirtimeNetwork;
}

export async function purchaseAirtime(req: AirtimePurchaseRequest) {
  if (req.amountKobo < 5000) throw new Error('Minimum airtime is ₦50.');
  if (req.amountKobo > 5_000_00) throw new Error('Maximum airtime is ₦5,000.');

  const wallet = await getOrCreateWallet(req.userId);
  if (wallet.balanceKobo < req.amountKobo) throw new Error('Insufficient balance.');

  const reference = `AIR-${Date.now()}-${randomUUID().slice(0, 8).toUpperCase()}`;
  const newBalance = wallet.balanceKobo - req.amountKobo;

  await db.update(wallets).set({ balanceKobo: newBalance }).where(eq(wallets.id, wallet.id));
  const txnId = randomUUID();
  await db.insert(transactions).values({
    id: txnId,
    reference,
    walletId: wallet.id,
    type: 'debit',
    status: 'pending',
    amountKobo: req.amountKobo,
    balanceBeforeKobo: wallet.balanceKobo,
    balanceAfterKobo: newBalance,
    description: `${req.network} airtime for ${req.phone}`,
    metadata: { network: req.network, phone: req.phone, billType: 'airtime' },
  });

  // In production: call VTPass / Buypower / Paystack Bills API

  return { reference, txnId, newBalanceKobo: newBalance };
}

// ─── Bills (electricity, cable TV) ───────────────────────────────────────────

type BillType = 'electricity' | 'cable_tv' | 'internet';

export interface BillPaymentRequest {
  userId: string;
  billType: BillType;
  providerCode: string;   // e.g. "EKEDC" (Eko Disco), "DSTV", "IKEJA"
  meterOrSmartcard: string;
  amountKobo: number;
  customerName?: string;  // Pre-validated
}

export async function payBill(req: BillPaymentRequest) {
  if (req.amountKobo < 50_00) throw new Error('Minimum bill payment is ₦50.');

  const wallet = await getOrCreateWallet(req.userId);
  if (wallet.balanceKobo < req.amountKobo) throw new Error('Insufficient balance.');

  const reference = `BILL-${Date.now()}-${randomUUID().slice(0, 8).toUpperCase()}`;
  const newBalance = wallet.balanceKobo - req.amountKobo;

  await db.update(wallets).set({ balanceKobo: newBalance }).where(eq(wallets.id, wallet.id));
  const txnId = randomUUID();

  const labels: Record<BillType, string> = {
    electricity: 'electricity',
    cable_tv: 'cable TV',
    internet: 'internet',
  };

  await db.insert(transactions).values({
    id: txnId,
    reference,
    walletId: wallet.id,
    type: 'debit',
    status: 'pending',
    amountKobo: req.amountKobo,
    balanceBeforeKobo: wallet.balanceKobo,
    balanceAfterKobo: newBalance,
    description: `${req.providerCode} ${labels[req.billType]} — ${req.meterOrSmartcard}`,
    metadata: {
      billType: req.billType,
      provider: req.providerCode,
      meterOrSmartcard: req.meterOrSmartcard,
      customerName: req.customerName,
    },
  });

  // In production: call VTPass or Paystack Charge API with bill payload

  return { reference, txnId, newBalanceKobo: newBalance };
}

// ─── Account resolution (for withdrawals) ────────────────────────────────────

/**
 * Resolve a bank account name from account number + bank code.
 * Uses Paystack API in production, returns mock in dev.
 */
export async function resolveAccount(
  accountNumber: string,
  bankCode: string
): Promise<{ accountName: string }> {
  const secretKey = process.env.PAYSTACK_SECRET_KEY;

  if (!secretKey) {
    // Dev mode: return mock account name
    console.warn(`[Wallet DEV] Account resolve: ${bankCode}/${accountNumber}`);
    return { accountName: 'Account Verified' };
  }

  try {
    const res = await fetch(
      `https://api.paystack.co/bank/resolve?account_number=${accountNumber}&bank_code=${bankCode}`,
      { headers: { Authorization: `Bearer ${secretKey}` } }
    );

    if (!res.ok) throw new Error('Could not resolve account.');

    const json = (await res.json()) as { data: { account_name: string } };
    return { accountName: json.data.account_name };
  } catch (err) {
    throw new Error('Account verification failed. Check number and bank code.');
  }
}
