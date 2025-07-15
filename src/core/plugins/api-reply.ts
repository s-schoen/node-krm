import type { FastifyPluginCallback, FastifyReply } from "fastify";
import fp from "fastify-plugin";

declare module "fastify" {
  interface FastifyReply {
    sendObject: (code: number, data: object) => FastifyReply;
    sendError: (
      code: number,
      message: string,
      error: Error | null
    ) => FastifyReply;
    sendArray: (code: number, data: object[]) => FastifyReply;
  }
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
      this.type("application/json");
      this.code(code);
      this.send(data);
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
      error: Error | null
    ) {
      this.type("application/json");
      this.code(code);

      const returnData: { message: string; error?: string } = {
        message: message,
      };

      if (error) {
        returnData["error"] = `${error.name}: ${error.message}`;
      }

      this.send(returnData);
      return this;
    }
  );

  // send array without pagination
  fastify.decorateReply(
    "sendArray",
    function (this: FastifyReply, code: number, data: object[]) {
      this.type("application/json");
      this.code(code);
      this.send(data);
      return this;
    }
  );

  done();
};

export default fp(callback);
