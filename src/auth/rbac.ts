import { z } from "zod/v4";
import { PermissionAction, type Role } from "./types.js";

// schema for a path-like string starting with /
export const permissionSubjectSchema = z.string().regex(/^\/.+$/);

function isVerbValid(
  permissionVerb: PermissionAction,
  expectedVerb: PermissionAction
): boolean {
  if (permissionVerb === expectedVerb) return true;

  switch (permissionVerb) {
    case PermissionAction.MANAGE:
      // manage allows any access
      return true;
    case PermissionAction.WRITE:
    case PermissionAction.READ:
      // write allows read and write
      return expectedVerb === PermissionAction.READ;
  }
}

function canSingleRoleAccess(
  role: Role,
  verb: PermissionAction,
  object: string,
  fields?: string[]
): boolean {
  for (const permission of role.permissions) {
    const pathRegex = new RegExp(`^${permission.subject}$`);

    if (pathRegex.test(object)) {
      const verbValid = isVerbValid(permission.action, verb);

      // check fields
      if (verbValid) {
        if (permission.fields && fields) {
          const fieldsValid = permission.fields.every((field) =>
            fields.includes(field)
          );

          if (fieldsValid) {
            return true;
          } else {
            continue;
          }
        }

        // permission is restricted to certain fields but none provided
        if (permission.fields && !fields) {
          continue;
        }

        // permission ist not restricted, i.e. access to all fields is allowed
        if (!permission.fields && fields) {
          return true;
        }

        return true;
      }

      if (verbValid && fields) {
        const fieldsValid = fields.every((field) =>
          permission.fields?.includes(field)
        );

        if (fieldsValid) return true;
      } else if (verbValid && !fields) {
        return true;
      }
    }
  }

  return false;
}

export function canAccessResource(
  role: Role | Role[],
  verb: PermissionAction,
  object: string,
  fields?: string[]
) {
  if (Array.isArray(role)) {
    for (const r of role) {
      if (canSingleRoleAccess(r, verb, object, fields)) return true;
    }
  } else {
    return canSingleRoleAccess(role, verb, object, fields);
  }

  return false;
}
