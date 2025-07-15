import {
  type ResourceTypeIdentifier,
  stringifyResourceType,
} from "../model/resource.js";

export interface NotFoundOptions {
  type: ResourceTypeIdentifier;
  namespace?: string;
  name?: string;
}

export class NotFoundError extends Error {
  constructor(opts: NotFoundOptions) {
    let message = "not found";
    if (opts.namespace && opts.name) {
      message = `resource ${stringifyResourceType(opts.type)}/${opts.namespace}/${opts.name} does not exist`;
    } else {
      message = `resource type ${stringifyResourceType(opts.type)} does not exist`;
    }

    super(message);
  }
}
