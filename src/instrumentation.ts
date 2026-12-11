export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startLocalScheduler } = await import("./lib/scheduler");
    startLocalScheduler();
  }
}
