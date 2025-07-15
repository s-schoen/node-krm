import { StatusCodes } from "../core/http-status-codes.js";
import type { FastifyInstance } from "fastify";

export default async function routes(server: FastifyInstance) {
  // disable access logging for health check
  server.get("/health", { logLevel: "silent" }, async (request, reply) => {
    reply.status(StatusCodes.OK).send({});
  });
}
