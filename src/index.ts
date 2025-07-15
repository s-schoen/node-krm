import { parseEnv } from "./env.js";

async function main() {
  parseEnv();

  // start server
  const startServer = await import("./server.js");
  await startServer.default();
}

(async () => await main())();
