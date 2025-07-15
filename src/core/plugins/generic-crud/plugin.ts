import type { FastifyInstance, FastifyPluginCallback } from "fastify";
import { createLogger } from "../../../observability/logging.js";
import fp from "fastify-plugin";
import type { CrudRouteOptions, RouteAuthentication } from "./types.js";
import {
  registerCreate,
  registerDelete,
  registerGet,
  registerList,
  registerPatch,
  registerPut,
} from "./routes.js";
import type { Identifiable } from "../../types.js";
import type { Logger } from "pino";

declare module "fastify" {
  interface FastifyInstance {
    registerCRUD: <
      TEntity extends Identifiable,
      TCreateBody extends object = Omit<TEntity, "id">,
      TFilter extends object = Partial<TEntity>,
      TPatchBody extends object = Partial<Omit<TEntity, "id">>,
    >(
      objectName: string,
      options: CrudRouteOptions<TEntity, TCreateBody, TPatchBody, TFilter>
    ) => void;
  }
}

export interface CrudHandlerRegistrationOptions<
  TEntity extends Identifiable,
  TCreateBody extends object = Omit<TEntity, "id">,
  TFilter extends object = Partial<TEntity>,
  TPatchBody extends object = Partial<Omit<TEntity, "id">>,
> {
  fastify: FastifyInstance;
  path: string;
  objectName: string;
  routeOptions: CrudRouteOptions<TEntity, TCreateBody, TPatchBody, TFilter>;
  pluginOptions: GenericCrudOptions;
  logger: Logger;
}

export interface GenericCrudOptions {
  defaultRouteAuthentication: RouteAuthentication;
}

const callback: FastifyPluginCallback<GenericCrudOptions> = async (
  fastify,
  pluginOptions
) => {
  fastify.decorate("registerCRUD", function <
    TEntity extends Identifiable,
    TCreateBody extends object = Omit<TEntity, "id">,
    TFilter extends object = Partial<TEntity>,
    TPatchBody extends object = Partial<Omit<TEntity, "id">>,
  >(objectName: string, options: CrudRouteOptions<TEntity, TCreateBody, TPatchBody, TFilter>) {
    const logger = createLogger(`api/${objectName}`);

    let basePath = "";
    if (options.basePath) {
      basePath = options.basePath;
    }
    basePath += `/${objectName}`;

    const opt: CrudHandlerRegistrationOptions<
      TEntity,
      TCreateBody,
      TFilter,
      TPatchBody
    > = {
      routeOptions: options,
      pluginOptions: pluginOptions,
      objectName: objectName,
      path: basePath,
      fastify: fastify,
      logger: logger,
    };

    const methods = [];
    if (options.methods.create) {
      registerCreate(opt);
      methods.push("create");
    }
    if (options.methods.list) {
      registerList(opt);
      methods.push("list");
    }
    if (options.methods.get) {
      registerGet(opt);
      methods.push("get");
    }
    if (options.methods.patch) {
      registerPatch(opt);
      methods.push("patch");
    }
    if (options.methods.put) {
      registerPut(opt);
      methods.push("put");
    }
    if (options.methods.delete) {
      registerDelete(opt);
      methods.push("delete");
    }

    logger.debug(
      `registered route for ${objectName} at ${basePath} (${methods.join(",")})`
    );
  });
};

export default fp(callback);
