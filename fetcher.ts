import { recordFailure, recordSuccess, registerSource } from "./source-status";

/**
 * Hosts this application is allowed to contact. Every outbound request goes
 * through here, so user input can never steer a request to another host (SSRF).
 */
const ALLOWED_HOSTS = new Set([
  "api.open-meteo.com",
  "marine-api.open-meteo.com",
  "archive-api.open-meteo.com",
  "climate-api.open-meteo.com",
  "geocoding-api.open-meteo.com",
  "air-quality-api.open-meteo.com",
  "apiprevmet3.inmet.gov.br",
  "www.marinha.mil.br",
  "servicos.cptec.inpe.br",
  "www.bertioga.sp.gov.br",
  "www.defesacivil.sp.gov.br",
  "g1.globo.com",
  "api.rainviewer.com",
]);

const MAX_BYTES = 4 * 1024 * 1024;
const USER_AGENT =
  "RivieraCoastWatch/1.0 (+https://github.com/; coastal monitoring dashboard; contact via repository)";

export class FetchError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "FetchError";
  }
}

export type FetchOptions = {
  sourceId: string;
  sourceLabel: string;
  sourceUrl?: string;
  timeoutMs?: number;
  accept?: string;
  retries?: number;
  /**
   * Some public Brazilian government pages reject non-browser agents with 403.
   * Set this for those sources so the request looks like an ordinary visitor.
   */
  browserLike?: boolean;
};

const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0 Safari/537.36";

async function rawFetch(url: string, opts: FetchOptions): Promise<Response> {
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new FetchError(`Blocked protocol: ${parsed.protocol}`);
  }
  if (!ALLOWED_HOSTS.has(parsed.hostname)) {
    throw new FetchError(`Host not allowed: ${parsed.hostname}`);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 12000);
  try {
    return await fetch(parsed.toString(), {
      signal: controller.signal,
      redirect: "follow",
      headers: opts.browserLike
        ? {
            "User-Agent": BROWSER_UA,
            Accept:
              opts.accept ??
              "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8",
            "Cache-Control": "no-cache",
          }
        : {
            "User-Agent": USER_AGENT,
            Accept: opts.accept ?? "application/json, text/plain, */*",
            "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8",
          },
      cache: "no-store",
    });
  } finally {
    clearTimeout(timer);
  }
}

async function readBody(response: Response): Promise<string> {
  const length = Number(response.headers.get("content-length") ?? "0");
  if (length > MAX_BYTES) throw new FetchError("Response too large");
  const text = await response.text();
  if (text.length > MAX_BYTES) throw new FetchError("Response too large");
  return text;
}

/** Fetch text with allowlist, timeout, retry and status tracking. */
export async function fetchText(url: string, opts: FetchOptions): Promise<string> {
  registerSource(opts.sourceId, opts.sourceLabel, opts.sourceUrl ?? url);
  const attempts = (opts.retries ?? 1) + 1;
  const started = Date.now();
  let lastError: unknown;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      const response = await rawFetch(url, opts);
      if (!response.ok) {
        throw new FetchError(`HTTP ${response.status} ${response.statusText}`, response.status);
      }
      const body = await readBody(response);
      recordSuccess(opts.sourceId, Date.now() - started);
      return body;
    } catch (error) {
      lastError = error;
      if (attempt < attempts - 1) {
        await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)));
      }
    }
  }
  const message = lastError instanceof Error ? lastError.message : String(lastError);
  recordFailure(opts.sourceId, message, Date.now() - started);
  throw new FetchError(message);
}

/** Fetch JSON. The caller is responsible for validating the shape. */
export async function fetchJson<T = unknown>(url: string, opts: FetchOptions): Promise<T> {
  const text = await fetchText(url, { ...opts, accept: "application/json" });
  try {
    return JSON.parse(text) as T;
  } catch {
    recordFailure(opts.sourceId, "Invalid JSON payload", 0);
    throw new FetchError("Invalid JSON payload");
  }
}
