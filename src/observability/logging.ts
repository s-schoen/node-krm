import type { Logger } from "pino";
import * as Pino from "pino";
import { env } from "../env.js";
import type { FastifyRequest } from "fastify";

/**
 * Create a sublogger with the given label
 * @param moduleName sublogger label
 * @return {Pino.Logger} sublogger object
 */
function createLogger(moduleName: string): Pino.Logger {
  return Pino.pino({
    level: env.APP_LOG_LEVEL,
  }).child({ name: moduleName });
}

function annotateLoggerWithRequest(logger: Logger, req: FastifyRequest) {
  const data: { reqId: string; user?: object } = {
    reqId: req.id,
  };

  if (Object.prototype.hasOwnProperty.call(req, "user")) {
    data.user = {
      id: req.user.id,
      username: req.user.username,
    };
  }

  logger.setBindings(data);
}

export { createLogger, annotateLoggerWithRequest };
