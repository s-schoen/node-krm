import type { Logger } from "pino";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

export interface SecretRepository {
  hasIdentifier(identifier: string): Promise<boolean>;
  getSecretRevision(identifier: string): Promise<string>;
  getSecretData(identifier: string): Promise<string>;
}

export interface FilesystemSecretRepositoryOptions {
  logger: Logger;
  secretBasePath: string;
}

export class FilesystemSecretRepository implements SecretRepository {
  logger: Logger;
  basePath: string;

  constructor(opts: FilesystemSecretRepositoryOptions) {
    this.logger = opts.logger;
    this.basePath = opts.secretBasePath;
  }

  getSecretData(identifier: string): Promise<string> {
    const secretFile = this.getSecretPath(identifier);
    if (fs.existsSync(secretFile)) {
      const data = fs.readFileSync(secretFile).toString("utf-8");
      this.logger.debug(
        `read secret data from ${secretFile} for identifier ${identifier}`
      );
      return Promise.resolve(data);
    }
    this.logger.warn(`failed to delete secret file ${secretFile}`);
    return Promise.reject("secret file not found");
  }

  getSecretRevision(identifier: string): Promise<string> {
    const secretFile = this.getSecretPath(identifier);
    if (fs.existsSync(secretFile)) {
      const hash = this.hashFile(secretFile);
      return Promise.resolve(hash);
    }
    this.logger.error(
      `cannot get revision of non-existing secret file ${secretFile}`
    );
    return Promise.reject(`secret with identifier ${identifier} not found`);
  }

  hasIdentifier(identifier: string): Promise<boolean> {
    const secretFile = this.getSecretPath(identifier);
    const fileExists = fs.existsSync(secretFile);
    if (!fileExists) {
      this.logger.warn(`secret file ${secretFile} does not exists`);
    }
    return Promise.resolve(fileExists);
  }

  private getSecretPath(identifier: string): string {
    return path.join(this.basePath, identifier);
  }

  private hashFile(filePath: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const hash = crypto.createHash("sha256");
      const stream = fs.createReadStream(filePath);

      stream.on("error", reject);

      stream.on("data", (chunk) => {
        hash.update(chunk);
      });

      stream.on("end", () => {
        const digest = hash.digest("hex");
        resolve(digest);
      });
    });
  }
}
