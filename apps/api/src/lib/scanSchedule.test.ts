import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startScanWorker } from "./scanSchedule";

describe("scan worker lifecycle", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it.each([undefined, "false", "1"])("stays idle without explicit opt-in (%s)", async (value) => {
    vi.stubEnv("SCAN_WORKER_ENABLED", value);
    let attempts = 0;
    const stop = startScanWorker(async () => { attempts++; return true; }, () => {});
    await vi.advanceTimersByTimeAsync(60_000);
    stop();
    expect(attempts).toBe(0);
  });

  it("waits for an active job, delays retries on error, and stops polling on close", async () => {
    vi.stubEnv("SCAN_WORKER_ENABLED", "true");
    let attempts = 0;
    let failures = 0;
    let finish!: (worked: boolean) => void;
    const pending = new Promise<boolean>((resolve) => { finish = resolve; });
    const stop = startScanWorker(async () => {
      attempts++;
      if (attempts === 1) return pending;
      if (attempts === 2) throw new Error("database unavailable");
      return false;
    }, () => { failures++; });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(attempts).toBe(1);
    finish(true);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(failures).toBe(1);
    await vi.advanceTimersByTimeAsync(29_999);
    expect(attempts).toBe(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(attempts).toBe(3);
    stop();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(attempts).toBe(3);
  });
});
