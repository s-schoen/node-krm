import type { Logger } from "pino";

export interface ServiceContext {
  correlationId: string;
  logger: Logger;
  actionTimeout?: number;
}

export interface Identifiable {
  id: string;
}

export interface Named extends Identifiable {
  name: string;
}

export interface Repository<T extends Identifiable> {
  list(ctx: ServiceContext): Promise<T[]>;
  get(ctx: ServiceContext, id: string): Promise<T>;
  create(ctx: ServiceContext, data: T): void;
  update(ctx: ServiceContext, id: string, update: T): void;
  delete(ctx: ServiceContext, id: string): void;
}
