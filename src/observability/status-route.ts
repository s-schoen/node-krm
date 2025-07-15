import { StatusCodes } from "../core/http-status-codes.js";
import type { FastifyInstance } from "fastify";
import { METADATA_APP_VERSION } from "../metadata.js";
import { DEFAULT_AUTH_STRATEGIES } from "../auth/auth.js";
import { PermissionAction } from "../auth/types.js";

export default async function routes(server: FastifyInstance) {
  // disable access logging for health check
  server.get("/health", { logLevel: "silent" }, async (request, reply) => {
    reply.sendObject(StatusCodes.OK, {});
  });

  server.get(
    "/status",
    {
      preHandler: [
        server.checkAuth(DEFAULT_AUTH_STRATEGIES),
        server.rbac({
          verb: PermissionAction.READ,
          object: "/system/status",
        }),
      ],
    },
    async (request, reply) => {
      reply.sendObject(StatusCodes.OK, { version: METADATA_APP_VERSION });
    }
  );
}
