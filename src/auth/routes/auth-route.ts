import { StatusCodes } from "../../core/http-status-codes.js";
import { z } from "zod/v4";
import { createLogger } from "../../observability/logging.js";
import type { FastifyInstance } from "fastify";
import { AuthStrategy } from "../auth.js";
import { toFastifySchema } from "../../core/schema.js";

// session auth
declare module "@fastify/secure-session" {
  interface SessionData {
    userID: string;
  }
}

const logger = createLogger("routes/auth");

/***** Schemas *****/
const bodySchema = z.object({
  username: z.string(),
  password: z.string(),
});

export default async function routes(server: FastifyInstance) {
  server.post<{ Body: z.infer<typeof bodySchema> }>(
    "/auth",
    {
      schema: { body: toFastifySchema(bodySchema) },
    },
    async (request, reply) => {
      const user = await request.server.services.iam.validateUserCredentials(
        {
          logger: logger,
          correlationId: request.id,
        },
        request.body.username,
        request.body.password
      );

      // set session cookie
      request.session.set("userID", user.id);

      reply.sendObject(StatusCodes.OK, user);
    }
  );

  // invalidate user session and tokens
  server.delete(
    "/auth",
    { preHandler: server.checkAuth([AuthStrategy.SESSION]) },
    async (request, reply) => {
      const userId = request.session.get("userID")!;
      request.session.regenerate();

      logger.info(`invalidated session for user ${userId}`);

      reply.sendObject(StatusCodes.OK, {});
    }
  );
}
