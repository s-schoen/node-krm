import { fastify, type FastifyInstance } from "fastify";
import fastifyCors from "@fastify/cors";
import fastifyHelmet from "@fastify/helmet";
import fastifyCaching from "@fastify/caching";
import fastifyMetrics from "fastify-metrics";
import fastifySecureSession from "@fastify/secure-session";
import fastifyApiReplies from "./core/plugins/api-reply.js";
import fastifyCustomMetrics from "./core/plugins/custom-metrics.js";
import fastifyErrorHandlers from "./core/plugins/error-handlers.js";
import fastifyGracefulShutdown from "./core/plugins/graceful-shutdown.js";
import fastifyServices from "./core/plugins/services.js";
import fastifyGenericCrud, {
  type GenericCrudOptions,
} from "./core/plugins/generic-crud/plugin.js";
import { createLogger } from "./observability/logging.js";
import { getCustomMetrics } from "./observability/metrics.js";
import type { JsonSchemaToTsProvider } from "@fastify/type-provider-json-schema-to-ts";
import { DEFAULT_AUTH_STRATEGIES, setupAuthentication } from "./auth/auth.js";
import { TodoCrudRoutes } from "./example/crud-todo.js";
import { UserCrudRoutes } from "./auth/routes/users-route.js";
import { GroupCrudRoutes } from "./auth/routes/groups-route.js";
import { env } from "./env.js";
import { generateID, IDType } from "./core/unique-id.js";
import { RoleCrudRoutes } from "./auth/routes/roles-route.js";
import { PermissionAction } from "./auth/types.js";
import type { IAMService } from "./auth/service/iam-service.js";
import type { APIKeyService } from "./auth/service/api-key-service.js";

const logger = createLogger("main");

export interface ServerOptions {
  services: {
    iamService: IAMService;
    apiKeyService: APIKeyService;
  };
}

async function setupPlugins(server: FastifyInstance, options: ServerOptions) {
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

  // caching
  server.register(fastifyCaching, {
    // Cache-Control: no-store
    privacy: "no-store",
  });

  // security headers
  server.register(fastifyHelmet, {
    xFrameOptions: {
      action: "deny",
    },
  });

  // cookie auth
  server.register(fastifySecureSession, {
    sessionName: "session",
    key: Buffer.from(env.APP_SESSION_SECRET, "hex"),
    expiry: env.APP_SESSION_EXPIRATION,
    cookie: {
      path: "/",
      httpOnly: true,
      secure: "auto",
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

  // register services
  await server.register(fastifyServices, {
    iamService: options.services.iamService,
  });

  // authN and authZ
  setupAuthentication(
    server,
    options.services.iamService,
    options.services.apiKeyService
  );

  // generic crud registration
  const opt: GenericCrudOptions = {
    defaultRouteAuthentication: {
      create: {
        verb: PermissionAction.WRITE,
        modules: DEFAULT_AUTH_STRATEGIES,
      },
      list: {
        verb: PermissionAction.READ,
        modules: DEFAULT_AUTH_STRATEGIES,
      },
      update: {
        verb: PermissionAction.WRITE,
        modules: DEFAULT_AUTH_STRATEGIES,
      },
      delete: {
        verb: PermissionAction.WRITE,
        modules: DEFAULT_AUTH_STRATEGIES,
      },
    },
  };
  await server.register(fastifyGenericCrud, opt);
}

async function setupRoutes(server: FastifyInstance) {
  // authentication endpoints
  const authRoute = await import("./auth/routes/auth-route.js");
  server.register(authRoute.default);

  // api health
  const statusRoute = await import("./observability/status-route.js");
  server.register(statusRoute.default);

  // IAM
  server.registerCRUD("users", UserCrudRoutes);
  server.registerCRUD("groups", GroupCrudRoutes);
  server.registerCRUD("roles", RoleCrudRoutes);

  // TODO: remove todo example
  server.registerCRUD("todos", TodoCrudRoutes);

  // TODO: remove hello world example
  const helloRoute = await import("./example/hello-world-route.js");
  server.register(helloRoute.default);
}

export default async function startServer(options: ServerOptions) {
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
  await setupPlugins(server, options);

  // load routes
  await setupRoutes(server);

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
