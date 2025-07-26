import type { Logger } from "pino";
import fs from "node:fs";
import path from "node:path";

export interface SecretRepository {
  storeSecretData(namespace: string, name: string, data: string): Promise<void>;
  deleteSecretData(namespace: string, name: string): Promise<void>;
  getSecretData(namespace: string, name: string): Promise<string>;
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

  deleteSecretData(namespace: string, name: string): Promise<void> {
    const secretFile = this.getSecretPath(namespace, name);
    if (fs.existsSync(secretFile)) {
      fs.rmSync(secretFile, { recursive: false, force: false });
      this.logger.info(
        `deleted secret file ${secretFile} for ${namespace}/${name}`
      );
    }
    return Promise.resolve();
  }

  getSecretData(namespace: string, name: string): Promise<string> {
    const secretFile = this.getSecretPath(namespace, name);
    if (fs.existsSync(secretFile)) {
      const data = fs.readFileSync(secretFile).toString("utf-8");
      this.logger.debug(
        `read secret data from ${secretFile} for ${namespace}/${name}`
      );
      return Promise.resolve(data);
    }
    this.logger.warn(`failed to delete secret file ${secretFile}`);
    return Promise.reject("secret file not found");
  }

  storeSecretData(
    namespace: string,
    name: string,
    data: string
  ): Promise<void> {
    const secretFile = this.getSecretPath(namespace, name);

    // check if namespace dir exists
    const namespaceDir = path.join(this.basePath, namespace);
    if (!fs.existsSync(namespaceDir)) {
      fs.mkdirSync(namespaceDir);
      this.logger.debug(`created namespace directory ${namespaceDir}`);
    }

    fs.writeFileSync(secretFile, data);
    this.logger.info(
      `wrote secret data to ${secretFile} for ${namespace}/${name}`
    );
    return Promise.resolve();
  }

  private getSecretPath(namespace: string, name: string): string {
    return path.join(this.basePath, namespace, name);
  }
}
