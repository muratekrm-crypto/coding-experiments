import http from 'node:http';
import https from 'node:https';
import { performance } from 'node:perf_hooks';
import { resolveSafeTarget, UnsafeUrlError, type UrlPolicy } from './ssrf.js';

/*
 * Outbound HTTP for webhooks. Properties:
 *  - connection pinned to the SSRF-validated address (Host header/SNI keep the hostname);
 *  - hard total timeout; response bodies read up to a cap; redirects are NOT followed;
 *  - only allowlisted response headers are kept; bodies are redacted before storage.
 */

const MAX_RESPONSE_BYTES = 64 * 1024;
const STORED_BODY_BYTES = 2048;
const KEPT_RESPONSE_HEADERS = [
  'content-type',
  'content-length',
  'date',
  'retry-after',
  'x-request-id',
];

export interface DeliveryRequest {
  url: string;
  body: string;
  headers: Record<string, string>;
  timeoutMs: number;
  policy: UrlPolicy;
}

export interface DeliveryResult {
  ok: boolean;
  status: number | null;
  durationMs: number;
  responseHeaders: Record<string, string> | null;
  responseBody: string | null;
  error: string | null;
  /** True when retrying cannot help (unsafe URL, 4xx other than 408/429). */
  permanent: boolean;
  retryAfterSeconds: number | null;
}

/** Redacts values that look like secrets before a response body is persisted. */
export function redactSecrets(text: string): string {
  return text
    .replace(/(whsec_|nxk_|sk_live_|sk_test_|ghp_|xox[abp]-)[A-Za-z0-9+/=_-]+/g, '$1[REDACTED]')
    .replace(
      /("(?:password|secret|token|api[_-]?key|authorization)"\s*:\s*")[^"]*"/gi,
      '$1[REDACTED]"',
    )
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/-]+=*/gi, '$1[REDACTED]');
}

export async function deliverHttp(req: DeliveryRequest): Promise<DeliveryResult> {
  const started = performance.now();
  const elapsed = () => Math.round(performance.now() - started);
  let target;
  try {
    target = await resolveSafeTarget(req.url, req.policy);
  } catch (err) {
    const message = err instanceof UnsafeUrlError ? err.message : 'Target validation failed';
    return {
      ok: false,
      status: null,
      durationMs: elapsed(),
      responseHeaders: null,
      responseBody: null,
      error: message,
      permanent: err instanceof UnsafeUrlError,
      retryAfterSeconds: null,
    };
  }
  const { url, address, family } = target;
  const isHttps = url.protocol === 'https:';
  const transport = isHttps ? https : http;

  return new Promise<DeliveryResult>((resolve) => {
    let settled = false;
    const finish = (r: DeliveryResult) => {
      if (!settled) {
        settled = true;
        resolve(r);
      }
    };
    const request = transport.request(
      {
        protocol: url.protocol,
        hostname: url.hostname,
        port: url.port || (isHttps ? 443 : 80),
        path: `${url.pathname}${url.search}`,
        method: 'POST',
        headers: {
          ...req.headers,
          'content-type': 'application/json',
          'content-length': Buffer.byteLength(req.body),
          'user-agent': 'NEXUS-Webhooks/1.0',
        },
        // Pin to the validated address; never re-resolve.
        lookup: (_host, _opts, cb) => cb(null, address, family),
        ...(isHttps ? { servername: url.hostname } : {}),
        timeout: req.timeoutMs,
        agent: false,
      },
      (res) => {
        const chunks: Buffer[] = [];
        let size = 0;
        res.on('data', (chunk: Buffer) => {
          size += chunk.length;
          if (size <= MAX_RESPONSE_BYTES) chunks.push(chunk);
          else res.destroy();
        });
        const done = () => {
          const status = res.statusCode ?? 0;
          const headers: Record<string, string> = {};
          for (const h of KEPT_RESPONSE_HEADERS) {
            const v = res.headers[h];
            if (typeof v === 'string') headers[h] = v.slice(0, 200);
          }
          const body = redactSecrets(
            Buffer.concat(chunks).toString('utf8').slice(0, STORED_BODY_BYTES),
          );
          const ok = status >= 200 && status < 300;
          const retryAfter = Number(res.headers['retry-after']);
          finish({
            ok,
            status,
            durationMs: elapsed(),
            responseHeaders: headers,
            responseBody: body || null,
            error: ok
              ? null
              : status >= 300 && status < 400
                ? `Redirects are not followed (HTTP ${status})`
                : `HTTP ${status}`,
            permanent: !ok && status >= 400 && status < 500 && status !== 408 && status !== 429,
            retryAfterSeconds:
              Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter, 3600) : null,
          });
        };
        res.on('end', done);
        res.on('close', done);
        res.on('error', done);
      },
    );
    request.on('timeout', () => {
      request.destroy(new Error(`Timed out after ${req.timeoutMs}ms`));
    });
    request.on('error', (err) => {
      finish({
        ok: false,
        status: null,
        durationMs: elapsed(),
        responseHeaders: null,
        responseBody: null,
        error: err.message.slice(0, 500),
        permanent: false,
        retryAfterSeconds: null,
      });
    });
    request.end(req.body);
  });
}

/**
 * Exponential backoff with jitter: ~10s, 1m, 5m, 15m, 1h, 3h, 6h, 12h.
 * `attempt` is the number of attempts already made (1-based).
 */
export function nextRetryDelayMs(attempt: number, random: () => number = Math.random): number {
  const schedule = [10, 60, 300, 900, 3600, 10_800, 21_600, 43_200];
  const base = (schedule[Math.min(attempt - 1, schedule.length - 1)] ?? 43_200) * 1000;
  const jitter = 0.8 + random() * 0.4;
  return Math.round(base * jitter);
}
