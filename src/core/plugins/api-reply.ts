import type {
  FastifyPluginCallback,
  FastifyReply,
  FastifyRequest,
} from "fastify";
import fp from "fastify-plugin";

declare module "fastify" {
  interface FastifyReply {
    sendObject: (code: number, data: object) => FastifyReply;
    sendError: (code: number, message: string, errors: Error[]) => FastifyReply;
    sendPaginatedArray: (
      code: number,
      startIndex: number,
      totalItems: number,
      data: object[]
    ) => FastifyReply;
    sendArray: (code: number, data: object[]) => FastifyReply;
  }
}

/**
 * Format error object for API response.
 * @param error Error object to format.
 * @returns Formatted error object.
 * @example
 * formatError(new Error("Something went wrong"));
 * // { message: "Something went wrong", reason: "Error" }
 */
function formatError(error: Error) {
  return {
    message: error.message,
  };
}

/**
 * create paginated data for API response.
 * @param request fastify request
 * @param startIndex start index of paginated data
 * @param totalItems total items in paginated data
 * @param data paginated data to be sent in API response.
 * @returns paginated data object.
 * @example
 * createPaginatedData(request, 1, 10, [{ id: 1 }])
 */
function createPaginatedData(
  request: FastifyRequest,
  startIndex: number,
  totalItems: number,
  data: object[]
) {
  return {
    id: request.id,
    apiVersion: 1,
    data: {
      currentItemCount: data.length,
      startIndex,
      totalItems,
      items: data,
    },
  };
}

// define plugin using callbacks
const callback: FastifyPluginCallback<Record<never, never>> = (
  fastify,
  options,
  done
) => {
  // reply with a single object
  fastify.decorateReply(
    "sendObject",
    function (this: FastifyReply, code: number, data: object) {
      const apiResponse = {
        id: this.request.id,
        apiVersion: 1,
        data: data,
      };

      this.type("application/json");
      this.code(code);
      this.send(apiResponse);
      return this;
    }
  );

  // reply with an error
  fastify.decorateReply(
    "sendError",
    function (
      this: FastifyReply,
      code: number,
      message: string,
      errors: Error[]
    ) {
      const errorObjects = [];
      if (errors.length > 0) {
        // format errors to object
        for (const e of errors) {
          errorObjects.push(formatError(e));
        }
      }

      const apiResponse = {
        id: this.request.id,
        apiVersion: 1,
        error: {
          code: code,
          message: message,
          errors: errorObjects,
        },
      };

      this.type("application/json");
      this.code(code);
      this.send(apiResponse);
      return this;
    }
  );

  // reply with paginated array
  fastify.decorateReply(
    "sendPaginatedArray",
    function (
      this: FastifyReply,
      code: number,
      startIndex: number,
      totalItems: number,
      data: object[]
    ) {
      const apiResponse = createPaginatedData(
        this.request,
        startIndex,
        totalItems,
        data
      );

      this.type("application/json");
      this.code(code);
      this.send(apiResponse);
      return this;
    }
  );

  // send array without pagination
  fastify.decorateReply(
    "sendArray",
    function (this: FastifyReply, code: number, data: object[]) {
      const apiResponse = createPaginatedData(
        this.request,
        0,
        data.length,
        data
      );

      this.type("application/json");
      this.code(code);
      this.send(apiResponse);
      return this;
    }
  );

  done();
};

export default fp(callback);
