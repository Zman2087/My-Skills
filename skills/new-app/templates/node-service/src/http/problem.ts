import { STATUS_CODES } from 'node:http';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { FieldError } from '../notes/domain.ts';

export const PROBLEM_TYPE_BASE = 'https://example.com/problems/';

/** RFC 9457 problem details. */
export interface Problem {
  type: string;
  title: string;
  status: number;
  detail: string;
  instance: string;
  errors?: readonly FieldError[];
}

export function problem(
  request: FastifyRequest,
  status: number,
  detail: string,
  options: { slug?: string; errors?: readonly FieldError[] } = {},
): Problem {
  return {
    type: options.slug ? PROBLEM_TYPE_BASE + options.slug : 'about:blank',
    // eslint-disable-next-line security/detect-object-injection -- numeric status chosen by our code, read-only lookup
    title: STATUS_CODES[status] ?? 'Error',
    status,
    detail,
    instance: request.url.split('?')[0] ?? '/',
    ...(options.errors ? { errors: options.errors } : {}),
  };
}

export function sendProblem(reply: FastifyReply, body: Problem): FastifyReply {
  return reply.code(body.status).type('application/problem+json').send(body);
}
