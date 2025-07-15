import type { Logger } from "pino";

export function mockLogger(): Logger {
  // eslint-disable-next-line @typescript-eslint/no-empty-function
  const noop = () => {};
  const returnSelf = () => mockLog;

  const mockLog = {
    info: noop,
    error: noop,
    debug: noop,
    warn: noop,
    fatal: noop,
    trace: noop,
    silent: noop,

    // Child logger methods
    child: returnSelf,

    // Level methods
    level: "info",
    isLevelEnabled: () => false,
    bindings: () => ({}),
    flush: noop,

    // Additional required methods
    setBindings: noop,
    setLevel: noop,

    // Optional utility methods that might be used
    hasLevel: () => false,
    levels: {
      values: {
        trace: 10,
        debug: 20,
        info: 30,
        warn: 40,
        error: 50,
        fatal: 60,
      },
    },
  } as unknown as Logger;

  return mockLog;
}
