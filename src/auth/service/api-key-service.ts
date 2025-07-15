import type { APIKeyRepository } from "../repository/api-key.js";
import * as argon2 from "argon2";
import type { APIKey, User } from "../types.js";
import { APIError, NotFoundError } from "../../core/error.js";
import { StatusCodes } from "../../core/http-status-codes.js";
import type { ServiceContext } from "../../core/types.js";
import { customAlphabet } from "nanoid/non-secure";

const API_KEY_ALPHABET = customAlphabet("0123456789abcdefghijklmnopqrstuvwxyz");

export interface APIKeyServiceOptions {
  apiKeyRepository: APIKeyRepository;
}

export class APIKeyService {
  private readonly apiKeyRepository: APIKeyRepository;

  constructor(options: APIKeyServiceOptions) {
    this.apiKeyRepository = options.apiKeyRepository;
  }

  private async hashKey(key: string): Promise<string> {
    return argon2.hash(key, {
      type: argon2.argon2id,
    });
  }

  public async validateAPIKey(
    ctx: ServiceContext,
    plaintextKey: string
  ): Promise<APIKey> {
    const keyParts = plaintextKey.split(".");
    if (keyParts.length !== 2) {
      ctx.logger.debug(`invalid api key format`);
      throw new APIError(StatusCodes.UNAUTHORIZED, "invalid api key");
    }
    const keyId = keyParts[0]!;

    try {
      const key = await this.apiKeyRepository.getAPIKeyByID(ctx, keyId);

      if (await argon2.verify(key.keyHash, plaintextKey)) {
        return key;
      } else {
        ctx.logger.info(`invalid api key hash: ${plaintextKey}`);
      }
    } catch (error) {
      if (error instanceof NotFoundError) {
        throw new APIError(StatusCodes.UNAUTHORIZED, "invalid api key");
      } else {
        ctx.logger.error(error, `failed to validate api key`);
      }
      throw error;
    }

    throw new APIError(StatusCodes.UNAUTHORIZED, "invalid api key");
  }

  public async revokeAPIKey(ctx: ServiceContext, id: string): Promise<APIKey> {
    try {
      const apiKey = await this.apiKeyRepository.getAPIKeyByID(ctx, id);
      await this.apiKeyRepository.deleteAPIKey(ctx, id);
      return apiKey;
    } catch (error) {
      if (!(error instanceof NotFoundError)) {
        ctx.logger.error(error, `failed to revoke api key with id ${id}`);
      }
      throw error;
    }
  }

  public async generateAPIKey(
    ctx: ServiceContext,
    user: User,
    name?: string
  ): Promise<string> {
    const keyId = API_KEY_ALPHABET(8);
    const plainTextKey = `${keyId}.${API_KEY_ALPHABET(32)}`;

    const apiKey: APIKey = {
      id: keyId,
      keyHash: await this.hashKey(plainTextKey),
      name: name || "",
      userID: user.id,
    };

    await this.apiKeyRepository.storeAPIKey(ctx, apiKey);
    return plainTextKey;
  }
}
