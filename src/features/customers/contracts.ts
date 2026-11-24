import { z } from 'zod';

export const statuses = ['ACTIVE', 'PROSPECT', 'INACTIVE'] as const;
export const customerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  company: z.string().trim().min(1).max(100),
  status: z.enum(statuses),
});
export type CustomerInput = z.infer<typeof customerSchema>;
export const querySchema = z.object({
  q: z.string().trim().max(100).catch(''),
  status: z.enum(statuses).optional().catch(undefined),
  sort: z.enum(['asc', 'desc']).catch('asc'),
  page: z.coerce.number().int().min(1).max(10000).catch(1),
});
export const customerId = z.uuid();
export type CustomerQuery = z.infer<typeof querySchema>;
