import { type Group, type Role, type User, UserType } from "../types.js";
import type {
  Identifiable,
  Repository,
  ServiceContext,
} from "../../core/types.js";
import { APIError, NotFoundError } from "../../core/error.js";
import { asyncWithTimeout, TimeoutError } from "../../core/utils/promise.js";
import { StatusCodes } from "../../core/http-status-codes.js";
import { generateID, IDType } from "../../core/unique-id.js";
import type { UserRepository } from "../repository/user.js";
import * as argon2 from "argon2";
import { argon2id } from "argon2";

export interface UserCreateOptions {
  username: string;
  displayName: string;
  password: string;
  groups: string[];
}
export type UserPatchOptions = Partial<UserCreateOptions>;

export type GroupCreateOptions = Omit<Group, keyof Identifiable>;
export type GroupPatchOptions = Partial<Omit<Group, keyof Identifiable>>;

export type RoleCreateOptions = Omit<Role, keyof Identifiable>;
export type RolePatchOptions = Partial<Omit<Role, keyof Identifiable>>;

export interface IAMServiceOptions {
  userRepository: UserRepository;
  groupRepository: Repository<Group>;
  roleRepository: Repository<Role>;
  timeoutMs?: number;
}

export class IAMService {
  private readonly timoutMs;
  private readonly userRepository: UserRepository;
  private readonly groupRepository: Repository<Group>;
  private readonly roleRepository: Repository<Role>;

  constructor(options: IAMServiceOptions) {
    this.userRepository = options.userRepository;
    this.groupRepository = options.groupRepository;
    this.roleRepository = options.roleRepository;
    this.timoutMs = options.timeoutMs || 5000;
  }

  private async validateGroupIDs(
    ctx: ServiceContext,
    groupIDs: string[]
  ): Promise<boolean> {
    for (const groupID of groupIDs) {
      try {
        await asyncWithTimeout(
          this.groupRepository.get(ctx, groupID),
          this.timoutMs
        );
      } catch (error) {
        if (!(error instanceof NotFoundError)) {
          ctx.logger.error(error, `failed to validate group ${groupID}`);
        }

        return false;
      }
    }

    return true;
  }

  async getUsers(ctx: ServiceContext): Promise<User[]> {
    ctx.actionTimeout = this.timoutMs;
    try {
      return asyncWithTimeout(this.userRepository.list(ctx), this.timoutMs);
    } catch (error) {
      if (error instanceof TimeoutError) {
        const message = `failed to get users: timeout exceeded after ${this.timoutMs}ms`;
        ctx.logger.error(message);
        throw new APIError(StatusCodes.INTERNAL_SERVER_ERROR, message);
      }
      throw error;
    }
  }

  async getUserById(ctx: ServiceContext, id: string): Promise<User> {
    ctx.actionTimeout = this.timoutMs;
    try {
      return asyncWithTimeout(this.userRepository.get(ctx, id), this.timoutMs);
    } catch (error) {
      if (!(error instanceof NotFoundError)) {
        ctx.logger.error(error, `failed to get user with id ${id}`);
      }
      if (error instanceof TimeoutError) {
        const message = `failed to get user ${id}: timeout exceeded after ${this.timoutMs}ms`;
        ctx.logger.error(message);
        throw new APIError(StatusCodes.INTERNAL_SERVER_ERROR, message);
      }
      throw error;
    }
  }

  async createUser(
    ctx: ServiceContext,
    user: UserCreateOptions
  ): Promise<User> {
    ctx.actionTimeout = this.timoutMs;
    const userObj = {
      id: generateID(IDType.USER),
      type: UserType.LOCAL,
      ...user,
    };

    //  validate groups
    const validGroups = await this.validateGroupIDs(ctx, userObj.groups);

    if (!validGroups) {
      const message = `invalid groups`;
      ctx.logger.error(message);
      throw new APIError(StatusCodes.BAD_REQUEST, message);
    }

    try {
      // hash password
      const passwordHash = await argon2.hash(userObj.password, {
        type: argon2id,
      });

      const userToCreate: User = {
        ...userObj,
        passwordHash: passwordHash,
      };

      await asyncWithTimeout(
        (async () => {
          this.userRepository.create(ctx, userToCreate);
          return; // explicitly return to create a Promise<void>
        })(),
        this.timoutMs
      );

      ctx.logger.info(`created user ${userObj.username} (${userObj.id})`);
      return userToCreate;
    } catch (error) {
      if (error instanceof TimeoutError) {
        const message = `failed to create user: timeout exceeded after ${this.timoutMs}ms`;
        ctx.logger.error(message);
        throw new APIError(StatusCodes.INTERNAL_SERVER_ERROR, message);
      }
      ctx.logger.error(error, `failed to create user`);
      throw error;
    }
  }

  async deleteUser(ctx: ServiceContext, id: string): Promise<User> {
    ctx.actionTimeout = this.timoutMs;
    try {
      const user = await this.getUserById(ctx, id);

      await asyncWithTimeout(
        (async () => {
          this.userRepository.delete(ctx, id);
          return; // explicitly return to create a Promise<void>
        })(),
        this.timoutMs
      );

      ctx.logger.info(`deleted user ${id}`);
      return user;
    } catch (error) {
      if (!(error instanceof NotFoundError)) {
        ctx.logger.error(error, `failed to delete user with id ${id}`);
      }
      if (error instanceof TimeoutError) {
        const message = `failed to delete user ${id}: timeout exceeded after ${this.timoutMs}ms`;
        ctx.logger.error(message);
        throw new APIError(StatusCodes.INTERNAL_SERVER_ERROR, message);
      }
      throw error;
    }
  }

  async updateUser(
    ctx: ServiceContext,
    id: string,
    update: UserPatchOptions
  ): Promise<User> {
    ctx.actionTimeout = this.timoutMs;

    //  validate groups
    if (update.groups) {
      const validGroups = await this.validateGroupIDs(ctx, update.groups);

      if (!validGroups) {
        const message = `invalid groups`;
        ctx.logger.error(message);
        throw new APIError(StatusCodes.BAD_REQUEST, message);
      }
    }

    // get existing user and replace change properties
    try {
      const user = await asyncWithTimeout(
        this.getUserById(ctx, id),
        this.timoutMs
      );

      const userToUpdate: User = {
        ...user,
        ...update,
      };
      // update password hash if changed
      if (update.password) {
        userToUpdate.passwordHash = await argon2.hash(update.password, {
          type: argon2id,
        });
      }

      await asyncWithTimeout(
        (async () => {
          this.userRepository.update(ctx, id, userToUpdate);
          return; // explicitly return to create a Promise<void>
        })(),
        this.timoutMs
      );

      ctx.logger.info(`updated user ${id}`);
      return userToUpdate;
    } catch (error) {
      if (!(error instanceof NotFoundError)) {
        ctx.logger.error(error, `failed to update user with id ${id}`);
      }
      if (error instanceof TimeoutError) {
        const message = `failed to update user ${id}: timeout exceeded after ${this.timoutMs}ms`;
        ctx.logger.error(message);
        throw new APIError(StatusCodes.INTERNAL_SERVER_ERROR, message);
      }
      throw error;
    }
  }

  public async validateUserCredentials(
    ctx: ServiceContext,
    username: string,
    password: string
  ): Promise<User> {
    ctx.actionTimeout = this.timoutMs;

    try {
      const user = await this.userRepository.getByUsername(ctx, username);

      if (user.type === UserType.LOCAL) {
        if (user.passwordHash) {
          const valid = await argon2.verify(user.passwordHash, password);

          if (valid) {
            return user;
          }
        } else {
          ctx.logger.info(`user ${username} does not have a password`);
        }
      } else {
        ctx.logger.info(`user ${username} is not a local user`);
      }
    } catch (error) {
      if (!(error instanceof NotFoundError)) {
        ctx.logger.info(error, `failed to validate unknown user ${username}`);
      }
      throw new APIError(StatusCodes.UNAUTHORIZED, `invalid credentials`);
    }

    throw new APIError(StatusCodes.UNAUTHORIZED, `invalid credentials`);
  }

  private async validateRoleIDs(
    ctx: ServiceContext,
    roleIDs: string[]
  ): Promise<boolean> {
    for (const roleID of roleIDs) {
      try {
        await asyncWithTimeout(
          this.roleRepository.get(ctx, roleID),
          this.timoutMs
        );
      } catch (error) {
        if (!(error instanceof NotFoundError)) {
          ctx.logger.error(error, `failed to validate role ${roleID}`);
        }

        return false;
      }
    }

    return true;
  }

  async getGroups(ctx: ServiceContext): Promise<Group[]> {
    ctx.actionTimeout = this.timoutMs;
    try {
      return asyncWithTimeout(this.groupRepository.list(ctx), this.timoutMs);
    } catch (error) {
      if (error instanceof TimeoutError) {
        const message = `failed to get groups: timeout exceeded after ${this.timoutMs}ms`;
        ctx.logger.error(message);
        throw new APIError(StatusCodes.INTERNAL_SERVER_ERROR, message);
      }
      throw error;
    }
  }

  async getGroupById(ctx: ServiceContext, id: string): Promise<Group> {
    ctx.actionTimeout = this.timoutMs;
    try {
      return asyncWithTimeout(this.groupRepository.get(ctx, id), this.timoutMs);
    } catch (error) {
      if (!(error instanceof NotFoundError)) {
        ctx.logger.error(error, `failed to get group with id ${id}`);
      }
      if (error instanceof TimeoutError) {
        const message = `failed to get group ${id}: timeout exceeded after ${this.timoutMs}ms`;
        ctx.logger.error(message);
        throw new APIError(StatusCodes.INTERNAL_SERVER_ERROR, message);
      }
      throw error;
    }
  }

  async createGroup(
    ctx: ServiceContext,
    group: GroupCreateOptions
  ): Promise<Group> {
    ctx.actionTimeout = this.timoutMs;
    //  validate groups roles
    const validRoles = await this.validateRoleIDs(ctx, group.roles);

    if (!validRoles) {
      const message = `invalid roles`;
      ctx.logger.error(message);
      throw new APIError(StatusCodes.BAD_REQUEST, message);
    }

    const groupObj = {
      id: generateID(IDType.GROUP),
      name: group.name,
      roles: group.roles,
    };

    try {
      await asyncWithTimeout(
        (async () => {
          this.groupRepository.create(ctx, groupObj);
          return;
        })(),
        this.timoutMs
      );

      ctx.logger.info(`created group ${groupObj.name} (${groupObj.id})`);
      return groupObj;
    } catch (error) {
      if (error instanceof TimeoutError) {
        const message = `failed to create group: timeout exceeded after ${this.timoutMs}ms`;
        ctx.logger.error(message);
        throw new APIError(StatusCodes.INTERNAL_SERVER_ERROR, message);
      }
      ctx.logger.error(error, `failed to create group`);
      throw error;
    }
  }

  async deleteGroup(ctx: ServiceContext, id: string): Promise<Group> {
    ctx.actionTimeout = this.timoutMs;
    try {
      const group = await this.getGroupById(ctx, id);

      await asyncWithTimeout(
        (async () => {
          this.groupRepository.delete(ctx, id);
          return;
        })(),
        this.timoutMs
      );

      ctx.logger.info(`deleted group ${id}`);
      return group;
    } catch (error) {
      if (!(error instanceof NotFoundError)) {
        ctx.logger.error(error, `failed to delete group with id ${id}`);
      }
      if (error instanceof TimeoutError) {
        const message = `failed to delete group ${id}: timeout exceeded after ${this.timoutMs}ms`;
        ctx.logger.error(message);
        throw new APIError(StatusCodes.INTERNAL_SERVER_ERROR, message);
      }
      throw error;
    }
  }

  async updateGroup(
    ctx: ServiceContext,
    id: string,
    update: GroupPatchOptions
  ): Promise<Group> {
    ctx.actionTimeout = this.timoutMs;

    // validate role update if present
    if (update.roles) {
      const validRoles = await this.validateRoleIDs(ctx, update.roles);
      if (!validRoles) {
        const message = `invalid roles`;
        ctx.logger.debug(message);
        throw new APIError(StatusCodes.BAD_REQUEST, message);
      }
    }

    try {
      const group = await asyncWithTimeout(
        this.getGroupById(ctx, id),
        this.timoutMs
      );

      const groupObj: Group = {
        id: group.id,
        name: update.name || group.name,
        roles: update.roles || group.roles,
      };

      await asyncWithTimeout(
        (async () => {
          this.groupRepository.update(ctx, id, groupObj);
          return;
        })(),
        this.timoutMs
      );

      ctx.logger.info(`updated group ${id}`);
      return groupObj;
    } catch (error) {
      if (!(error instanceof NotFoundError)) {
        ctx.logger.error(error, `failed to update group with id ${id}`);
      }
      if (error instanceof TimeoutError) {
        const message = `failed to update group ${id}: timeout exceeded after ${this.timoutMs}ms`;
        ctx.logger.error(message);
        throw new APIError(StatusCodes.INTERNAL_SERVER_ERROR, message);
      }
      throw error;
    }
  }

  async getGroupRoles(ctx: ServiceContext, groupID: string): Promise<Role[]> {
    ctx.actionTimeout = this.timoutMs;

    const group = await this.getGroupById(ctx, groupID);

    const roles: Role[] = [];
    for (const roleID of group.roles) {
      const role = await this.getRoleById(ctx, roleID);
      roles.push(role);
    }

    return roles;
  }

  async getRoles(ctx: ServiceContext): Promise<Role[]> {
    ctx.actionTimeout = this.timoutMs;
    try {
      return asyncWithTimeout(this.roleRepository.list(ctx), this.timoutMs);
    } catch (error) {
      if (error instanceof TimeoutError) {
        const message = `failed to get roles: timeout exceeded after ${this.timoutMs}ms`;
        ctx.logger.error(message);
        throw new APIError(StatusCodes.INTERNAL_SERVER_ERROR, message);
      }
      throw error;
    }
  }

  async getRoleById(ctx: ServiceContext, id: string): Promise<Role> {
    ctx.actionTimeout = this.timoutMs;
    try {
      return asyncWithTimeout(this.roleRepository.get(ctx, id), this.timoutMs);
    } catch (error) {
      if (!(error instanceof NotFoundError)) {
        ctx.logger.error(error, `failed to get role with id ${id}`);
      }
      if (error instanceof TimeoutError) {
        const message = `failed to get role ${id}: timeout exceeded after ${this.timoutMs}ms`;
        ctx.logger.error(message);
        throw new APIError(StatusCodes.INTERNAL_SERVER_ERROR, message);
      }
      throw error;
    }
  }

  async createRole(
    ctx: ServiceContext,
    role: RoleCreateOptions
  ): Promise<Role> {
    ctx.actionTimeout = this.timoutMs;
    const roleObj = {
      id: generateID(IDType.ROLE),
      ...role,
    };

    try {
      await asyncWithTimeout(
        (async () => {
          this.roleRepository.create(ctx, roleObj);
          return;
        })(),
        this.timoutMs
      );

      ctx.logger.info(`created role ${roleObj.name} (${roleObj.id})`);
      return roleObj;
    } catch (error) {
      if (error instanceof TimeoutError) {
        const message = `failed to create role: timeout exceeded after ${this.timoutMs}ms`;
        ctx.logger.error(message);
        throw new APIError(StatusCodes.INTERNAL_SERVER_ERROR, message);
      }
      ctx.logger.error(error, `failed to create role`);
      throw error;
    }
  }

  async deleteRole(ctx: ServiceContext, id: string): Promise<Role> {
    ctx.actionTimeout = this.timoutMs;
    try {
      const role = await this.getRoleById(ctx, id);

      await asyncWithTimeout(
        (async () => {
          this.roleRepository.delete(ctx, id);
          return;
        })(),
        this.timoutMs
      );

      ctx.logger.info(`deleted role ${id}`);
      return role;
    } catch (error) {
      if (!(error instanceof NotFoundError)) {
        ctx.logger.error(error, `failed to delete role with id ${id}`);
      }
      if (error instanceof TimeoutError) {
        const message = `failed to delete role ${id}: timeout exceeded after ${this.timoutMs}ms`;
        ctx.logger.error(message);
        throw new APIError(StatusCodes.INTERNAL_SERVER_ERROR, message);
      }
      throw error;
    }
  }

  async updateRole(
    ctx: ServiceContext,
    id: string,
    update: RolePatchOptions
  ): Promise<Role> {
    ctx.actionTimeout = this.timoutMs;

    try {
      const role = await asyncWithTimeout(
        this.getRoleById(ctx, id),
        this.timoutMs
      );

      const roleObj = {
        ...role,
        ...update,
      };

      await asyncWithTimeout(
        (async () => {
          this.roleRepository.update(ctx, id, roleObj);
          return;
        })(),
        this.timoutMs
      );

      ctx.logger.info(`updated role ${id}`);
      return roleObj;
    } catch (error) {
      if (!(error instanceof NotFoundError)) {
        ctx.logger.error(error, `failed to update role with id ${id}`);
      }
      if (error instanceof TimeoutError) {
        const message = `failed to update role ${id}: timeout exceeded after ${this.timoutMs}ms`;
        ctx.logger.error(message);
        throw new APIError(StatusCodes.INTERNAL_SERVER_ERROR, message);
      }
      throw error;
    }
  }
}
