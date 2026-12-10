import { z } from 'zod';
import { ValidationError } from './domain.ts';
import type { Cursor } from './repository.ts';

const payload = z.strictObject({ t: z.iso.datetime(), id: z.uuid() });

/** Opaque, URL-safe cursor: base64url of {"t": created_at, "id": id}. */
export function encodeCursor(c: Cursor): string {
  return Buffer.from(JSON.stringify({ t: c.createdAt.toISOString(), id: c.id })).toString(
    'base64url',
  );
}

export function decodeCursor(raw: string): Cursor {
  let decoded: unknown;
  try {
    decoded = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
  } catch {
    decoded = undefined;
  }
  const parsed = payload.safeParse(decoded);
  if (!parsed.success)
    throw new ValidationError([{ field: 'cursor', message: 'is not a valid cursor' }]);
  return { createdAt: new Date(parsed.data.t), id: parsed.data.id };
}
