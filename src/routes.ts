import type { FastifyInstance, FastifyReply } from "fastify";
import type { ResourceService } from "./service/resource-service.js";
import { StatusCodes } from "./core/http-status-codes.js";
import {
  kubernetesFormat,
  kubernetesResourceSchema,
} from "./model/resource.js";
import { NotFoundError } from "./repository/errors.js";
import z, { ZodError } from "zod/v4";
import { nameSchema } from "./model/schema.js";
import { toFastifySchema } from "./core/schema.js";

const typeParamsSchema = z.strictObject({
  component: z.string().regex(/^[a-z0-9-.]+$/),
  version: z.string().regex(/^v[0-9]+$/),
  kind: nameSchema,
  namespace: nameSchema,
});

const resourcePathSchema = z.strictObject({
  component: z.string().regex(/^[a-z0-9-.]+$/),
  version: z.string().regex(/^v[0-9]+$/),
  kind: nameSchema,
  namespace: nameSchema,
  name: nameSchema,
});

export function setupAPIRoutes(
  fastify: FastifyInstance,
  resourceService: ResourceService
) {
  // list all available apis
  fastify.get("/api", async (_request, reply) => {
    const types = await resourceService.getResourceTypes();
    reply.sendArray(StatusCodes.OK, types);
  });

  // list resources
  fastify.get<{ Params: z.infer<typeof typeParamsSchema> }>(
    "/api/:component/:version/:kind/:namespace",
    {
      schema: {
        params: toFastifySchema(typeParamsSchema),
      },
    },
    async (request, reply) => {
      if (
        !(await checkExists(
          resourceService,
          reply,
          request.params.component,
          request.params.version,
          request.params.kind,
          request.params.namespace
        ))
      )
        return;

      const resources = await resourceService.listResources(
        {
          component: request.params.component,
          version: request.params.version,
          kind: request.params.kind,
        },
        request.params.namespace
      );

      reply.sendArray(StatusCodes.OK, resources.map(kubernetesFormat));
    }
  );

  fastify.get<{
    Params: z.infer<typeof resourcePathSchema>;
  }>(
    "/api/:component/:version/:kind/:namespace/:name",
    {
      schema: {
        params: toFastifySchema(resourcePathSchema),
      },
    },
    async (request, reply) => {
      if (
        !(await checkExists(
          resourceService,
          reply,
          request.params.component,
          request.params.version,
          request.params.kind,
          request.params.namespace
        ))
      )
        return;

      try {
        const resource = await resourceService.getResource(
          {
            component: request.params.component,
            version: request.params.version,
            kind: request.params.kind,
          },
          request.params.namespace,
          request.params.name
        );

        reply.sendObject(StatusCodes.OK, kubernetesFormat(resource));
      } catch (error) {
        if (error instanceof NotFoundError) {
          reply.sendError(StatusCodes.NOT_FOUND, error.message, error);
        }
      }
    }
  );

  fastify.put<{
    Params: z.infer<typeof resourcePathSchema>;
    Body: z.infer<typeof kubernetesResourceSchema>;
  }>(
    "/api/:component/:version/:kind/:namespace/:name",
    {
      schema: {
        params: toFastifySchema(resourcePathSchema),
        body: toFastifySchema(kubernetesResourceSchema),
      },
    },
    async (request, reply) => {
      if (
        !(await checkExists(
          resourceService,
          reply,
          request.params.component,
          request.params.version,
          request.params.kind,
          request.params.namespace
        ))
      )
        return;

      const resDef = await resourceService.getResourceDefinition({
        component: request.params.component,
        version: request.params.version,
        kind: request.params.kind,
      });

      // validate spec
      try {
        resDef.specSchema.parse(request.body.spec);
      } catch (error) {
        if (error instanceof ZodError) {
          reply.sendError(StatusCodes.BAD_REQUEST, error.message, error);
          return;
        }
      }

      const created = await resourceService.createOrUpdateResource({
        type: {
          component: request.params.component,
          version: request.params.version,
          kind: request.params.kind,
        },
        namespace: request.params.namespace,
        name: request.params.name,
        spec: request.body.spec,
      });

      reply.sendObject(StatusCodes.CREATED, kubernetesFormat(created));
    }
  );

  fastify.delete<{
    Params: z.infer<typeof resourcePathSchema>;
  }>(
    "/api/:component/:version/:kind/:namespace/:name",
    {
      schema: {
        params: toFastifySchema(resourcePathSchema),
      },
    },
    async (request, reply) => {
      if (
        !(await checkExists(
          resourceService,
          reply,
          request.params.component,
          request.params.version,
          request.params.kind,
          request.params.namespace
        ))
      )
        return;

      try {
        await resourceService.deleteResource(
          {
            component: request.params.component,
            version: request.params.version,
            kind: request.params.kind,
          },
          request.params.namespace,
          request.params.name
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
