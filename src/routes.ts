import type { FastifyInstance, FastifyReply } from "fastify";
import type { ResourceService } from "./service/resource-service.js";
import { StatusCodes } from "./core/http-status-codes.js";
import { kubernetesFormat } from "./model/resource.js";
import { NotFoundError } from "./repository/errors.js";

export function setupAPIRoutes(
  fastify: FastifyInstance,
  resourceService: ResourceService
) {
  // list all available apis
  fastify.get("/api", async (request, reply) => {
    const types = await resourceService.getResourceTypes();
    reply.sendArray(StatusCodes.OK, types);
  });

  // list resources
  fastify.get(
    "/api/:component/:version/:kind/:namespace",
    async (request, reply) => {
      const { component, version, kind, namespace } = request.params as {
        component: string;
        version: string;
        kind: string;
        namespace: string;
      };

      if (
        !(await checkExists(
          resourceService,
          reply,
          component,
          version,
          kind,
          namespace
        ))
      )
        return;

      const resources = await resourceService.listResources(
        {
          component,
          version,
          kind,
        },
        namespace
      );

      reply.sendArray(StatusCodes.OK, resources);
    }
  );

  fastify.get(
    "/api/:component/:version/:kind/:namespace/:name",
    async (request, reply) => {
      const { component, version, kind, namespace, name } = request.params as {
        component: string;
        version: string;
        kind: string;
        namespace: string;
        name: string;
      };

      if (
        !(await checkExists(
          resourceService,
          reply,
          component,
          version,
          kind,
          namespace
        ))
      )
        return;

      try {
        const resource = await resourceService.getResource(
          {
            component,
            version,
            kind,
          },
          namespace,
          name
        );

        reply.sendObject(StatusCodes.OK, kubernetesFormat(resource));
      } catch (error) {
        if (error instanceof NotFoundError) {
          reply.sendError(StatusCodes.NOT_FOUND, error.message, error);
        }
      }
    }
  );

  fastify.put(
    "/api/:component/:version/:kind/:namespace/:name",
    async (request, reply) => {
      const { component, version, kind, namespace, name } = request.params as {
        component: string;
        version: string;
        kind: string;
        namespace: string;
        name: string;
      };

      if (
        !(await checkExists(
          resourceService,
          reply,
          component,
          version,
          kind,
          namespace
        ))
      )
        return;

      const created = await resourceService.createOrUpdateResource({
        type: {
          component,
          version,
          kind,
        },
        namespace,
        name,
        spec: request.body as object,
      });

      reply.sendObject(StatusCodes.CREATED, kubernetesFormat(created));
    }
  );

  fastify.delete(
    "/api/:component/:version/:kind/:namespace/:name",
    async (request, reply) => {
      const { component, version, kind, namespace, name } = request.params as {
        component: string;
        version: string;
        kind: string;
        namespace: string;
        name: string;
      };

      if (
        !(await checkExists(
          resourceService,
          reply,
          component,
          version,
          kind,
          namespace
        ))
      )
        return;

      try {
        await resourceService.deleteResource(
          {
            component,
            version,
            kind,
          },
          namespace,
          name
        );

        reply.sendObject(StatusCodes.OK, {});
      } catch (error) {
        if (error instanceof NotFoundError) {
          reply.sendError(StatusCodes.NOT_FOUND, error.message, error);
        }
      }
    }
  );
}

async function checkExists(
  resourceService: ResourceService,
  reply: FastifyReply,
  component: string,
  version: string,
  kind: string,
  namespace: string
): Promise<boolean> {
  if (!(await resourceService.namespaceExists(namespace))) {
    reply.sendError(
      StatusCodes.NOT_FOUND,
      `namespace ${namespace} not found`,
      null
    );
    return false;
  }
  if (
    !(await resourceService.resourceTypeExists({
      component,
      version,
      kind,
    }))
  ) {
    reply.sendError(
      StatusCodes.NOT_FOUND,
      `unknown resource type ${component}/${version}/${kind}`,
      null
    );
    return false;
  }

  return true;
}
