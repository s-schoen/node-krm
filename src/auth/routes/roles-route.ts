import type {
  CrudRouteOptions,
  RequestContext,
} from "../../core/plugins/generic-crud/types.js";
import { z } from "zod/v4";
import { PermissionAction, type Role } from "../types.js";
import { IDType, idSchemaForType } from "../../core/unique-id.js";
import { permissionSubjectSchema } from "../rbac.js";

const roleSchema = z.object({
  id: idSchemaForType(IDType.ROLE),
  name: z.string().regex(/^[a-z0-9-]+$/),
  permissions: z
    .strictObject({
      action: z.enum(PermissionAction),
      subject: permissionSubjectSchema,
      fields: z.string().array().optional(),
    })
    .array(),
});

const roleCreateSchema = roleSchema.pick({
  name: true,
  permissions: true,
});
const roleFilterSchema = z.strictObject({});

type RoleCreateBody = z.infer<typeof roleCreateSchema>;
type RoleBody = z.infer<typeof roleSchema>;
type RoleFilter = z.infer<typeof roleFilterSchema>;

const handleCreate = async (
  ctx: RequestContext,
  validatedBody: RoleCreateBody
): Promise<Role> => {
  return await ctx.fastifyInstance.services.iam.createRole(
    {
      logger: ctx.logger,
      correlationId: ctx.requestId,
    },
    {
      name: validatedBody.name,
      permissions: validatedBody.permissions,
    }
  );
};

const handleList = async (ctx: RequestContext): Promise<Role[]> => {
  return await ctx.fastifyInstance.services.iam.getRoles({
    logger: ctx.logger,
    correlationId: ctx.requestId,
  });
};

const handleGet = async (ctx: RequestContext, id: string): Promise<Role> => {
  return await ctx.fastifyInstance.services.iam.getRoleById(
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
  update: Role
): Promise<Role> => {
  return await ctx.fastifyInstance.services.iam.updateRole(
    {
      logger: ctx.logger,
      correlationId: ctx.requestId,
    },
    id,
    {
      name: update.name,
      permissions: update.permissions,
    }
  );
};

const handleDelete = async (ctx: RequestContext, id: string): Promise<Role> => {
  return await ctx.fastifyInstance.services.iam.deleteRole(
    {
      logger: ctx.logger,
      correlationId: ctx.requestId,
    },
    id
  );
};

export const RoleCrudRoutes: CrudRouteOptions<
  Role,
  RoleCreateBody,
  RoleBody,
  RoleFilter
> = {
  uniqueIDSchema: idSchemaForType(IDType.GROUP),
  methods: {
    create: {
      bodySchema: roleCreateSchema,
      create: handleCreate,
    },
    list: {
      filterSchema: roleFilterSchema,
      list: handleList,
    },
    get: {
      get: handleGet,
    },
    put: {
      bodySchema: roleSchema,
      put: handlePut,
    },
    delete: {
      delete: handleDelete,
    },
  },
};
