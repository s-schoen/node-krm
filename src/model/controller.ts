import type { Resource, ResourceStatus } from "./resource.js";

export interface InternalController {
  name: string;
  handlePut(r: Resource): Promise<ResourceStatus>;
  handleDelete(r: Resource): Promise<void>;
}
