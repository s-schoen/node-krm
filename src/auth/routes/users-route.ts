import type {
  CrudRouteOptions,
  RequestContext,
} from "../../core/plugins/generic-crud/types.js";
import { z } from "zod/v4";
import type { User } from "../types.js";
import { IDType, idSchemaForType } from "../../core/unique-id.js";

const userSchema = z.object({
  id: idSchemaForType(IDType.USER),
  username: z.string().regex(/^[a-z0-9.-]+$/),
  displayName: z.string().nonempty(),
});

const userCreateSchema = z.strictObject({
  username: userSchema.shape.username,
  displayName: userSchema.shape.displayName,
  password: z.string().nonempty(),
  groups: z.array(idSchemaForType(IDType.GROUP)),
});
const userFilterSchema = z.strictObject({});

type UserCreateBody = z.infer<typeof userCreateSchema>;
type UserBody = z.infer<typeof userSchema>;
type UserFilter = z.infer<typeof userFilterSchema>;

const handleCreate = async (
  ctx: RequestContext,
  validatedBody: UserCreateBody
): Promise<User> => {
  return await ctx.fastifyInstance.services.iam.createUser(
    {
      logger: ctx.logger,
      correlationId: ctx.requestId,
    },
    {
      username: validatedBody.username,
      displayName: validatedBody.displayName,
      groups: validatedBody.groups,
      password: validatedBody.password,
    }
  );
};

const handleList = async (ctx: RequestContext): Promise<User[]> => {
  return await ctx.fastifyInstance.services.iam.getUsers({
    logger: ctx.logger,
    correlationId: ctx.requestId,
  });
};

const handleGet = async (ctx: RequestContext, id: string): Promise<User> => {
  return await ctx.fastifyInstance.services.iam.getUserById(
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
  update: UserBody
): Promise<User> => {
  return await ctx.fastifyInstance.services.iam.updateUser(
    {
      logger: ctx.logger,
      correlationId: ctx.requestId,
    },
    id,
    {
      username: update.username,
      displayName: update.displayName,
    }
  );
};

const handleDelete = async (ctx: RequestContext, id: string): Promise<User> => {
  return await ctx.fastifyInstance.services.iam.deleteUser(
    {
      logger: ctx.logger,
      correlationId: ctx.requestId,
    },
    id
  );
};

export const UserCrudRoutes: CrudRouteOptions<
  User,
  UserCreateBody,
  UserBody,
  UserFilter
> = {
  uniqueIDSchema: idSchemaForType(IDType.USER),
  transformReply: (user) => {
    // do not return password hashes
    delete user.passwordHash;
    return user;
  },
  methods: {
    create: {
      bodySchema: userCreateSchema,
      create: handleCreate,
    },
    list: {
      filterSchema: userFilterSchema,
      list: handleList,
    },
    get: {
      get: handleGet,
    },
    put: {
      bodySchema: userSchema,
      put: handlePut,
    },
    delete: {
      delete: handleDelete,
    },
  },
};
