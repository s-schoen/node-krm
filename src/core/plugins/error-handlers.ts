import type {
  FastifyError,
  FastifyPluginCallback,
  FastifyReply,
  FastifyRequest,
} from "fastify";
import fp from "fastify-plugin";
import { StatusCodes } from "../http-status-codes.js";
import { createLogger } from "../../observability/logging.js";

const callback: FastifyPluginCallback<Record<never, never>> = (
  fastify,
  options,
  done
) => {
  const logger = createLogger("api");

  // set handler for 404 replies
  fastify.setNotFoundHandler((request: FastifyRequest, reply: FastifyReply) => {
    reply.sendError(
      StatusCodes.NOT_FOUND,
      `Route ${request.method}:${request.url} not found`,
      null
    );
  });

  // set handler for error replies
  fastify.setErrorHandler(
    (error: FastifyError, request: FastifyRequest, reply: FastifyReply) => {
      if (error.statusCode === StatusCodes.BAD_REQUEST) {
        // schema validation error
        reply.sendError(StatusCodes.BAD_REQUEST, error.message, null);
      } else if (error.statusCode === StatusCodes.UNAUTHORIZED) {
        reply.sendError(StatusCodes.UNAUTHORIZED, "unauthorized", error);
      } else if (error.statusCode === StatusCodes.FORBIDDEN) {
        reply.sendError(StatusCodes.FORBIDDEN, "permission denied", error);
      } else {
        // unknown error
        logger.error(
          { reqId: reply.request.id, error: error },
          "error while processing request"
        );

        reply.sendError(
          StatusCodes.INTERNAL_SERVER_ERROR,
          error.message,
          error
        );
      }
    }
  );

  done();
};

export default fp(callback);
