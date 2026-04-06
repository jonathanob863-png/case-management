/**
 * rawTransaction.test.ts — Unit tests for the rawTransaction helper
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock mysql2/promise
const mockExecute = vi.fn();
const mockBeginTransaction = vi.fn();
const mockCommit = vi.fn();
const mockRollback = vi.fn();
const mockRelease = vi.fn();
const mockPing = vi.fn();

const mockConnection = {
  execute: mockExecute,
  beginTransaction: mockBeginTransaction,
  commit: mockCommit,
  rollback: mockRollback,
  release: mockRelease,
  ping: mockPing,
};

const mockPool = {
  getConnection: vi.fn().mockResolvedValue(mockConnection),
  query: vi.fn(),
  execute: vi.fn(),
  end: vi.fn(),
};

vi.mock("mysql2/promise", () => ({
  default: {
    createPool: vi.fn(() => mockPool),
  },
}));

// Must import AFTER mocking
const { rawTransaction } = await import("./rawDb");

describe("rawTransaction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPing.mockResolvedValue(undefined);
  });

  it("should commit on success and release connection", async () => {
    mockExecute.mockResolvedValue([{ insertId: 42 }]);

    const result = await rawTransaction(async (conn) => {
      await conn.execute("INSERT INTO test VALUES (?)", [1]);
      return 42;
    });

    expect(result).toBe(42);
    expect(mockBeginTransaction).toHaveBeenCalledOnce();
    expect(mockCommit).toHaveBeenCalledOnce();
    expect(mockRollback).not.toHaveBeenCalled();
    // release called at least once (also by pool health check)
    expect(mockRelease).toHaveBeenCalled();
  });

  it("should rollback on error and release connection", async () => {
    mockExecute.mockRejectedValueOnce(new Error("Duplicate entry"));

    await expect(
      rawTransaction(async (conn) => {
        await conn.execute("INSERT INTO test VALUES (?)", [1]);
      })
    ).rejects.toThrow("Duplicate entry");

    expect(mockBeginTransaction).toHaveBeenCalledOnce();
    expect(mockRollback).toHaveBeenCalledOnce();
    expect(mockCommit).not.toHaveBeenCalled();
    expect(mockRelease).toHaveBeenCalled();
  });

  it("should always release connection even if rollback fails", async () => {
    mockExecute.mockRejectedValueOnce(new Error("Fail"));
    mockRollback.mockRejectedValueOnce(new Error("Rollback failed"));

    await expect(
      rawTransaction(async (conn) => {
        await conn.execute("INSERT INTO test VALUES (?)", [1]);
      })
    ).rejects.toThrow("Rollback failed");

    expect(mockRelease).toHaveBeenCalled();
  });

  it("should support multiple sequential operations in one transaction", async () => {
    mockExecute.mockResolvedValue([{}]);

    await rawTransaction(async (conn) => {
      await conn.execute("INSERT INTO a VALUES (?)", [1]);
      await conn.execute("INSERT INTO b VALUES (?)", [2]);
      await conn.execute("DELETE FROM c WHERE id = ?", [3]);
    });

    expect(mockExecute).toHaveBeenCalledTimes(3);
    expect(mockBeginTransaction).toHaveBeenCalledOnce();
    expect(mockCommit).toHaveBeenCalledOnce();
  });
});
