import type { Context } from 'hono';
import type { z } from 'zod';
import { UserError } from '../services/errors.ts';

export async function read<T extends z.ZodType>(c: Context, schema: T): Promise<z.infer<T>> {
  const r = schema.safeParse(await c.req.json().catch(() => null));
  if (!r.success) throw new UserError(r.error.issues[0]?.message ?? 'Dữ liệu chưa đúng');
  return r.data;
}
