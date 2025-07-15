import type { APIKey } from "../types.js";
import type { ServiceContext } from "../../core/types.js";

export interface APIKeyRepository {
  storeAPIKey(ctx: ServiceContext, key: APIKey): Promise<void>;
  getAPIKeyByID(ctx: ServiceContext, keyID: string): Promise<APIKey>;
  getUserAPIKeys(ctx: ServiceContext, userID: string): Promise<APIKey[]>;
  deleteAPIKey(ctx: ServiceContext, id: string): Promise<void>;
}
