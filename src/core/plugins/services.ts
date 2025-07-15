import type { FastifyPluginCallback } from "fastify";
import fp from "fastify-plugin";
import type { IAMService } from "../../auth/service/iam-service.js";

declare module "fastify" {
  interface FastifyInstance {
    services: {
      iam: IAMService;
    };
  }
}

export interface ServiceOptions {
  iamService: IAMService;
}

const callback: FastifyPluginCallback<ServiceOptions> = async (
  fastify,
  pluginOptions
) => {
  fastify.decorate("services", {
    iam: pluginOptions.iamService,
  });
};

export default fp(callback);
