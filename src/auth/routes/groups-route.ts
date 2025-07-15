import type {
  CrudRouteOptions,
  RequestContext,
} from "../../core/plugins/generic-crud/types.js";
import { z } from "zod/v4";
import type { Group } from "../types.js";
import { IDType, idSchemaForType } from "../../core/unique-id.js";

const groupSchema = z.object({
  id: idSchemaForType(IDType.GROUP),
  name: z.string().regex(/^[a-z0-9-]+$/),
  roles: idSchemaForType(IDType.ROLE).array(),
});

const groupCreateSchema = groupSchema.pick({
  name: true,
  roles: true,
});
const groupFilterSchema = z.strictObject({});

type GroupCreateBody = z.infer<typeof groupCreateSchema>;
type GroupBody = z.infer<typeof groupSchema>;
type GroupFilter = z.infer<typeof groupFilterSchema>;

const handleCreate = async (
  ctx: RequestContext,
  validatedBody: GroupCreateBody
): Promise<Group> => {
  return await ctx.fastifyInstance.services.iam.createGroup(
    {
      logger: ctx.logger,
      correlationId: ctx.requestId,
    },
    {
      name: validatedBody.name,
      roles: validatedBody.roles,
    }
  );
};

const handleList = async (ctx: RequestContext): Promise<Group[]> => {
  return await ctx.fastifyInstance.services.iam.getGroups({
    logger: ctx.logger,
    correlationId: ctx.requestId,
  });
};

const handleGet = async (ctx: RequestContext, id: string): Promise<Group> => {
  return await ctx.fastifyInstance.services.iam.getGroupById(
    {
      logger: ctx.logger,
      correlationId: ctx.requestId,
    },
    id
  );
};

const handlePut = async (
  ctx: RequestContext,
  id: string,
  update: Group
): Promise<Group> => {
  return await ctx.fastifyInstance.services.iam.updateGroup(
    {
      logger: ctx.logger,
      correlationId: ctx.requestId,
    },
    id,
    {
      name: update.name,
      roles: update.roles,
    }
  );
};

const handleDelete = async (
  ctx: RequestContext,
  id: string
): Promise<Group> => {
  return await ctx.fastifyInstance.services.iam.deleteGroup(
    {
      logger: ctx.logger,
      correlationId: ctx.requestId,
    },
    id
  );
};

export const GroupCrudRoutes: CrudRouteOptions<
  Group,
  GroupCreateBody,
  GroupBody,
  GroupFilter
> = {
  uniqueIDSchema: idSchemaForType(IDType.GROUP),
  methods: {
    create: {
      bodySchema: groupCreateSchema,
      create: handleCreate,
    },
    list: {
      filterSchema: groupFilterSchema,
      list: handleList,
    },
    get: {
      get: handleGet,
    },
    put: {
      bodySchema: groupSchema,
      put: handlePut,
    },
    delete: {
      delete: handleDelete,
    },
  },
};
