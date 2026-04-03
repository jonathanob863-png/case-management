/**
 * sopExpiryDigest.test.ts
 *
 * Tests for the weekly SOP expiry digest scheduler function.
 * Mocks rawQuery, notifyOwner, and sendEmailNotification to avoid real DB/SMTP calls.
 *
 * NOTE: sendSopExpiryDigest makes TWO rawQuery calls:
 *   1. SOPs expiring within 30 days
 *   2. User email lookup for owner names (only when SOPs exist and have owners)
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// ── Mocks ──────────────────────────────────────────────────────────────────────
vi.mock('./rawDb.js', () => ({
  rawQuery: vi.fn(),
}));

vi.mock('./_core/notification.js', () => ({
  notifyOwner: vi.fn(),
}));

vi.mock('./emailNotifications.js', () => ({
  sendEmailNotification: vi.fn(),
}));

import { rawQuery } from './rawDb.js';
import { notifyOwner } from './_core/notification.js';
import { sendEmailNotification } from './emailNotifications.js';
import { sendSopExpiryDigest } from './sopExpiryDigest.js';

const mockRawQuery = rawQuery as unknown as ReturnType<typeof vi.fn>;
const mockNotifyOwner = notifyOwner as unknown as ReturnType<typeof vi.fn>;
const mockSendEmail = sendEmailNotification as unknown as ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.clearAllMocks();
});

describe('sendSopExpiryDigest', () => {
  it('returns count=0, sent=false, ownerEmailsSent=0 when no SOPs are expiring', async () => {
    // Only one rawQuery call when no SOPs (skips user lookup)
    mockRawQuery.mockResolvedValueOnce([]);

    const result = await sendSopExpiryDigest();

    expect(result.count).toBe(0);
    expect(result.sent).toBe(false);
    expect(result.ownerEmailsSent).toBe(0);
    expect(result.sops).toHaveLength(0);
    expect(mockNotifyOwner).not.toHaveBeenCalled();
    expect(mockSendEmail).not.toHaveBeenCalled();
  });

  it('calls notifyOwner with correct title when SOPs are expiring', async () => {
    const now = Date.now();
    const in5Days = now + 5 * 86400000;
    const in20Days = now + 20 * 86400000;

    const fakeSops = [
      { id: 1, title: 'Incident Response SOP', owner: 'Alice', expires_at: in5Days },
      { id: 2, title: 'GDPR Data Handling WI', owner: 'Bob', expires_at: in20Days },
    ];
    // Call 1: SOPs; Call 2: user email lookup (no matches)
    mockRawQuery.mockResolvedValueOnce(fakeSops).mockResolvedValueOnce([]);
    mockNotifyOwner.mockResolvedValueOnce(true);

    const result = await sendSopExpiryDigest();

    expect(result.count).toBe(2);
    expect(result.sops).toHaveLength(2);
    expect(mockNotifyOwner).toHaveBeenCalledOnce();

    const [payload] = mockNotifyOwner.mock.calls[0];
    expect(payload.title).toContain('2 SOPs expiring within 30 days');
    // 5-day SOP should be marked red (🔴)
    expect(payload.content).toContain('🔴');
    expect(payload.content).toContain('Incident Response SOP');
    // 20-day SOP should be amber (🟡)
    expect(payload.content).toContain('🟡');
    expect(payload.content).toContain('GDPR Data Handling WI');
  });

  it('marks sent=true when notifyOwner succeeds', async () => {
    const fakeSop = [{ id: 3, title: 'Test SOP', owner: null, expires_at: Date.now() + 10 * 86400000 }];
    // owner is null → no user lookup query (byOwner map will be empty)
    mockRawQuery.mockResolvedValueOnce(fakeSop);
    mockNotifyOwner.mockResolvedValueOnce(true);

    const result = await sendSopExpiryDigest();
    expect(result.sent).toBe(true);
  });

  it('marks sent=false when notifyOwner returns false (SMTP not configured)', async () => {
    const fakeSop = [{ id: 4, title: 'Another SOP', owner: 'Carol', expires_at: Date.now() + 15 * 86400000 }];
    // Call 1: SOPs; Call 2: user lookup (no matches)
    mockRawQuery.mockResolvedValueOnce(fakeSop).mockResolvedValueOnce([]);
    mockNotifyOwner.mockResolvedValueOnce(false);

    const result = await sendSopExpiryDigest();
    expect(result.sent).toBe(false);
    expect(result.count).toBe(1);
  });

  it('queries the correct date range (now to now+30 days)', async () => {
    // No SOPs → only one rawQuery call
    mockRawQuery.mockResolvedValueOnce([]);

    const before = Date.now();
    await sendSopExpiryDigest();
    const after = Date.now();

    // First call is the SOPs query
    const [sql, params] = mockRawQuery.mock.calls[0];
    expect(sql).toContain('expires_at');
    expect(params).toHaveLength(2);
    // params[0] = now (lower bound), params[1] = now+30d (upper bound)
    expect(params[0]).toBeGreaterThanOrEqual(before);
    expect(params[0]).toBeLessThanOrEqual(after);
    expect(params[1]).toBeGreaterThanOrEqual(before + 30 * 86400000 - 100);
    expect(params[1]).toBeLessThanOrEqual(after + 30 * 86400000 + 100);
  });

  it('uses 🟠 emoji for SOPs expiring in 8-14 days', async () => {
    const in10Days = Date.now() + 10 * 86400000;
    // owner is null → no user lookup
    mockRawQuery.mockResolvedValueOnce([
      { id: 5, title: 'Orange SOP', owner: null, expires_at: in10Days },
    ]);
    mockNotifyOwner.mockResolvedValueOnce(true);

    await sendSopExpiryDigest();

    const [payload] = mockNotifyOwner.mock.calls[0];
    expect(payload.content).toContain('🟠');
    expect(payload.content).toContain('Orange SOP');
  });

  it('sends individual owner emails when user emails are found in the DB', async () => {
    const now = Date.now();
    const in5Days = now + 5 * 86400000;
    const in15Days = now + 15 * 86400000;

    const fakeSops = [
      { id: 10, title: 'Alice SOP 1', owner: 'Alice Smith', expires_at: in5Days },
      { id: 11, title: 'Alice SOP 2', owner: 'Alice Smith', expires_at: in15Days },
      { id: 12, title: 'No Owner SOP', owner: null, expires_at: in5Days },
    ];
    const fakeUsers = [{ name: 'Alice Smith', email: 'alice@example.com' }];

    // Call 1: SOPs query; Call 2: user email lookup
    mockRawQuery
      .mockResolvedValueOnce(fakeSops)
      .mockResolvedValueOnce(fakeUsers);
    mockNotifyOwner.mockResolvedValueOnce(true);
    mockSendEmail.mockResolvedValueOnce(true);

    const result = await sendSopExpiryDigest();

    expect(result.ownerEmailsSent).toBe(1);
    expect(mockSendEmail).toHaveBeenCalledOnce();

    const emailPayload = mockSendEmail.mock.calls[0][0];
    expect(emailPayload.to).toBe('alice@example.com');
    expect(emailPayload.subject).toContain('SOP Expiry Reminder');
    expect(emailPayload.bodyText).toContain('Alice SOP 1');
    expect(emailPayload.bodyText).toContain('Alice SOP 2');
    // 5-day SOP should be red, 15-day should be orange
    expect(emailPayload.bodyText).toContain('🔴');
    expect(emailPayload.bodyText).toContain('🟠');
  });

  it('does not send owner emails when no user emails match', async () => {
    const fakeSop = [{ id: 20, title: 'Unmatched SOP', owner: 'Unknown Person', expires_at: Date.now() + 10 * 86400000 }];
    // Call 1: SOPs; Call 2: user lookup (no match)
    mockRawQuery
      .mockResolvedValueOnce(fakeSop)
      .mockResolvedValueOnce([]);
    mockNotifyOwner.mockResolvedValueOnce(true);

    const result = await sendSopExpiryDigest();

    expect(result.ownerEmailsSent).toBe(0);
    expect(mockSendEmail).not.toHaveBeenCalled();
  });
});
