import { z } from "zod/v4";
import * as Pino from "pino";

const envSchema = z.object({
  // general configuration
  APP_LOG_LEVEL: z.string().optional().default("info"),

  // server configuration
  APP_LISTEN_ADDRESS: z.ipv4().optional().default("0.0.0.0"),
  APP_PORT: z.coerce.number().min(1024).max(65535).optional().default(3001),
  APP_CORS_ORIGIN: z.string().optional().default("*"),

  // JWT auth
  APP_JWT_SECRET: z.string(),
  APP_JWT_ALGORITHM: z.union([z.literal("RS256")]),
  APP_JWT_EXPIRATION: z.string().regex(/^[0-9]+([mhdwMy])$/),

  // settings for exposing prometheus metrics
  APP_METRICS_ENABLED: z.coerce.boolean().optional().default(false),
  APP_METRICS_URL: z
    .string()
    .regex(/^\/.+$/)
    .optional()
    .default("/metrics"),

  // Session authentication
  APP_SESSION_SECRET: z.string(),
  APP_SESSION_EXPIRATION: z.coerce
    .number()
    .min(1)
    .max(365 * 24 * 60 * 60)
    .default(60 * 60 * 24 * 7),
});

export type AppEnv = z.infer<typeof envSchema>;

export let env: AppEnv;

export const parseEnv = () => {
  try {
    env = envSchema.parse(process.env);
  } catch (error) {
    const logger = Pino.pino({
      level: "error",
    }).child({ name: "main" });

    if (error instanceof z.ZodError) {
      logger.fatal(error, "invalid environment variables");
    } else {
      logger.fatal(error, "failed to parse environment variables");
    }

    process.exit(1);
  }
};
