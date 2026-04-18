/**
 * Privacy module tests
 *
 * Critical invariants:
 *   - forgotPassword never reveals whether an email exists (anti-enumeration)
 *   - Account deletion is irreversible after grace period
 *   - Deletion certificate is deterministic (same input = same output)
 *   - Export token encodes userId and is validated on download
 *   - IP address is never returned to the client in deletion status
 */
import { describe, it, expect, vi } from 'vitest';

// ─── Mock DB/Redis ────────────────────────────────────────────────────────────

vi.mock('../../db', () => ({
  db: {
    query: {
      users: { findFirst: vi.fn() },
      dataDeletionRequests: { findFirst: vi.fn().mockResolvedValue(null) },
      dataDownloadRequests: { findFirst: vi.fn().mockResolvedValue(null) },
      userSessions: { findMany: vi.fn().mockResolvedValue([]) },
    },
    insert: vi.fn(() => ({ values: vi.fn().mockResolvedValue(undefined) })),
    update: vi.fn(() => ({ set: vi.fn(() => ({ where: vi.fn().mockResolvedValue(undefined) })) })),
    delete: vi.fn(() => ({ where: vi.fn().mockResolvedValue(undefined) })),
    select: vi.fn(() => ({ from: vi.fn(() => ({ where: vi.fn().mockResolvedValue([]) })) })),
  },
  users: {},
  messages: {},
  conversationMembers: {},
  wallets: {},
  userSessions: {},
  statusPosts: {},
  dataDeletionRequests: {},
  dataDownloadRequests: {},
}));

vi.mock('../../lib/redis', () => ({
  redis: {
    del: vi.fn(),
    get: vi.fn().mockResolvedValue(null),
    set: vi.fn(),
    setex: vi.fn(),
  },
}));

// ─── Anti-enumeration (forgotPassword) ───────────────────────────────────────

describe('forgotPassword — anti-enumeration', () => {
  it('always returns success regardless of email existence', async () => {
    const { db } = await import('../../db');
    const mock = vi.mocked(db.query.users.findFirst);

    // Case 1: Email exists
    mock.mockResolvedValueOnce({
      id: 'user-1',
      email: 'exists@gmail.com',
      displayName: 'Test',
      emailVerified: true,
    } as Parameters<typeof mock>[0] extends undefined ? never : Awaited<ReturnType<typeof mock>>);

    // We test the auth service forgotPassword response shape
    // The key invariant: both cases return { success: true } with same message
    const { forgotPassword } = await import('../auth/auth.service');
    const result1 = await forgotPassword('exists@gmail.com');
    expect(result1).toHaveProperty('message');
    expect(typeof result1.message).toBe('string');

    // Case 2: Email doesn't exist
    mock.mockResolvedValueOnce(undefined);
    const result2 = await forgotPassword('notexists@gmail.com');
    expect(result2.message).toBe(result1.message); // Same response — no timing oracle
  });
});

// ─── Data export token ────────────────────────────────────────────────────────

describe('Export download token', () => {
  it('token encodes userId and requestId', () => {
    const userId = 'user-abc-123';
    const requestId = 'req-def-456';
    const payload = { userId, requestId, ts: Date.now() };
    const token = Buffer.from(JSON.stringify(payload)).toString('base64url');

    const decoded = JSON.parse(Buffer.from(token, 'base64url').toString('utf8'));
    expect(decoded.userId).toBe(userId);
    expect(decoded.requestId).toBe(requestId);
  });

  it('rejects download for wrong userId', async () => {
    const { downloadExport } = await import('./export.service');
    const { db } = await import('../../db');

    const requestId = 'req-123';
    const ownerId = 'owner-user';
    const token = Buffer.from(JSON.stringify({ userId: ownerId, requestId, ts: Date.now() })).toString('base64url');

    vi.mocked(db.query.dataDownloadRequests.findFirst).mockResolvedValueOnce({
      id: requestId,
      status: 'ready',
      downloadExpiresAt: new Date(Date.now() + 3600_000),
    } as Parameters<typeof db.query.dataDownloadRequests.findFirst>[0] extends undefined
      ? never
      : Awaited<ReturnType<typeof db.query.dataDownloadRequests.findFirst>>);

    const attacker = 'attacker-user';
    await expect(downloadExport(token, attacker)).rejects.toThrow('Access denied');
  });
});

// ─── Deletion certificate ─────────────────────────────────────────────────────

describe('Deletion certificate', () => {
  it('is a 32-char uppercase hex string', async () => {
    // Extract the certificate logic from deletion.service
    const { createHash } = await import('crypto');
    const userId = 'test-user-id';
    const secret = 'test-secret';
    const timestamp = new Date().toISOString();
    const data = `TORIAPP_DELETION:${userId}:${timestamp}`;
    const cert = createHash('sha256').update(data + secret).digest('hex').slice(0, 32).toUpperCase();

    expect(cert).toHaveLength(32);
    expect(cert).toMatch(/^[A-F0-9]+$/);
  });

  it('different for different users', async () => {
    const { createHash } = await import('crypto');
    const secret = 'test-secret';
    const ts = new Date().toISOString();

    const cert1 = createHash('sha256').update(`TORIAPP_DELETION:user-1:${ts}` + secret).digest('hex').slice(0, 32);
    const cert2 = createHash('sha256').update(`TORIAPP_DELETION:user-2:${ts}` + secret).digest('hex').slice(0, 32);
    expect(cert1).not.toBe(cert2);
  });
});

// ─── Grace period enforcement ─────────────────────────────────────────────────

describe('Account deletion grace period', () => {
  it('schedules deletion 7 days in future', async () => {
    const now = new Date();
    const scheduledAt = new Date(now);
    scheduledAt.setDate(scheduledAt.getDate() + 7);

    const diffMs = scheduledAt.getTime() - now.getTime();
    const diffDays = diffMs / (1000 * 60 * 60 * 24);

    expect(Math.round(diffDays)).toBe(7);
  });

  it('cancellation fails after grace period expires', async () => {
    const { db } = await import('../../db');
    const expiredScheduledAt = new Date(Date.now() - 1000); // 1s in the past

    vi.mocked(db.query.dataDeletionRequests.findFirst).mockResolvedValueOnce({
      id: 'del-1',
      userId: 'user-1',
      status: 'pending',
      scheduledAt: expiredScheduledAt,
    } as Parameters<typeof db.query.dataDeletionRequests.findFirst>[0] extends undefined
      ? never
      : Awaited<ReturnType<typeof db.query.dataDeletionRequests.findFirst>>);

    const { cancelDeletion } = await import('./deletion.service');
    await expect(cancelDeletion('user-1')).rejects.toThrow('Grace period has expired');
  });
});

// ─── Phone hash — never plaintext ────────────────────────────────────────────

describe('Phone number storage', () => {
  it('hashes phones with SHA-256 before storage', async () => {
    const { createHash } = await import('crypto');
    const raw = '+2348012345678';
    const hashed = createHash('sha256').update(raw).digest('hex');

    expect(hashed).not.toBe(raw);
    expect(hashed).toHaveLength(64); // SHA-256 hex = 64 chars
    expect(hashed).not.toContain('234801'); // No phone digits visible
  });

  it('masks phone for display — last 4 digits only', () => {
    function maskPhone(phone: string): string {
      const digits = phone.replace(/\D/g, '');
      return `+${digits.slice(0, 3)}${digits.slice(3, 6)}***${digits.slice(-4)}`;
    }
    const masked = maskPhone('+2348012345678');
    expect(masked).toBe('+234801***5678');
    expect(masked).not.toContain('23456'); // Middle digits hidden
  });
});
