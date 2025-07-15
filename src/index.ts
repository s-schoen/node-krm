import { parseEnv } from "./env.js";
import { IAMService } from "./auth/service/iam-service.js";
import {
  DummyAPIKeyRepository,
  DummyGroupRepository,
  DummyRoleRepository,
  DummyUserRepository,
} from "./auth/repository/dummy-repository.js";
import { APIKeyService } from "./auth/service/api-key-service.js";

async function main() {
  parseEnv();

  // setup repositories
  // TODO: replace with actual repositories
  const userRepository = new DummyUserRepository();
  const groupRepository = new DummyGroupRepository();
  const roleRepository = new DummyRoleRepository();
  const apiKeyRepository = new DummyAPIKeyRepository();

  // setup services
  const iamService = new IAMService({
    userRepository: userRepository,
    groupRepository: groupRepository,
    roleRepository: roleRepository,
    timeoutMs: 3000,
  });

  const apiKeyService = new APIKeyService({
    apiKeyRepository: apiKeyRepository,
  });

  // start server
  const startServer = await import("./server.js");
  await startServer.default({
    services: {
      iamService: iamService,
      apiKeyService: apiKeyService,
    },
  });
}

(async () => await main())();
