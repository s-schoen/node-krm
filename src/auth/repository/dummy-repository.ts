import {
  type APIKey,
  type Group,
  PermissionAction,
  type Role,
  type User,
  UserType,
} from "../types.js";
import type { Repository, ServiceContext } from "../../core/types.js";
import { NotFoundError } from "../../core/error.js";
import { IDType } from "../../core/unique-id.js";
import type { UserRepository } from "./user.js";
import type { APIKeyRepository } from "./api-key.js";

const adminRole: Role = {
  id: `${IDType.ROLE}-0000000000000000`,
  name: "admin",
  permissions: [
    {
      action: PermissionAction.MANAGE,
      subject: "/.+",
    },
  ],
};

const adminGroup: Group = {
  id: `${IDType.GROUP}-0000000000000000`,
  name: "admin",
  roles: [adminRole.id],
};

const adminUser: User = {
  id: `${IDType.USER}-0000000000000000`,
  type: UserType.LOCAL,
  username: "admin",
  displayName: "Administrator",
  groups: [adminGroup.id],
  // password: admin
  passwordHash:
    "$argon2id$v=19$m=16,t=2,p=1$MTIzNDU2Nzg$QWu7e+sjG5knAdNLoKdLDg",
};

export class DummyUserRepository implements UserRepository {
  getByUsername(ctx: ServiceContext, username: string): Promise<User> {
    if (username === adminUser.username) {
      return Promise.resolve(adminUser);
    }

    throw new NotFoundError("user", username);
  }

  create(ctx: ServiceContext): void {
    ctx.logger.error("create user not implemented");
    throw new Error("Method not implemented.");
  }

  delete(ctx: ServiceContext): void {
    ctx.logger.error("delete user not implemented");
    throw new Error("Method not implemented.");
  }

  get(ctx: ServiceContext, id: string): Promise<User> {
    if (id === adminUser.id) {
      return Promise.resolve(adminUser);
    }
    throw new NotFoundError("user", id);
  }

  list(): Promise<User[]> {
    return Promise.resolve([adminUser]);
  }

  update(ctx: ServiceContext): void {
    ctx.logger.error("update user not implemented");
    throw new Error("Method not implemented.");
  }
}

export class DummyGroupRepository implements Repository<Group> {
  create(ctx: ServiceContext): void {
    ctx.logger.error("create group not implemented");
    throw new Error("Method not implemented.");
  }

  delete(ctx: ServiceContext): void {
    ctx.logger.error("delete group not implemented");
    throw new Error("Method not implemented.");
  }

  get(ctx: ServiceContext, id: string): Promise<Group> {
    if (id === adminGroup.id) {
      return Promise.resolve(adminGroup);
    }
    throw new NotFoundError("group", id);
  }

  list(): Promise<Group[]> {
    return Promise.resolve([adminGroup]);
  }

  update(ctx: ServiceContext): void {
    ctx.logger.error("update group not implemented");
    throw new Error("Method not implemented.");
  }
}

export class DummyRoleRepository implements Repository<Role> {
  create(ctx: ServiceContext): void {
    ctx.logger.error("create role not implemented");
    throw new Error("Method not implemented.");
  }

  delete(ctx: ServiceContext): void {
    ctx.logger.error("delete role not implemented");
    throw new Error("Method not implemented.");
  }

  get(ctx: ServiceContext, id: string): Promise<Role> {
    if (id === adminRole.id) {
      return Promise.resolve(adminRole);
    }
    throw new NotFoundError("role", id);
  }

  list(): Promise<Role[]> {
    return Promise.resolve([adminRole]);
  }

  update(ctx: ServiceContext): void {
    ctx.logger.error("update role not implemented");
    throw new Error("Method not implemented.");
  }
}

export class DummyAPIKeyRepository implements APIKeyRepository {
  storeAPIKey(): Promise<void> {
    throw new Error("Method not implemented.");
  }
  getAPIKeyByID(ctx: ServiceContext, keyID: string): Promise<APIKey> {
    if (keyID === "z1d3zbhb") {
      const key: APIKey = {
        id: keyID,
        name: "test",
        userID: adminUser.id,
        keyHash:
          "$argon2id$v=19$m=65536,t=3,p=4$TyeMR+Fh2a/xDqhJePEgbQ$G5k1T+GkrqMADTiDujG4+L66mWR2u8Tm1AoC43+cVU4",
      };
      return Promise.resolve(key);
    }

    throw new NotFoundError("api-key", keyID);
  }
  getUserAPIKeys(): Promise<APIKey[]> {
    throw new Error("Method not implemented.");
  }
  deleteAPIKey(): Promise<void> {
    throw new Error("Method not implemented.");
  }
}
