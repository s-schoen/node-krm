import { z } from "zod/v4";
import { customAlphabet } from "nanoid/non-secure";

export enum IDType {
  CORRELATION_ID = "cid",
  USER = "usr",
  GROUP = "grp",
  ROLE = "rol",
  API_KEY = "api",
}

const UID_ALPHABET = customAlphabet("0123456789abcdefghijklmnopqrstuvwxyz", 16);

export const UIDSchema = z.string().regex(/^[a-z]+-[a-z0-9]{16}$/);

export function generateID(type: IDType | string) {
  return `${type}-${UID_ALPHABET()}`;
}

export function idSchemaForType(type: IDType | string) {
  return z.string().regex(new RegExp(`^${type}-[a-z0-9]{16}$`));
}
