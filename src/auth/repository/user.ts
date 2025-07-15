import type { User } from "../types.js";
import type { Repository, ServiceContext } from "../../core/types.js";

export interface UserRepository extends Repository<User> {
  getByUsername(ctx: ServiceContext, username: string): Promise<User>;
}
