import { z } from "zod/v4";
import type { FastifyInstance } from "fastify";
import type { Logger } from "pino";
import type { Identifiable } from "../../types.js";
import type { PermissionAction } from "../../../auth/types.js";

/**
 * Schema used to validate pagination query params
 */
export const paginationQuerySchema = z.strictObject({
  offset: z.number().int().min(0).optional(),
  limit: z.number().int().min(1).optional(),
});
export type PaginationOptions = z.infer<typeof paginationQuerySchema>;

export interface RequestContext {
  requestId: string;
  fastifyInstance: FastifyInstance;
  logger: Logger;
}

export interface CrudCreate<
  TResponse extends Identifiable,
  TBodySchema extends object = Omit<TResponse, "id">,
> {
  bodySchema: z.ZodObject;
  create: (
    ctx: RequestContext,
    validatedBody: TBodySchema
  ) => Promise<TResponse>;
}

export interface CrudDelete<TResponse extends Identifiable> {
  delete: (ctx: RequestContext, id: string) => Promise<TResponse>;
}

export interface CrudPut<TResponse extends Identifiable> {
  bodySchema: z.ZodObject;
  put: (
    ctx: RequestContext,
    id: string,
    validatedBody: TResponse
  ) => Promise<TResponse>;
}

export interface CrudPatch<
  TResponse extends Identifiable,
  TBodySchema extends object = Partial<Omit<TResponse, "id">>,
> {
  bodySchema: z.ZodObject;
  patch: (
    ctx: RequestContext,
    id: string,
    validatedBody: TBodySchema
  ) => Promise<TResponse>;
}

export interface CrudGetOne<TResponse extends Identifiable> {
  get: (ctx: RequestContext, id: string) => Promise<TResponse>;
}

export interface CrudGetMany<
  TResponse extends Identifiable,
  TFilter extends object = Partial<TResponse>,
> {
  filterSchema: z.ZodObject;
  list: (ctx: RequestContext, filter: TFilter) => Promise<TResponse[]>;
}

export interface RouteAuthentication {
  create: {
    verb: PermissionAction;
    modules: string[];
  };
  list: {
    verb: PermissionAction;
    modules: string[];
  };
  update: {
    verb: PermissionAction;
    modules: string[];
  };
  delete: {
    verb: PermissionAction;
    modules: string[];
  };
}

export interface CrudRouteOptions<
  TEntity extends Identifiable,
  TCreateBody extends object = Omit<TEntity, "id">,
  TFilter extends object = Partial<TEntity>,
  TPatchBody extends object = Partial<Omit<TEntity, "id">>,
> {
  uniqueIDSchema: z.ZodSchema<string>;
  basePath?: string;
  auth?: Partial<RouteAuthentication>;
  transformReply?: (item: TEntity) => object;
  methods: {
    create?: CrudCreate<TEntity, TCreateBody>;
    delete?: CrudDelete<TEntity>;
    put?: CrudPut<TEntity>;
    patch?: CrudPatch<TEntity, TPatchBody>;
    get?: CrudGetOne<TEntity>;
    list?: CrudGetMany<TEntity, TFilter>;
  };
}
