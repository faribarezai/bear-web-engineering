import Fastify, {
  type FastifyBaseLogger,
  type FastifyInstance,
  type RawReplyDefaultExpression,
  type RawRequestDefaultExpression,
  type RawServerDefault,
} from 'fastify';

import { CommentEventBus, type CommentStreamEvent } from './comment-events.js';

import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import argon2 from 'argon2';
import {
  hasZodFastifySchemaValidationErrors,
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { assertCanDeleteComment, requireAuth } from './authz.js';
import { sendWithETag } from './cache.js';
import {
  BearIdParamsSchema,
  BearSchema,
  BearsResponseSchema,
  CommentIdParamsSchema,
  CommentSchema,
  CommentsResponseSchema,
  CreateCommentSchema,
  HealthResponseSchema,
  LoginUserSchema,
  ProblemDetailsSchema,
  RegisterUserSchema,
  UserSchema,
  type User,
  type Bear,
} from './schema.js';
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  ProblemError,
  ServiceUnavailableError,
  UnauthorizedError,
  ForbiddenError,
  type ValidationIssue,
} from './errors.js';
import type {
  BearRepository,
  CommentRepository,
  SessionRepository,
  UserRepository,
} from './repo/types.js';
import { TtlLruCache } from './server-cache.js';
import {
  getNormalizedBears,
  getWikipediaCacheStats,
  invalidateWikipediaCache,
} from './wikipedia.js';

const SESSION_COOKIE_NAME = 'sid';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const isProduction = process.env.NODE_ENV === 'production';

const PUBLIC_BEARS_CACHE_CONTROL =
  'public, max-age=60, stale-while-revalidate=300';
const PRIVATE_COMMENTS_CACHE_CONTROL = 'private, no-cache';
const NO_STORE_CACHE_CONTROL = 'private, no-store';

const pkg = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf-8')
) as { version: string };

interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail: string;
  instance: string;
  requestId: string;
  errors?: ValidationIssue[];
}

export interface AppDependencies {
  bearRepo: BearRepository;
  commentRepo: CommentRepository;
  userRepo: UserRepository;
  sessionRepo: SessionRepository;
  checkReady: () => Promise<boolean>;
  corsOrigins?: string;
}

declare module 'fastify' {
  interface FastifyInstance {
    bearRepo: BearRepository;
    commentRepo: CommentRepository;
    userRepo: UserRepository;
    sessionRepo: SessionRepository;
  }
  interface FastifyRequest {
    currentUser?: User;
  }
}

export type AppInstance = FastifyInstance<
  RawServerDefault,
  RawRequestDefaultExpression,
  RawReplyDefaultExpression,
  FastifyBaseLogger,
  ZodTypeProvider
>;

export async function buildApp(deps: AppDependencies): Promise<AppInstance> {
  // in-process caches 60 sec
  const bearListCache = new TtlLruCache<string, Bear[]>(64, 60_000);
  const bearByIdCache = new TtlLruCache<string, Bear | null>(64, 60_000);
  const commentBus = new CommentEventBus();

  const allowedOrigins = (deps.corsOrigins ?? 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);

  const app = Fastify({
    logger: true,
    requestIdHeader: 'x-request-id',
    requestIdLogLabel: 'requestId',
    genReqId: (req) => {
      const incoming = req.headers['x-request-id'];
      if (typeof incoming === 'string' && incoming.trim().length > 0) {
        return incoming.trim();
      }
      return randomUUID();
    },
  }).withTypeProvider<ZodTypeProvider>();

  // Repositories als Fastify-Decorators injizieren
  app.decorate('bearRepo', deps.bearRepo);
  app.decorate('commentRepo', deps.commentRepo);
  app.decorate('userRepo', deps.userRepo);
  app.decorate('sessionRepo', deps.sessionRepo);

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  // Cookies & Session-Auflösung für jeden Request
  await app.register(cookie);

  app.addHook('onRequest', async (request) => {
    const sessionId = request.cookies[SESSION_COOKIE_NAME];
    if (typeof sessionId !== 'string' || sessionId.length === 0) return;

    const session = await app.sessionRepo.findById(sessionId);
    if (session === undefined) return;

    if (session.expiresAt.getTime() <= Date.now()) {
      await app.sessionRepo.deleteById(session.id);
      return;
    }

    const userRecord = await app.userRepo.findById(session.userId);
    if (userRecord === undefined) {
      await app.sessionRepo.deleteById(session.id);
      return;
    }

    const { passwordHash: _ignored, ...publicUser } = userRecord;
    request.currentUser = publicUser;
  });

  // 1. CORS mit strikter Allow-List aus Umgebungsvariable
  await app.register(cors, {
    origin: (origin, callback) => {
      if (origin === undefined) {
        callback(null, true);
        return;
      }
      if (allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'x-request-id',
      'If-None-Match',
      'Last-Event-ID',
    ],
    exposedHeaders: ['Location', 'x-request-id', 'ETag', 'Cache-Control'],
  });

  // 2. OpenAPI 3.1 aus Zod-Schemas generieren
  await app.register(swagger, {
    openapi: {
      openapi: '3.1.0',
      info: {
        title: 'Wildlife & Ursids API',
        description:
          'BFF for Wikipedia bear species and RESTful comments API with RFC 9457 Problem Details.',
        version: pkg.version,
      },
      servers: [
        { url: '/api', description: 'Via Frontend Dev/Preview Proxy' },
        { url: 'http://localhost:3000', description: 'Direct API Server' },
      ],
    },
    transform: jsonSchemaTransform,
  });

  // Swagger UI unter /docs (über Vite-Proxy erreichbar als /api/docs)
  await app.register(swaggerUi, {
    routePrefix: '/docs',
  });

  // x-request-id und Sicherheits-Cache-Default in Responses setzen
  app.addHook('onSend', async (request, reply, payload) => {
    void reply.header('x-request-id', request.id);

    // Authentifizierte oder mutierende Requests niemals in Shared Caches speichern
    if (
      request.currentUser !== undefined &&
      !reply.hasHeader('Cache-Control')
    ) {
      void reply.header('Cache-Control', NO_STORE_CACHE_CONTROL);
      void reply.header('Vary', 'Cookie');
    }

    return payload;
  });

  // Zentraler RFC 9457 Error-Handler
  app.setErrorHandler(async (error, request, reply) => {
    const instance = `${request.url}#${request.id}`;

    // 1. Eigene typisierte ProblemErrors (400, 401, 403, 404, 409, 502, 503, 504)
    if (error instanceof ProblemError) {
      if (error.status >= 500) {
        request.log.error({ err: error }, error.detail);
      } else {
        request.log.warn({ status: error.status }, error.detail);
      }

      const problem: ProblemDetails = {
        type: error.type,
        title: error.title,
        status: error.status,
        detail: error.detail,
        instance,
        requestId: request.id,
        ...(error.errors !== undefined ? { errors: error.errors } : {}),
      };

      return await reply
        .code(error.status)
        .type('application/problem+json')
        .send(problem);
    }

    // 2. Zod-Validierungsfehler aus Fastify-Schema -> 400 mit errors-Array
    if (hasZodFastifySchemaValidationErrors(error)) {
      const issues: ValidationIssue[] = error.validation.map((issue) => {
        const cleanPath = issue.instancePath
          .replace(/^\//, '')
          .replace(/\//g, '.');
        return {
          field: cleanPath.length > 0 ? cleanPath : 'body',
          message: issue.message ?? 'Invalid input.',
        };
      });

      request.log.warn({ issues }, 'Request schema validation failed');

      const problem: ProblemDetails = {
        type: 'https://example.org/problems/bad-request',
        title: 'Bad Request',
        status: 400,
        detail: 'Invalid request input.',
        instance,
        requestId: request.id,
        errors: issues,
      };

      return await reply
        .code(400)
        .type('application/problem+json')
        .send(problem);
    }

    // 3. Fastify JSON-Parsing / Media-Type Fehler -> 400
    const fastifyErr = error as { statusCode?: number; message?: string };
    if (
      typeof fastifyErr.statusCode === 'number' &&
      fastifyErr.statusCode >= 400 &&
      fastifyErr.statusCode < 500
    ) {
      const detail =
        fastifyErr.statusCode === 415
          ? 'Content-Type must be application/json.'
          : 'Malformed JSON request body.';

      request.log.warn({ err: error }, detail);

      const problem: ProblemDetails = {
        type: 'https://example.org/problems/bad-request',
        title: 'Bad Request',
        status: 400,
        detail,
        instance,
        requestId: request.id,
        errors: [{ field: 'body', message: detail }],
      };

      return await reply
        .code(400)
        .type('application/problem+json')
        .send(problem);
    }

    // 4. Unerwartete Fehler -> 500 ohne Stacktrace oder Interna
    request.log.error({ err: error }, 'Unhandled internal server error');

    const internalProblem: ProblemDetails = {
      type: 'https://example.org/problems/internal-server-error',
      title: 'Internal Server Error',
      status: 500,
      detail: 'An unexpected internal error occurred.',
      instance,
      requestId: request.id,
    };

    return await reply
      .code(500)
      .type('application/problem+json')
      .send(internalProblem);
  });

  app.setNotFoundHandler(async (request, reply) => {
    const detail = `Route ${request.method} ${request.url} not found.`;
    request.log.warn({ status: 404 }, detail);

    const problem: ProblemDetails = {
      type: 'https://example.org/problems/not-found',
      title: 'Not Found',
      status: 404,
      detail,
      instance: `${request.url}#${request.id}`,
      requestId: request.id,
    };

    return await reply.code(404).type('application/problem+json').send(problem);
  });

  // --- Routen mit OpenAPI-Schemas (nur über Repository-Interfaces!) ---

  app.get(
    '/health',
    {
      schema: {
        summary: 'Liveness check',
        tags: ['System'],
        response: {
          200: HealthResponseSchema,
        },
      },
    },
    async () => ({
      status: 'ok',
      version: pkg.version,
      uptime: process.uptime(),
    })
  );

  app.get(
    '/health/ready',
    {
      schema: {
        summary: 'Readiness check (verifies database connection)',
        tags: ['System'],
        response: {
          200: z.object({ status: z.literal('ready') }),
          503: ProblemDetailsSchema,
        },
      },
    },
    async () => {
      const ready = await deps.checkReady();
      if (!ready) {
        throw new ServiceUnavailableError('Database is not reachable.');
      }
      return { status: 'ready' as const };
    }
  );

  app.get(
    '/debug/boom',
    {
      schema: {
        summary: 'Provoke an internal server error (500 demo)',
        tags: ['System'],
        response: {
          500: ProblemDetailsSchema,
        },
      },
    },
    async () => {
      throw new Error(
        'SECRET_DB_PASSWORD=supersecret; internal crash at line 42'
      );
    }
  );

  app.get(
    '/bears',
    {
      schema: {
        summary: 'List all bears',
        tags: ['Bears'],
        response: {
          200: BearsResponseSchema,
          304: z.null().describe('Not Modified'),
        },
      },
    },
    async (request, reply) => {
      const bears = await bearListCache.getOrLoad(
        'bears:all',
        async () => await app.bearRepo.findAll()
      ); // app.bearRepo.findAll();
      return await sendWithETag(
        request,
        reply,
        bears,
        PUBLIC_BEARS_CACHE_CONTROL
      );
    }
  );

  app.get(
    '/bears/:id',
    {
      schema: {
        summary: 'Get a single bear by slug ID',
        tags: ['Bears'],
        params: BearIdParamsSchema,
        response: {
          200: BearSchema,
          304: z.null().describe('Not Modified'),
          404: ProblemDetailsSchema,
        },
      },
    },
    async (request, reply) => {
      const bear = await bearByIdCache.getOrLoad(
        `bear:${request.params.id}`,
        async () => (await app.bearRepo.findById(request.params.id)) ?? null
      );

      if (bear === undefined) {
        throw new NotFoundError(
          `Bear with id '${request.params.id}' not found.`
        );
      }

      return await sendWithETag(
        request,
        reply,
        bear,
        PUBLIC_BEARS_CACHE_CONTROL
      );
    }
  );

  app.get(
    '/bears/:id/comments',
    {
      schema: {
        summary: 'List all comments for a bear',
        tags: ['Comments'],
        params: BearIdParamsSchema,
        response: {
          200: CommentsResponseSchema,
          304: z.null().describe('Not Modified'),
          404: ProblemDetailsSchema,
        },
      },
    },
    async (request, reply) => {
      const bear = await app.bearRepo.findById(request.params.id);

      if (bear === undefined) {
        throw new NotFoundError(
          `Bear with id '${request.params.id}' not found.`
        );
      }

      const comments = await app.commentRepo.findByBearId(request.params.id);
      return await sendWithETag(
        request,
        reply,
        comments,
        PRIVATE_COMMENTS_CACHE_CONTROL
      );
    }
  );

  // SSE-Route
  app.get(
    '/bears/:id/comments/stream',
    {
      schema: {
        summary:
          'Stream live comment updates for a bear via Server-Sent Events',
        tags: ['Comments'],
        params: BearIdParamsSchema,
      },
    },
    async (request, reply) => {
      const bearId = request.params.id;
      const bear = await app.bearRepo.findById(bearId);

      if (bear === undefined) {
        throw new NotFoundError(`Bear with id '${bearId}' not found.`);
      }

      const origin = request.headers.origin;
      if (typeof origin === 'string' && allowedOrigins.includes(origin)) {
        reply.raw.setHeader('Access-Control-Allow-Origin', origin);
        reply.raw.setHeader('Access-Control-Allow-Credentials', 'true');
      }

      reply.raw.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
        'x-request-id': request.id,
      });

      const writeSseFrame = (frame: string): boolean => {
        if (reply.raw.destroyed || reply.raw.writableEnded) {
          return false;
        }
        // Backpressure guard for slow consumers
        if (reply.raw.writableNeedDrain) {
          request.log.warn(
            { bearId },
            'Closing SSE connection for slow consumer (backpressure)'
          );
          cleanup();
          reply.raw.end();
          return false;
        }
        reply.raw.write(frame);
        return true;
      };

      const sendEvent = (event: CommentStreamEvent): void => {
        const frame = `id: ${event.id.toString()}\nevent: ${event.type}\ndata: ${JSON.stringify(event.data)}\n\n`;
        writeSseFrame(frame);
      };

      const lastEventIdHeader = request.headers['last-event-id'];
      const rawLastId = Array.isArray(lastEventIdHeader)
        ? lastEventIdHeader[0]
        : lastEventIdHeader;
      const parsedLastId =
        typeof rawLastId === 'string' && /^\d+$/.test(rawLastId.trim())
          ? Number.parseInt(rawLastId.trim(), 10)
          : undefined;

      // Initial comment frame opens stream immediately
      writeSseFrame(': connected\n\n');

      // Always send current DB snapshot on (re-)connect so clients catch up
      // reliably even after an API restart when no prior event ID existed
      const currentComments = await app.commentRepo.findByBearId(bearId);
      const syncId = commentBus.getLatestEventId();
      writeSseFrame(
        `id: ${syncId.toString()}\nevent: comments.sync\ndata: ${JSON.stringify({ comments: currentComments })}\n\n`
      );

      if (parsedLastId !== undefined) {
        const replay = commentBus.getReplay(bearId, parsedLastId);
        if (!replay.needsFullSync) {
          for (const missedEvent of replay.events) {
            sendEvent(missedEvent);
          }
        }
      }

      const unsubscribe = commentBus.subscribe(bearId, sendEvent);

      const heartbeatTimer = setInterval(() => {
        writeSseFrame(': heartbeat\n\n');
      }, 15_000);

      let cleanedUp = false;
      const cleanup = (): void => {
        if (cleanedUp) return;
        cleanedUp = true;
        clearInterval(heartbeatTimer);
        unsubscribe();
      };

      request.raw.on('close', cleanup);
      request.raw.on('error', cleanup);

      return await reply;
    }
  );

  app.post(
    '/bears/:id/comments',
    {
      schema: {
        summary: 'Create a new comment for a bear',
        tags: ['Comments'],
        params: BearIdParamsSchema,
        body: CreateCommentSchema,
        response: {
          201: CommentSchema,
          400: ProblemDetailsSchema,
          401: ProblemDetailsSchema,
          404: ProblemDetailsSchema,
        },
      },
    },
    async (request, reply) => {
      const user = requireAuth(request.currentUser);

      const parsedBody = CreateCommentSchema.safeParse(request.body);
      if (!parsedBody.success) {
        const issues: ValidationIssue[] = parsedBody.error.issues.map(
          (issue) => {
            const path = issue.path.join('.');
            return {
              field: path.length > 0 ? path : 'body',
              message: issue.message,
            };
          }
        );
        throw new BadRequestError('Invalid comment input.', issues);
      }

      const bear = await app.bearRepo.findById(request.params.id);

      if (bear === undefined) {
        throw new NotFoundError(
          `Bear with id '${request.params.id}' not found.`
        );
      }

      const comment = await app.commentRepo.create(
        request.params.id,
        parsedBody.data,
        user.id
      );

      commentBus.publishCreated(request.params.id, comment);

      void reply.header('Cache-Control', NO_STORE_CACHE_CONTROL);

      return await reply
        .code(201)
        .header('Location', `/api/comments/${comment.id}`)
        .send(comment);
    }
  );

  app.post(
    '/bears/refresh',
    {
      schema: {
        summary: 'Refresh bears from Wikipedia and invalidate server caches',
        tags: ['Bears'],
        response: {
          200: z.object({ refreshed: z.number().int().nonnegative() }),
          401: ProblemDetailsSchema,
          403: ProblemDetailsSchema,
        },
      },
    },
    async (request, reply) => {
      const user = requireAuth(request.currentUser);
      if (user.role !== 'moderator') {
        throw new ForbiddenError('Only moderators can refresh bear data.');
      }

      invalidateWikipediaCache();
      const freshBears = await getNormalizedBears();
      await app.bearRepo.upsertMany(freshBears);

      bearListCache.invalidateAll();
      bearByIdCache.invalidateAll();

      void reply.header('Cache-Control', NO_STORE_CACHE_CONTROL);
      return { refreshed: freshBears.length };
    }
  );

  app.post(
    '/bears/cache/invalidate',
    {
      schema: {
        summary:
          'Invalidate in-process bear and upstream caches (used by seed)',
        tags: ['System'],
        response: {
          204: z.null().describe('Cache invalidated'),
        },
      },
    },
    async (_request, reply) => {
      invalidateWikipediaCache();
      bearListCache.invalidateAll();
      bearByIdCache.invalidateAll();
      void reply.header('Cache-Control', NO_STORE_CACHE_CONTROL);
      return await reply.code(204).send(null);
    }
  );

  app.get(
    '/metrics',
    {
      schema: {
        summary: 'Server-side cache hit, miss, and upstream call counters',
        tags: ['System'],
        response: {
          200: z.object({
            bears: z.object({
              hits: z.number(),
              misses: z.number(),
              upstreamCalls: z.number(),
              invalidations: z.number(),
              size: z.number(),
              maxSize: z.number(),
              ttlMs: z.number(),
            }),
            bearById: z.object({
              hits: z.number(),
              misses: z.number(),
              upstreamCalls: z.number(),
              invalidations: z.number(),
              size: z.number(),
              maxSize: z.number(),
              ttlMs: z.number(),
            }),
            wikipedia: z.object({
              hits: z.number(),
              misses: z.number(),
              upstreamCalls: z.number(),
              invalidations: z.number(),
              size: z.number(),
              maxSize: z.number(),
              ttlMs: z.number(),
            }),
          }),
        },
      },
    },
    async (_request, reply) => {
      void reply.header('Cache-Control', NO_STORE_CACHE_CONTROL);
      return {
        bears: bearListCache.getStats(),
        bearById: bearByIdCache.getStats(),
        wikipedia: getWikipediaCacheStats(),
      };
    }
  );

  app.post(
    '/auth/register',
    {
      schema: {
        summary: 'Register a new user account',
        tags: ['Auth'],
        body: RegisterUserSchema,
        response: {
          201: UserSchema,
          400: ProblemDetailsSchema,
          409: ProblemDetailsSchema,
        },
      },
    },
    async (request, reply) => {
      const { email, password } = request.body;

      const existing = await app.userRepo.findByEmail(email);
      if (existing !== undefined) {
        throw new ConflictError(`A user with email '${email}' already exists.`);
      }

      const passwordHash = await argon2.hash(password, {
        type: argon2.argon2id,
      });

      const user = await app.userRepo.create({
        email,
        passwordHash,
      });

      void reply.header('Cache-Control', NO_STORE_CACHE_CONTROL);

      return await reply
        .code(201)
        .header('Location', `/api/users/${user.id}`)
        .send(user);
    }
  );

  app.post(
    '/auth/login',
    {
      schema: {
        summary: 'Log in with email and password',
        tags: ['Auth'],
        body: LoginUserSchema,
        response: {
          200: UserSchema,
          400: ProblemDetailsSchema,
          401: ProblemDetailsSchema,
        },
      },
    },
    async (request, reply) => {
      const { email, password } = request.body;

      const userRecord = await app.userRepo.findByEmail(email);
      if (userRecord === undefined) {
        throw new UnauthorizedError('Invalid email or password.');
      }

      const validPassword = await argon2.verify(
        userRecord.passwordHash,
        password
      );
      if (!validPassword) {
        throw new UnauthorizedError('Invalid email or password.');
      }

      const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
      const session = await app.sessionRepo.create(userRecord.id, expiresAt);

      void reply.setCookie(SESSION_COOKIE_NAME, session.id, {
        httpOnly: true,
        secure: isProduction,
        sameSite: 'lax',
        path: '/',
        expires: expiresAt,
      });

      void reply.header('Cache-Control', NO_STORE_CACHE_CONTROL);

      const { passwordHash: _ignored, ...publicUser } = userRecord;
      return await reply.code(200).send(publicUser);
    }
  );

  app.post(
    '/auth/logout',
    {
      schema: {
        summary: 'Log out and invalidate current session',
        tags: ['Auth'],
        response: {
          204: z.null().describe('Logged out'),
        },
      },
    },
    async (request, reply) => {
      const sessionId = request.cookies[SESSION_COOKIE_NAME];
      if (typeof sessionId === 'string' && sessionId.length > 0) {
        await app.sessionRepo.deleteById(sessionId);
      }

      void reply.clearCookie(SESSION_COOKIE_NAME, {
        httpOnly: true,
        secure: isProduction,
        sameSite: 'lax',
        path: '/',
      });

      void reply.header('Cache-Control', NO_STORE_CACHE_CONTROL);

      return await reply.code(204).send(null);
    }
  );

  app.get(
    '/auth/me',
    {
      schema: {
        summary: 'Get currently authenticated user',
        tags: ['Auth'],
        response: {
          200: UserSchema,
          401: ProblemDetailsSchema,
        },
      },
    },
    async (request, reply) => {
      void reply.header('Cache-Control', NO_STORE_CACHE_CONTROL);
      void reply.header('Vary', 'Cookie');

      if (request.currentUser === undefined) {
        throw new UnauthorizedError('Authentication required.');
      }
      return request.currentUser;
    }
  );

  app.delete(
    '/comments/:commentId',
    {
      schema: {
        summary: 'Delete a comment by UUID',
        tags: ['Comments'],
        params: CommentIdParamsSchema,
        response: {
          204: z.null().describe('Comment deleted'),
          401: ProblemDetailsSchema,
          403: ProblemDetailsSchema,
          404: ProblemDetailsSchema,
        },
      },
    },
    async (request, reply) => {
      const existing = await app.commentRepo.findById(request.params.commentId);
      if (existing === undefined) {
        throw new NotFoundError(
          `Comment with id '${request.params.commentId}' not found.`
        );
      }

      assertCanDeleteComment(request.currentUser, existing);

      await app.commentRepo.deleteById(request.params.commentId);
      commentBus.publishDeleted(existing.bearId, existing.id);
      void reply.header('Cache-Control', NO_STORE_CACHE_CONTROL);
      return await reply.code(204).send(null);
    }
  );

  return app;
}
