// Disabled by default, including on upgrades with pre-existing monitoring settings.
export function startScanWorker(runOnce: () => Promise<boolean>, reportFailure: () => void) {
  if (process.env.SCAN_WORKER_ENABLED !== "true") return () => {};

  let stopped = false;
  let timer: NodeJS.Timeout | undefined;
  async function poll() {
    let worked = false;
    try {
      worked = await runOnce();
    } catch {
      reportFailure();
    }
    // No overlapping jobs in this process. Drain a backlog faster than we poll when idle.
    if (!stopped) timer = setTimeout(poll, worked ? 1_000 : 30_000).unref();
  }
  void poll();
  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}
