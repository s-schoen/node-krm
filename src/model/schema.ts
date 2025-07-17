import z from "zod/v4";

export const nameSchema = z.string().regex(/^[a-z0-9-]+$/);
