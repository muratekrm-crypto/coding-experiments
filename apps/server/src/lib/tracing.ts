import { SpanStatusCode, trace, type Attributes } from '@opentelemetry/api';

/**
 * Tracing abstraction over the OpenTelemetry API. Without a registered SDK every span is a
 * no-op (near-zero cost). Production deployments register an SDK + OTLP exporter at process
 * start (see docs/operations.md#tracing) without code changes here.
 */
const tracer = trace.getTracer('nexus');

export async function withSpan<T>(
  name: string,
  attributes: Attributes,
  fn: () => Promise<T>,
): Promise<T> {
  return tracer.startActiveSpan(name, { attributes }, async (span) => {
    try {
      const result = await fn();
      span.setStatus({ code: SpanStatusCode.OK });
      return result;
    } catch (err) {
      span.recordException(err as Error);
      span.setStatus({ code: SpanStatusCode.ERROR });
      throw err;
    } finally {
      span.end();
    }
  });
}

export function currentTraceId(): string | undefined {
  const ctx = trace.getActiveSpan()?.spanContext();
  return ctx && ctx.traceId !== '00000000000000000000000000000000' ? ctx.traceId : undefined;
}
