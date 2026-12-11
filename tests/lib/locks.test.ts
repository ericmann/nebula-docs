import { describe, expect, it } from "vitest";
import { config } from "../../sp/lib/config";
import { lockState, mayAcquire } from "../../sp/lib/locks";

const ttl = config.lock.ttlMs;
const lockAt = 1_700_000_000;
const lockAtMs = lockAt * 1000;
const me = 7;
const other = 9;

describe("locks", () => {
  it("no holder is free", () => {
    expect(lockState(lockAtMs, null, lockAt, me, ttl)).toBe("free");
    expect(lockState(lockAtMs + ttl * 3, null, lockAt, me, ttl)).toBe("free");
  });
  it("my own live lock is mine", () => {
    expect(lockState(lockAtMs, me, lockAt, me, ttl)).toBe("mine");
    expect(lockState(lockAtMs + ttl - 1, me, lockAt, me, ttl)).toBe("mine");
  });
  it("another person's live lock is held", () => {
    expect(lockState(lockAtMs, other, lockAt, me, ttl)).toBe("held");
    expect(lockState(lockAtMs + ttl - 1, other, lockAt, me, ttl)).toBe("held");
  });
  it("a lock at the ttl is expired", () => {
    expect(lockState(lockAtMs + ttl, other, lockAt, me, ttl)).toBe("expired");
    expect(lockState(lockAtMs + ttl, me, lockAt, me, ttl)).toBe("expired");
    expect(lockState(lockAtMs + ttl + 1, other, lockAt, me, ttl)).toBe("expired");
  });
  it("held may be acquired only with canBreak", () => {
    expect(mayAcquire("held", false)).toBe(false);
    expect(mayAcquire("held", true)).toBe(true);
    expect(mayAcquire("free", false)).toBe(true);
    expect(mayAcquire("mine", false)).toBe(true);
    expect(mayAcquire("expired", false)).toBe(true);
  });
});
