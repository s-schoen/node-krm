import { fastify, type FastifyInstance } from "fastify";
import fastifyCors from "@fastify/cors";
import fastifyHelmet from "@fastify/helmet";
import fastifyMetrics from "fastify-metrics";
import fastifyApiReplies from "./core/plugins/api-reply.js";
import fastifyCustomMetrics from "./core/plugins/custom-metrics.js";
import fastifyErrorHandlers from "./core/plugins/error-handlers.js";
import fastifyGracefulShutdown from "./core/plugins/graceful-shutdown.js";
import { createLogger } from "./observability/logging.js";
import { getCustomMetrics } from "./observability/metrics.js";
import type { JsonSchemaToTsProvider } from "@fastify/type-provider-json-schema-to-ts";
import { env } from "./env.js";
import { generateID, IDType } from "./core/unique-id.js";
import { setupAPIRoutes } from "./routes.js";
import type { ResourceService } from "./service/resource-service.js";

const logger = createLogger("main");

async function setupPlugins(server: FastifyInstance) {
  // setup plugins and listen for connections
  server.register(fastifyGracefulShutdown);
  server.after(() => {
    server.beforeShutdown(async (signal: string) => {
      logger.info("received signal to shutdown: %s", signal);
    });
  });

  // cors
  logger.debug(`cors allowed origins: ${env.APP_CORS_ORIGIN}`);
  server.register(fastifyCors, {
    origin: env.APP_CORS_ORIGIN,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
  });

  // reply helpers
  server.register(fastifyApiReplies);

  // setup handlers
  server.register(fastifyErrorHandlers);

  // security headers
  server.register(fastifyHelmet, {
    xFrameOptions: {
      action: "deny",
    },
  });

  // metrics
  if (env.APP_METRICS_ENABLED) {
    server.register(fastifyMetrics.default, {
      endpoint: env.APP_METRICS_URL,
      defaultMetrics: {
        enabled: true,
      },
      routeMetrics: {
        groupStatusCodes: true,
        routeBlacklist: ["/health", "/status", "/metrics"],
        methodBlacklist: ["OPTIONS", "HEAD"],
      },
    });

    // TODO: declare your custom metrics
    server.register(fastifyCustomMetrics, {
      metrics: getCustomMetrics(),
    });
  }
}

export default async function startServer(resourceService: ResourceService) {
  // setup fastify
  const server = fastify({
    logger: {
      level: env.APP_LOG_LEVEL,
      name: "api",
    },
    genReqId: () => {
      return generateID(IDType.CORRELATION_ID);
    },
  }).withTypeProvider<JsonSchemaToTsProvider>();

  // setup plugins
  await setupPlugins(server);

  // load routes
  // api health
  const statusRoute = await import("./observability/status-route.js");
  server.register(statusRoute.default);

  setupAPIRoutes(server, resourceService);

  // start server
  try {
    await server.listen({
      port: env.APP_PORT,
      host: env.APP_LISTEN_ADDRESS,
    });
  } catch (error) {
    logger.fatal(error, "failed to start server");
    process.exit(1);
  }
}
