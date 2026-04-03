/**
 * sopExpiryDigest.test.ts
 *
 * Tests for the weekly SOP expiry digest scheduler function.
 * Mocks rawQuery and notifyOwner to avoid real DB/SMTP calls.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// ── Mocks ──────────────────────────────────────────────────────────────────────
vi.mock('./rawDb.js', () => ({
  rawQuery: vi.fn(),
}));

vi.mock('./_core/notification.js', () => ({
  notifyOwner: vi.fn(),
}));

import { rawQuery } from './rawDb.js';
import { notifyOwner } from './_core/notification.js';
import { sendSopExpiryDigest } from './sopExpiryDigest.js';

const mockRawQuery = rawQuery as unknown as ReturnType<typeof vi.fn>;
const mockNotifyOwner = notifyOwner as unknown as ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.clearAllMocks();
});

describe('sendSopExpiryDigest', () => {
  it('returns count=0 and sent=false when no SOPs are expiring', async () => {
    mockRawQuery.mockResolvedValueOnce([]);

    const result = await sendSopExpiryDigest();

    expect(result.count).toBe(0);
    expect(result.sent).toBe(false);
    expect(result.sops).toHaveLength(0);
    expect(mockNotifyOwner).not.toHaveBeenCalled();
  });

  it('calls notifyOwner with correct title when SOPs are expiring', async () => {
    const now = Date.now();
    const in5Days = now + 5 * 86400000;
    const in20Days = now + 20 * 86400000;

    const fakeSops = [
      { id: 1, title: 'Incident Response SOP', owner: 'Alice', expires_at: in5Days },
      { id: 2, title: 'GDPR Data Handling WI', owner: 'Bob', expires_at: in20Days },
    ];
    mockRawQuery.mockResolvedValueOnce(fakeSops);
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
    mockRawQuery.mockResolvedValueOnce(fakeSop);
    mockNotifyOwner.mockResolvedValueOnce(true);

    const result = await sendSopExpiryDigest();
    expect(result.sent).toBe(true);
  });

  it('marks sent=false when notifyOwner returns false (SMTP not configured)', async () => {
    const fakeSop = [{ id: 4, title: 'Another SOP', owner: 'Carol', expires_at: Date.now() + 15 * 86400000 }];
    mockRawQuery.mockResolvedValueOnce(fakeSop);
    mockNotifyOwner.mockResolvedValueOnce(false);

    const result = await sendSopExpiryDigest();
    expect(result.sent).toBe(false);
    expect(result.count).toBe(1);
  });

  it('queries the correct date range (now to now+30 days)', async () => {
    mockRawQuery.mockResolvedValueOnce([]);

    const before = Date.now();
    await sendSopExpiryDigest();
    const after = Date.now();

    expect(mockRawQuery).toHaveBeenCalledOnce();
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
    mockRawQuery.mockResolvedValueOnce([
      { id: 5, title: 'Orange SOP', owner: null, expires_at: in10Days },
    ]);
    mockNotifyOwner.mockResolvedValueOnce(true);

    await sendSopExpiryDigest();

    const [payload] = mockNotifyOwner.mock.calls[0];
    expect(payload.content).toContain('🟠');
    expect(payload.content).toContain('Orange SOP');
  });
});
