import { StatusCodes } from "../core/http-status-codes.js";
import type { FastifyInstance } from "fastify";
import { z } from "zod/v4";
import { CustomMetricName } from "../observability/metrics.js";
import { DEFAULT_AUTH_STRATEGIES } from "../auth/auth.js";

import { toFastifySchema } from "../core/schema.js";

/***** Schemas *****/
const echoBodySchema = z.strictObject({
  msg: z.string(),
});

export default async function routes(server: FastifyInstance) {
  server.get(
    "/hello-world",
    {
      preHandler: server.checkAuth(DEFAULT_AUTH_STRATEGIES),
    },
    async (request, reply) => {
      server.getCustomCounterMetric(CustomMetricName.HELLO_WORLDS).inc();
      reply.sendObject(StatusCodes.OK, { msg: "Hello World!" });
    }
  );

  server.get(
    "/hello-world/error",
    { preHandler: server.checkAuth(DEFAULT_AUTH_STRATEGIES) },
    async (request, reply) => {
      reply.sendError(StatusCodes.BAD_REQUEST, "Test Error", [
        new Error("Something went wrong"),
      ]);
    }
  );

  server.get(
    "/hello-world/array",
    { preHandler: server.checkAuth(DEFAULT_AUTH_STRATEGIES) },
    async (request, reply) => {
      reply.sendArray(StatusCodes.OK, [{ msg: "Item1" }, { msg: "Item2" }]);
    }
  );

  server.post<{ Body: z.infer<typeof echoBodySchema> }>(
    "/hello-world/echo",
    {
      schema: { body: toFastifySchema(echoBodySchema) },
      preHandler: server.checkAuth(DEFAULT_AUTH_STRATEGIES),
    },
    async (request, reply) => {
      reply.sendObject(StatusCodes.OK, request.body);
    }
  );
}
