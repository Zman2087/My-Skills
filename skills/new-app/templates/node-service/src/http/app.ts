import { randomUUID } from 'node:crypto';
import Fastify, {
  LogController,
  type FastifyBaseLogger,
  type FastifyError,
  type FastifyInstance,
} from 'fastify';
import { NotFoundError, ValidationError } from '../notes/domain.ts';
import type { NotesService } from '../notes/service.ts';
import { problem, sendProblem } from './problem.ts';
import { notesRoutes } from './notes-routes.ts';

export const BODY_LIMIT_BYTES = 1024 * 1024;
const REQUEST_ID = /^[A-Za-z0-9._:-]{1,128}$/;

export interface AppDeps {
  service: NotesService;
  /** Resolves when dependencies (the database) are reachable; rejects otherwise. */
  ready: () => Promise<void>;
  version: string;
  commit: string;
  logger: FastifyBaseLogger;
}

/** Builds the HTTP app. No listening, no globals: main.ts wires the real dependencies, tests pass fakes. */
export function buildApp(deps: AppDeps): FastifyInstance {
  const app = Fastify({
    loggerInstance: deps.logger,
    // One access-log line per request (written in onResponse below), with the contract's request_id label.
    logController: new LogController({
      disableRequestLogging: true,
      requestIdLogLabel: 'request_id',
    }),
    // Accept a well-formed X-Request-ID, otherwise generate one (never log attacker-controlled junk).
    genReqId: (req) => {
      const header = req.headers['x-request-id'];
      return typeof header === 'string' && REQUEST_ID.test(header) ? header : randomUUID();
    },
    bodyLimit: BODY_LIMIT_BYTES,
    // Timeouts: whole request 15s, headers 5s (set below), socket inactivity 15s, keep-alive idle 60s.
    requestTimeout: 15_000,
    connectionTimeout: 15_000,
    keepAliveTimeout: 60_000,
    return503OnClosing: true,
  });
  app.server.headersTimeout = 5_000;

  // Access log: one JSON line per request.
  app.addHook('onResponse', (request, reply, done) => {
    request.log.info(
      {
        method: request.method,
        path: request.url.split('?')[0],
        status: reply.statusCode,
        duration_ms: Math.round(reply.elapsedTime * 100) / 100,
      },
      'request completed',
    );
    done();
  });

  // Security headers and the request id, on every response including errors and 404s.
  app.addHook('onSend', (request, reply, payload, done) => {
    void reply.headers({
      'x-request-id': request.id,
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'no-referrer',
      'cache-control': 'no-store',
    });
    done(null, payload);
  });

  app.setErrorHandler((error: FastifyError, request, reply) => {
    if (error instanceof ValidationError) {
      return sendProblem(
        reply,
        problem(request, 422, 'The request contains invalid fields.', {
          slug: 'validation-error',
          errors: error.errors,
        }),
      );
    }
    if (error instanceof NotFoundError) {
      return sendProblem(
        reply,
        problem(request, 404, 'The note does not exist.', { slug: 'not-found' }),
      );
    }
    const status = error.statusCode ?? 500;
    if (status >= 400 && status < 500) {
      // Framework client errors (malformed JSON, body too large, unsupported media type...).
      const detail =
        status === 400
          ? 'The request body is malformed.'
          : status === 413
            ? `The request body exceeds ${BODY_LIMIT_BYTES} bytes.`
            : 'The request could not be processed.';
      return sendProblem(reply, problem(request, status, detail));
    }
    // Unexpected: log with the request id, tell the client nothing internal.
    request.log.error({ err: error }, 'unhandled error');
    return sendProblem(reply, problem(request, 500, 'An unexpected error occurred.'));
  });

  app.setNotFoundHandler((request, reply) =>
    sendProblem(reply, problem(request, 404, 'No route matches this request.')),
  );

  app.get('/healthz', () => ({ status: 'ok' }));

  app.get('/readyz', async (request, reply) => {
    try {
      await deps.ready();
      return { status: 'ok' };
    } catch (err) {
      request.log.warn({ err }, 'readiness check failed');
      return sendProblem(
        reply,
        problem(request, 503, 'A dependency is unavailable.', { slug: 'not-ready' }),
      );
    }
  });

  app.get('/version', () => ({ version: deps.version, commit: deps.commit }));

  void app.register(notesRoutes(deps.service), { prefix: '/v1' });
  return app;
}
