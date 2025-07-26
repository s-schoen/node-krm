import { parseEnv } from "./env.js";
import { InMemoryResourceRepository } from "./repository/memory-resource-repository.js";
import { createLogger } from "./observability/logging.js";
import { ResourceService } from "./service/resource-service.js";
import {
  NamespaceController,
  NamespaceResourceDefinition,
} from "./controller/namespace.js";
import {
  SecretController,
  SecretDefinition,
  SecretStorage,
} from "./controller/secret.js";
import { FilesystemSecretRepository } from "./repository/secret-repository.js";

async function main() {
  parseEnv();

  const resourceRepository = new InMemoryResourceRepository();
  const resourceService = new ResourceService({
    resourceRepository: resourceRepository,
    logger: createLogger("resources"),
  });

  // register resources
  const namespaceController = new NamespaceController(
    createLogger("controller/namespace")
  );
  resourceService.registerInternalResourceType(
    NamespaceResourceDefinition,
    namespaceController
  );

  const secretController = new SecretController(
    createLogger("controller/secret")
  );
  secretController.registerSecretRepository(
    SecretStorage.LOCAL,
    new FilesystemSecretRepository({
      logger: createLogger("secret-storage/local"),
      secretBasePath: "./secrets",
    })
  );
  resourceService.registerInternalResourceType(
    SecretDefinition,
    secretController
  );

  // start server
  const startServer = await import("./server.js");
  await startServer.default(resourceService);
}

(async () => await main())();
