export class TimeoutError extends Error {
  readonly timeoutMs: number;

  constructor(timeoutMs: number) {
    super(`timed out after ${timeoutMs}ms`);
    this.timeoutMs = timeoutMs;
  }
}

export const asyncWithTimeout = async <T>(
  promise: Promise<T>,
  timeoutMs = 5000
): Promise<T> => {
  //Promise that rejects after X milliseconds
  const timeoutPromise = new Promise((_, reject) =>
    setTimeout(() => reject(new TimeoutError(timeoutMs)))
  );

  return await Promise.race([promise, timeoutPromise])
    .then((result) => result as T)
    .catch((e) => {
      throw e;
    });
};
