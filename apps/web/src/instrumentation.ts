export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { loadSharedEnvironment } = await import("./server/load-shared-environment");
    loadSharedEnvironment();
  }
}
