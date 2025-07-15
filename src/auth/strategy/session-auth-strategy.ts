import type { FastifyRequest } from "fastify";
import type { RequestContext } from "../../core/plugins/generic-crud/types.js";
import type { User } from "../types.js";
import type { Strategy } from "./authentication-strategy.js";
import type { IAMService } from "../service/iam-service.js";
import { StatusCodes } from "../../core/http-status-codes.js";
import { APIError, NotFoundError } from "../../core/error.js";

export class SessionAuthStrategy implements Strategy {
  private readonly iamService: IAMService;

  constructor(iamService: IAMService) {
    this.iamService = iamService;
  }

  async checkAuth(
    ctx: RequestContext,
    req: FastifyRequest
  ): Promise<User | null> {
    if (!req.session) {
      ctx.logger.debug("session not found");
      return null;
    }

    const data = req.session.get("userID");
    if (!data) {
      ctx.logger.debug("session data not found");
      return null;
    }

    try {
      return await this.iamService.getUserById(
        {
          correlationId: ctx.requestId,
          logger: ctx.logger,
        },
        data
      );
    } catch (error) {
      if (error instanceof NotFoundError) {
        ctx.logger.info(`unknown user id in session: ${data}`);
        throw new APIError(StatusCodes.UNAUTHORIZED, "session data not found");
      }

      return null;
    }
  }
}
