import type { Identifiable, Named } from "../core/types.js";
import { z } from "zod/v4";

export enum UserType {
  LOCAL = "local",
}

interface LocalUser extends Identifiable {
  username: string;
  displayName: string;
  type: UserType.LOCAL;
  passwordHash?: string;
  groups: string[];
}

export type User = LocalUser;

export interface Role extends Named {
  permissions: Permission[];
}

export enum PermissionAction {
  MANAGE = "manage",
  READ = "read",
  WRITE = "write",
}

export interface Permission {
  action: PermissionAction;
  subject: string;
  fields?: string[];
}

export interface Group extends Named {
  roles: string[];
}

export interface APIKey extends Named {
  keyHash: string;
  userID: string;
}

export const APIKeySchema = z.string().regex(/^[a-z0-9]{8}\.[a-z0-9]{32}$/);
