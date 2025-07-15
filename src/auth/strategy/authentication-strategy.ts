import type { FastifyRequest } from "fastify";
import type { User } from "../types.js";
import type { RequestContext } from "../../core/plugins/generic-crud/types.js";

export interface Strategy {
  checkAuth(ctx: RequestContext, req: FastifyRequest): Promise<User | null>;
}
