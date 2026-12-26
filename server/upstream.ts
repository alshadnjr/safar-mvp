export class UpstreamError extends Error {
  constructor(readonly service: string, readonly status: number, message: string) {
    super(message);
    this.name = 'UpstreamError';
  }
}

export class HttpError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message);
    this.name = 'HttpError';
  }
}

interface Options {
  timeoutMs?: number;
  method?: 'GET' | 'POST';
  headers?: Record<string, string>;
  body?: string;
}

/**
 * The one way out to other services. Every call has a timeout, and error text never carries the URL,
 * because some services take their key in the query string.
 * UPSTREAM_BASE points all calls at a local stub, which is how the tests run without the internet.
 */
export const fetchJson = async (service: string, url: string, options: Options = {}): Promise<unknown> => {
  const target = new URL(url);
  const base = process.env.UPSTREAM_BASE;
  const address = base ? `${base}/${target.host}${target.pathname}${target.search}` : url;
  let response: Response;
  try {
    response = await fetch(address, {
      method: options.method ?? 'GET',
      headers: { 'User-Agent': 'SAFAR/2.0 (https://github.com/alshadnjr/safar-mvp)', Accept: 'application/json', ...options.headers },
      ...(options.body === undefined ? {} : { body: options.body }),
      signal: AbortSignal.timeout(options.timeoutMs ?? 8000),
    });
  } catch (error) {
    const timedOut = error instanceof Error && error.name === 'TimeoutError';
    throw new UpstreamError(service, 0, timedOut ? `${service} took too long to answer` : `${service} could not be reached`);
  }
  if (!response.ok) throw new UpstreamError(service, response.status, `${service} answered with status ${response.status}`);
  try {
    return await response.json();
  } catch {
    throw new UpstreamError(service, response.status, `${service} sent something unreadable`);
  }
};

/** Small in-memory cache. On Vercel it lasts as long as the instance; the CDN does the rest. */
export const createCache = <T>(ttlMs: number, max = 200) => {
  const store = new Map<string, { value: T; expires: number }>();
  return async (key: string, load: () => Promise<T>, keep: (value: T) => boolean = () => true): Promise<T> => {
    const hit = store.get(key);
    if (hit && hit.expires > Date.now()) return hit.value;
    const value = await load();
    if (!keep(value)) return value;
    if (store.size >= max) {
      const oldest = store.keys().next().value;
      if (oldest !== undefined) store.delete(oldest);
    }
    store.set(key, { value, expires: Date.now() + ttlMs });
    return value;
  };
};

/** Lets only a few jobs run at once. The rest wait their turn, in order. */
export const createQueue = (width: number) => {
  let running = 0;
  const waiting: (() => void)[] = [];
  return async <T>(job: () => Promise<T>): Promise<T> => {
    if (running >= width) await new Promise<void>((go) => waiting.push(go));
    running++;
    try {
      return await job();
    } finally {
      running--;
      waiting.shift()?.();
    }
  };
};
export const pause = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, process.env.UPSTREAM_BASE ? 0 : ms));
