import type { Request, Response } from 'express';
import { z, ZodError } from 'zod';
import * as svc from './wallet.service';

function handleError(res: Response, err: unknown) {
  if (err instanceof ZodError) {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid input.', details: err.flatten() } });
  }
  const message = err instanceof Error ? err.message : 'Something went wrong.';
  const status =
    message.includes('Insufficient') ? 402 :
    message.includes('not found') ? 404 :
    message.includes('yourself') || message.includes('inactive') ? 400 : 500;
  return res.status(status).json({ success: false, error: { code: 'ERROR', message } });
}

// ─── Balance ──────────────────────────────────────────────────────────────────

export async function getBalance(req: Request, res: Response) {
  try {
    const data = await svc.getBalance(req.userId);
    return res.json({ success: true, data });
  } catch (err) { return handleError(res, err); }
}

// ─── Resolve account for withdrawal ────────────────────────────────────────────

export async function resolveAccount(req: Request, res: Response) {
  try {
    const { accountNumber, bankCode } = req.query;
    if (!accountNumber || !bankCode) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'accountNumber and bankCode required.' } });
    }
    const data = await svc.resolveAccount(accountNumber as string, bankCode as string);
    return res.json({ success: true, data });
  } catch (err) { return handleError(res, err); }
}

// ─── Transactions ─────────────────────────────────────────────────────────────

export async function getTransactions(req: Request, res: Response) {
  try {
    const limit = Math.min(Number(req.query.limit ?? 50), 200);
    const txns = await svc.getTransactions(req.userId, limit);
    return res.json({ success: true, data: { transactions: txns } });
  } catch (err) { return handleError(res, err); }
}

// ─── Send ─────────────────────────────────────────────────────────────────────

const SendSchema = z.object({
  recipientId: z.string().uuid(),
  amountKobo: z.number().int().positive(),
  note: z.string().max(100).optional(),
  conversationId: z.string().uuid().optional(),
  pin: z.string().length(4).regex(/^\d+$/),
});

export async function sendMoney(req: Request, res: Response) {
  try {
    const { recipientId, amountKobo, note, conversationId } = SendSchema.parse(req.body);
    // PIN verification would go here (compare against hashed PIN in users table)
    // For MVP Phase 2, PIN is stored in users table — skip for Phase 1 scaffolding
    const result = await svc.sendMoney(req.userId, recipientId, amountKobo, note, conversationId);

    // Emit payment:received to recipient via Socket.io
    const io = req.app.get('io');
    if (io) {
      io.to(`user:${recipientId}`).emit('payment:received', {
        senderId: req.userId,
        amountKobo,
        reference: result.reference,
        conversationId,
      });
    }

    return res.json({ success: true, data: result });
  } catch (err) { return handleError(res, err); }
}

// ─── Paystack funding webhook ─────────────────────────────────────────────────

export async function paystackWebhook(req: Request, res: Response) {
  const signature = req.headers['x-paystack-signature'] as string;
  const rawBody = JSON.stringify(req.body); // Must come from raw-body middleware

  if (!svc.verifyPaystackSignature(rawBody, signature)) {
    return res.status(401).json({ success: false, error: { code: 'INVALID_SIGNATURE', message: 'Webhook signature mismatch.' } });
  }

  const { event, data } = req.body;

  if (event === 'charge.success') {
    const userId: string = data?.metadata?.userId;
    if (!userId) {
      return res.status(400).json({ success: false, error: { code: 'MISSING_USER', message: 'userId missing from metadata.' } });
    }
    try {
      const result = await svc.processPaystackFunding({
        reference: data.reference,
        amountKobo: data.amount, // Paystack sends in kobo
        userId,
        channel: data.channel ?? 'unknown',
      });

      // Notify user of the credit via Socket.io
      const io = req.app.get('io');
      if (io && result.credited) {
        io.to(`user:${userId}`).emit('payment:received', {
          transactionId: data.reference,
          conversationId: '',
          amountKobo: data.amount,
          senderId: 'system',
        });
      }
    } catch (err) {
      console.error('[Wallet] Paystack webhook processing error:', err);
    }
  }

  // Always 200 Paystack to prevent retries
  return res.sendStatus(200);
}

// ─── Fund wallet (Paystack initiation) ───────────────────────────────────────

const FundSchema = z.object({
  amountKobo: z.number().int().min(10000, 'Minimum funding is ₦100.'),
  email: z.string().email(),
});

export async function fundWallet(req: Request, res: Response) {
  try {
    const { amountKobo, email } = FundSchema.parse(req.body);
    const result = await svc.initiatePaystackFund(req.userId, amountKobo, email);
    return res.status(201).json({ success: true, data: result });
  } catch (err) { return handleError(res, err); }
}

const VerifyFundSchema = z.object({ reference: z.string().min(5) });

export async function verifyFund(req: Request, res: Response) {
  try {
    const { reference } = VerifyFundSchema.parse(req.body);
    const result = await svc.verifyPaystackPayment(reference, req.userId);
    return res.json({ success: true, data: result });
  } catch (err) { return handleError(res, err); }
}

// ─── Bank transfer (withdraw) ─────────────────────────────────────────────────

const WithdrawSchema = z.object({
  amountKobo: z.number().int().positive(),
  accountNumber: z.string().length(10),
  bankCode: z.string().min(2).max(6),
  accountName: z.string().min(2).max(100),
  narration: z.string().max(100).optional(),
  pin: z.string().length(4).regex(/^\d+$/),
});

export async function withdraw(req: Request, res: Response) {
  try {
    const { amountKobo, accountNumber, bankCode, accountName, narration } = WithdrawSchema.parse(req.body);
    const result = await svc.initiateWithdrawal({
      userId: req.userId,
      amountKobo,
      accountNumber,
      bankCode,
      accountName,
      narration,
    });
    return res.status(202).json({ success: true, data: result });
  } catch (err) { return handleError(res, err); }
}

// ─── Airtime purchase ─────────────────────────────────────────────────────────

const AirtimeSchema = z.object({
  phone: z.string().min(10).max(15),
  amountKobo: z.number().int().positive(),
  network: z.enum(['MTN', 'AIRTEL', 'GLO', 'ETISALAT']),
});

export async function buyAirtime(req: Request, res: Response) {
  try {
    const { phone, amountKobo, network } = AirtimeSchema.parse(req.body);
    const result = await svc.purchaseAirtime({ userId: req.userId, phone, amountKobo, network });
    return res.status(202).json({ success: true, data: result });
  } catch (err) { return handleError(res, err); }
}

// ─── Bill payment ─────────────────────────────────────────────────────────────

const BillSchema = z.object({
  billType: z.enum(['electricity', 'cable_tv', 'internet']),
  providerCode: z.string().min(2).max(20),
  meterOrSmartcard: z.string().min(5).max(20),
  amountKobo: z.number().int().positive(),
  customerName: z.string().max(100).optional(),
});

export async function payBill(req: Request, res: Response) {
  try {
    const { billType, providerCode, meterOrSmartcard, amountKobo, customerName } = BillSchema.parse(req.body);
    const result = await svc.payBill({
      userId: req.userId,
      billType,
      providerCode,
      meterOrSmartcard,
      amountKobo,
      customerName,
    });
    return res.status(202).json({ success: true, data: result });
  } catch (err) { return handleError(res, err); }
}
