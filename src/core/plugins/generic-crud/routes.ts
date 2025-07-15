import { z } from "zod/v4";
import { toFastifySchema } from "../../schema.js";
import { StatusCodes } from "../../http-status-codes.js";
import { APIError } from "../../error.js";
import { type PaginationOptions, paginationQuerySchema } from "./types.js";
import type { CrudHandlerRegistrationOptions } from "./plugin.js";
import { annotateLoggerWithRequest } from "../../../observability/logging.js";
import type { Identifiable } from "../../types.js";

export const registerCreate = <
  TEntity extends Identifiable,
  TCreateBody extends object = Omit<TEntity, "id">,
  TFilter extends object = Partial<TEntity>,
  TPatchBody extends object = Partial<Omit<TEntity, "id">>,
>(
  options: CrudHandlerRegistrationOptions<
    TEntity,
    TCreateBody,
    TFilter,
    TPatchBody
  >
) => {
  options.fastify.post<{
    Body: TCreateBody;
  }>(
    options.path,
    {
      schema: {
        body: toFastifySchema(options.routeOptions.methods.create!.bodySchema),
      },
      preHandler: [
        options.fastify.checkAuth(
          options.routeOptions.auth?.create?.modules ||
            options.pluginOptions.defaultRouteAuthentication.create.modules
        ),
        options.fastify.rbac({
          verb:
            options.routeOptions.auth?.create?.verb ||
            options.pluginOptions.defaultRouteAuthentication.create.verb,
          object: `/data/${options.objectName}`,
        }),
      ],
    },
    async (request, reply) => {
      const ctx = {
        requestId: request.id,
        fastifyInstance: options.fastify,
        logger: options.logger,
      };

      // annotate logger
      annotateLoggerWithRequest(options.logger, request);

      try {
        // @ts-expect-error cannot be unknown based on schema definition
        const item = await createOptions.create(ctx, request.body);
        reply.sendObject(
          StatusCodes.CREATED,
          options.routeOptions.transformReply
            ? options.routeOptions.transformReply(item)
            : item
        );
      } catch (error) {
        if (error instanceof APIError) {
          reply.sendError(error.statusCode, error.message, [error]);
        }
        throw error;
      }
    }
  );
};

export const registerList = <
  TEntity extends Identifiable,
  TCreateBody extends object = Omit<TEntity, "id">,
  TFilter extends object = Partial<TEntity>,
  TPatchBody extends object = Partial<Omit<TEntity, "id">>,
>(
  options: CrudHandlerRegistrationOptions<
    TEntity,
    TCreateBody,
    TFilter,
    TPatchBody
  >
) => {
  const querySchema = z.strictObject({
    ...options.routeOptions.methods.list!.filterSchema.shape,
    ...paginationQuerySchema.shape,
  });

  options.fastify.get<{
    Querystring: z.infer<typeof querySchema>;
  }>(
    options.path,
    {
      schema: {
        // combine provided filter schema with query for pagination
        querystring: toFastifySchema(querySchema),
      },
      preHandler: [
        options.fastify.checkAuth(
          options.routeOptions.auth?.list?.modules ||
            options.pluginOptions.defaultRouteAuthentication.list.modules
        ),
        options.fastify.rbac({
          verb:
            options.routeOptions.auth?.list?.verb ||
            options.pluginOptions.defaultRouteAuthentication.list.verb,
          object: `/data/${options.objectName}`,
        }),
      ],
    },
    async (request, reply) => {
      const paginationOpt: PaginationOptions = {
        offset: 0,
        limit: 0,
      };

      // annotate logger
      annotateLoggerWithRequest(options.logger, request);

      // check if pagination is requested
      if ("limit" in request.query) {
        paginationOpt.offset = request.query.offset;
        paginationOpt.limit = request.query.limit;
      }

      // @ts-expect-error type information will be available at compile time
      const filter: z.Infer<TFilter> = request.query;

      // delete pagination specific query options
      delete filter.offset;
      delete filter.limit;

      const ctx = {
        requestId: request.id,
        fastifyInstance: options.fastify,
        logger: options.logger,
      };

      try {
        const items = await options.routeOptions.methods.list!.list(
          ctx,
          filter
        );

        reply.sendPaginatedArray(
          StatusCodes.OK,
          paginationOpt.offset || 0,
          items.length,
          items.map((i) =>
            options.routeOptions.transformReply
              ? options.routeOptions.transformReply(i)
              : (i as object)
          )
        );
      } catch (error) {
        if (error instanceof APIError) {
          reply.sendError(error.statusCode, error.message, [error]);
        }
        throw error;
      }
    }
  );
};

export const registerGet = <
  TEntity extends Identifiable,
  TCreateBody extends object = Omit<TEntity, "id">,
  TFilter extends object = Partial<TEntity>,
  TPatchBody extends object = Partial<Omit<TEntity, "id">>,
>(
  options: CrudHandlerRegistrationOptions<
    TEntity,
    TCreateBody,
    TFilter,
    TPatchBody
  >
) => {
  const idSchema = z.object({
    id: options.routeOptions.uniqueIDSchema,
  });

  options.fastify.get<{
    Params: z.infer<typeof idSchema>;
  }>(
    `${options.path}/:id`,
    {
      schema: {
        params: toFastifySchema(idSchema),
      },
      preHandler: [
        options.fastify.checkAuth(
          options.routeOptions.auth?.list?.modules ||
            options.pluginOptions.defaultRouteAuthentication.list.modules
        ),
      ],
    },
    async (request, reply) => {
      // check rbac here as we can only access the entity id at this point
      await request.server.checkAccess(request, {
        verb:
          options.routeOptions.auth?.list?.verb ||
          options.pluginOptions.defaultRouteAuthentication.list.verb,
        object: `/data/${options.objectName}/${request.params.id}`,
      });

      const ctx = {
        requestId: request.id,
        fastifyInstance: options.fastify,
        logger: options.logger,
      };

      // annotate logger
      annotateLoggerWithRequest(options.logger, request);

      try {
        const item = await options.routeOptions.methods.get!.get(
          ctx,
          request.params.id
        );

        reply.sendObject(
          StatusCodes.OK,
          options.routeOptions.transformReply
            ? options.routeOptions.transformReply(item)
            : (item as object)
        );
      } catch (error) {
        if (error instanceof APIError) {
          reply.sendError(error.statusCode, error.message, [error]);
        }
        throw error;
      }
    }
  );
};

export const registerPatch = <
  TEntity extends Identifiable,
  TCreateBody extends object = Omit<TEntity, "id">,
  TFilter extends object = Partial<TEntity>,
  TPatchBody extends object = Partial<Omit<TEntity, "id">>,
>(
  options: CrudHandlerRegistrationOptions<
    TEntity,
    TCreateBody,
    TFilter,
    TPatchBody
  >
) => {
  const idSchema = z.object({
    id: options.routeOptions.uniqueIDSchema,
  });

  options.fastify.patch<{
    Params: z.infer<typeof idSchema>;
    Body: z.Infer<TPatchBody>;
  }>(
    `${options.path}/:id`,
    {
      schema: {
        params: toFastifySchema(idSchema),
        body: toFastifySchema(options.routeOptions.methods.patch!.bodySchema),
      },
      preHandler: [
        options.fastify.checkAuth(
          options.routeOptions.auth?.update?.modules ||
            options.pluginOptions.defaultRouteAuthentication.update.modules
        ),
      ],
    },
    async (request, reply) => {
      // check rbac here as we can only access the entity id at this point
      await request.server.checkAccess(request, {
        verb:
          options.routeOptions.auth?.update?.verb ||
          options.pluginOptions.defaultRouteAuthentication.update.verb,
        object: `/data/${options.objectName}/${request.params.id}`,
      });

      const ctx = {
        requestId: request.id,
        fastifyInstance: options.fastify,
        logger: options.logger,
      };

      // annotate logger
      annotateLoggerWithRequest(options.logger, request);

      try {
        const item = await options.routeOptions.methods.patch!.patch(
          ctx,
          request.params.id,
          // @ts-expect-error cannot be unknown based on schema definition
          request.body
        );

        reply.sendObject(
          StatusCodes.OK,
          options.routeOptions.transformReply
            ? options.routeOptions.transformReply(item)
            : (item as object)
        );
      } catch (error) {
        if (error instanceof APIError) {
          reply.sendError(error.statusCode, error.message, [error]);
        }
        throw error;
      }
    }
  );
};

export const registerPut = <
  TEntity extends Identifiable,
  TCreateBody extends object = Omit<TEntity, "id">,
  TFilter extends object = Partial<TEntity>,
  TPatchBody extends object = Partial<Omit<TEntity, "id">>,
>(
  options: CrudHandlerRegistrationOptions<
    TEntity,
    TCreateBody,
    TFilter,
    TPatchBody
  >
) => {
  const idSchema = z.object({
    id: options.routeOptions.uniqueIDSchema,
  });

  options.fastify.put<{
    Params: z.infer<typeof idSchema>;
    Body: TEntity;
  }>(
    `${options.path}/:id`,
    {
      schema: {
        params: toFastifySchema(idSchema),
        body: toFastifySchema(options.routeOptions.methods.put!.bodySchema),
      },
      preHandler: [
        options.fastify.checkAuth(
          options.routeOptions.auth?.update?.modules ||
            options.pluginOptions.defaultRouteAuthentication.update.modules
        ),
      ],
    },
    async (request, reply) => {
      // check rbac here as we can only access the entity id at this point
      await request.server.checkAccess(request, {
        verb:
          options.routeOptions.auth?.update?.verb ||
          options.pluginOptions.defaultRouteAuthentication.update.verb,
        object: `/data/${options.objectName}/${request.params.id}`,
      });

      const ctx = {
        requestId: request.id,
        fastifyInstance: options.fastify,
        logger: options.logger,
      };

      // annotate logger
      annotateLoggerWithRequest(options.logger, request);

      try {
        const item = await options.routeOptions.methods.put!.put(
          ctx,
          request.params.id,
          // @ts-expect-error cannot be unknown based on schema definition
          request.body
        );

        // item does exist
        reply.sendObject(
          StatusCodes.OK,
          options.routeOptions.transformReply
            ? options.routeOptions.transformReply(item)
            : (item as object)
        );
      } catch (error) {
        if (error instanceof APIError) {
          reply.sendError(error.statusCode, error.message, [error]);
        }
        throw error;
      }
    }
  );
};

export const registerDelete = <
  TEntity extends Identifiable,
  TCreateBody extends object = Omit<TEntity, "id">,
  TFilter extends object = Partial<TEntity>,
  TPatchBody extends object = Partial<Omit<TEntity, "id">>,
>(
  options: CrudHandlerRegistrationOptions<
    TEntity,
    TCreateBody,
    TFilter,
    TPatchBody
  >
) => {
  const idSchema = z.object({
    id: options.routeOptions.uniqueIDSchema,
  });

  options.fastify.delete<{
    Params: z.infer<typeof idSchema>;
  }>(
    `${options.path}/:id`,
    {
      schema: {
        params: toFastifySchema(idSchema),
      },
      preHandler: [
        options.fastify.checkAuth(
          options.routeOptions.auth?.delete?.modules ||
            options.pluginOptions.defaultRouteAuthentication.delete.modules
        ),
      ],
    },
    async (request, reply) => {
      // check rbac here as we can only access the entity id at this point
      await request.server.checkAccess(request, {
        verb:
          options.routeOptions.auth?.delete?.verb ||
          options.pluginOptions.defaultRouteAuthentication.delete.verb,
        object: `/data/${options.objectName}/${request.params.id}`,
      });

      const ctx = {
        requestId: request.id,
        fastifyInstance: options.fastify,
        logger: options.logger,
      };

      // annotate logger
      annotateLoggerWithRequest(options.logger, request);

      try {
        const item = await options.routeOptions.methods.delete!.delete(
          ctx,
          request.params.id
        );

        reply.sendObject(
          StatusCodes.OK,
          options.routeOptions.transformReply
            ? options.routeOptions.transformReply(item)
            : (item as object)
        );
      } catch (error) {
        if (error instanceof APIError) {
          reply.sendError(error.statusCode, error.message, [error]);
        }
        throw error;
      }
    }
  );
};
