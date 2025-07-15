/**
 * Based on https://github.com/hemerajs/fastify-graceful-shutdown
 */

/**
 * Based on https://github.com/hemerajs/fastify-graceful-shutdown
 */
import type { FastifyPluginAsync } from "fastify";
import { EventEmitter } from "events";
import fp from "fastify-plugin";
import process from "process";
import { createLogger } from "../../observability/logging.js";

export type ShutdownHandler = (signal: string) => Promise<void> | void;

declare module "fastify" {
  interface FastifyInstance {
    beforeShutdown(handler: ShutdownHandler): void;
  }
}

interface SignalListener {
  signal: string;
  listener: () => void;
}
let registeredListeners: SignalListener[] = [];

export interface GracefulShutdownOptions {
  timeout?: number;
  resetHandlersOnInit?: boolean;
  handlerEventListener?: EventEmitter & { exit(code?: number): never };
}

const callback: FastifyPluginAsync<GracefulShutdownOptions> = async (
  fastify,
  options
) => {
  const logger = createLogger("plugin/graceful-shutdown");
  const handlers: ShutdownHandler[] = [];
  const timeout = options.timeout || 5000;
  const signals = ["SIGINT", "SIGTERM"];
  const handlerEventListener = options.handlerEventListener || process;

  // Remove preexisting listeners if already created by previous instance of same plugin
  if (options.resetHandlersOnInit) {
    registeredListeners.forEach(({ signal, listener }) => {
      handlerEventListener.removeListener(signal, listener);
    });
    registeredListeners = [];
  }

  for (const signal of signals) {
    if (handlerEventListener.listenerCount(signal) > 0) {
      logger.warn(
        `${signal} handler was already registered. Ensure a controlled shutdown`
      );
    }
  }

  function completed(err: Error | null, signal: string) {
    if (err) {
      logger.error({ err: err }, `process terminated with signal ${signal}`);
    } else {
      logger.debug(`process terminated with signal ${signal}`);
    }

    handlerEventListener.exit(err ? 1 : 0);
  }

  function terminateAfterTimeout(signal: string, timeout: number) {
    setTimeout(() => {
      logger.error(
        `terminate process after timeout after receiving signal ${signal}`
      );
      handlerEventListener.exit(1);
    }, timeout).unref();
  }

  async function shutdown(signal: string) {
    await Promise.all(
      handlers.map((handler) => {
        return handler(signal);
      })
    );
    logger.debug("closing fastify server");
    await fastify.close();
  }

  fastify.decorate("beforeShutdown", (handler: ShutdownHandler) =>
    handlers.push(handler)
  );

  // register handlers
  signals.forEach((signal) => {
    const listener = () => {
      logger.debug(`received signal ${signal}`);
      terminateAfterTimeout(signal, timeout);
      shutdown(signal)
        .then(() => completed(null, signal))
        .catch((err) => completed(err, signal));
    };
    registeredListeners.push({ signal, listener });
    handlerEventListener.once(signal, listener);
  });
};

export default fp(callback);
