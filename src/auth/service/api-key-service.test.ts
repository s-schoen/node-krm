import { beforeEach, describe, expect, it } from "vitest";
import { mockLogger } from "../../test/utils.js";
import { mock, mockReset } from "vitest-mock-extended";
import type { APIKeyRepository } from "../repository/api-key.js";
import { APIKeyService } from "./api-key-service.js";
import { type APIKey, APIKeySchema, type User, UserType } from "../types.js";
import { APIError, NotFoundError } from "../../core/error.js";

describe("API Key Service", () => {
  const ctx = {
    correlationId: "cid-test",
    logger: mockLogger(),
  };

  const mockRepository = mock<APIKeyRepository>();

  beforeEach(() => {
    mockReset(mockRepository);
  });

  const uut = new APIKeyService({
    apiKeyRepository: mockRepository,
  });

  it("should generate valid api key", async () => {
    const user: User = {
      id: "usr-test",
      type: UserType.LOCAL,
      username: "test",
      displayName: "Test",
      groups: [],
    };

    mockRepository.storeAPIKey.mockResolvedValue();
    const apiKey = await uut.generateAPIKey(ctx, user);

    expect(mockRepository.storeAPIKey).toHaveBeenCalled();
    expect(APIKeySchema.parse(apiKey)).toBe(apiKey);
  });

  it("should revoke successfully", async () => {
    const expected: APIKey = {
      id: "key-test",
      name: "test",
      userID: "test",
      keyHash: "test",
    };

    mockRepository.getAPIKeyByID.mockResolvedValue(expected);
    mockRepository.deleteAPIKey.mockResolvedValue();
    const apiKey = await uut.revokeAPIKey(ctx, expected.id);

    expect(mockRepository.getAPIKeyByID).toHaveBeenCalledWith(ctx, expected.id);
    expect(mockRepository.deleteAPIKey).toHaveBeenCalledWith(ctx, expected.id);
    expect(apiKey).toBe(expected);
  });

  it("revoke should fail for non existing id", async () => {
    const expectedID = "non-existing-id";
    mockRepository.getAPIKeyByID.mockRejectedValue(
      new NotFoundError("api-key", expectedID)
    );

    await expect(uut.revokeAPIKey(ctx, expectedID)).rejects.toThrowError(
      NotFoundError
    );
    expect(mockRepository.getAPIKeyByID).toHaveBeenCalledWith(ctx, expectedID);
  });

  it("should validate successfully", async () => {
    const plaintextKey = "z1d3zbhb.xen6duf6y4q9ovqlfrlftr475p4x7o23";
    const expected: APIKey = {
      id: "key-test",
      name: "test",
      userID: "test",
      keyHash:
        "$argon2id$v=19$m=65536,t=3,p=4$TyeMR+Fh2a/xDqhJePEgbQ$G5k1T+GkrqMADTiDujG4+L66mWR2u8Tm1AoC43+cVU4",
    };

    mockRepository.getAPIKeyByID.mockResolvedValue(expected);
    const actual = await uut.validateAPIKey(ctx, plaintextKey);

    expect(mockRepository.getAPIKeyByID).toHaveBeenCalledWith(ctx, "z1d3zbhb");
    expect(actual).toBe(expected);
  });

  it("should fail for invalid api key", async () => {
    const plaintextKey = "z1d3zbhb.xen6duf6y4q9ovqlfrlftr475p4x7o23";

    mockRepository.getAPIKeyByID.mockRejectedValue(
      new NotFoundError("api-key", "")
    );

    await expect(uut.validateAPIKey(ctx, plaintextKey)).rejects.toThrowError(
      APIError
    );
    expect(mockRepository.getAPIKeyByID).toHaveBeenCalled();
  });

  it("should fail for invalid api key format", async () => {
    const plaintextKey = "test";

    await expect(uut.validateAPIKey(ctx, plaintextKey)).rejects.toThrowError(
      APIError
    );
  });
});
