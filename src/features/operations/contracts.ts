import { z } from 'zod';
import { customerSchema } from '../customers/contracts';

export const uuid = z.uuid();
export const orderStatuses = [
  'DRAFT',
  'CONFIRMED',
  'FULFILLED',
  'CANCELLED',
] as const;
export const dealStages = [
  'NEW',
  'QUALIFIED',
  'PROPOSAL',
  'WON',
  'LOST',
] as const;
export const eventKinds = [
  'CUSTOMER',
  'ORDER',
  'DEAL',
  'ACCOUNT',
  'WORKSPACE',
] as const;
export const roles = ['ADMIN', 'EDITOR', 'VIEWER'] as const;
export const orderStatus = z.enum(orderStatuses);
export const dealStage = z.enum(dealStages);
export const eventKind = z.enum(eventKinds);
export const accountRole = z.enum(roles);
export const nameField = z.string().trim().min(2).max(100);
export const emailField = customerSchema.shape.email;
export const passwordField = z.string().min(12).max(256);
export const revision = z.coerce.number().int().min(0).max(2147483646);
export const optionalPage = z.coerce.number().int().min(1).max(10000).catch(1);
export const textSearch = z.string().trim().max(100).catch('');

export function parseCents(value: string): bigint {
  const amount = value.trim();
  if (!/^\d{1,7}(?:\.\d{1,2})?$/.test(amount)) throw new Error('INVALID');
  const [dollars, cents = ''] = amount.split('.');
  return BigInt(dollars) * 100n + BigInt(cents.padEnd(2, '0'));
}

const priceField = z
  .string()
  .refine((value) => /^\d{1,7}(?:\.\d{1,2})?$/.test(value.trim()));
const description = z.string().trim().min(1).max(160);
export const lineSchema = z.object({
  description,
  quantity: z.coerce.number().int().min(1).max(1000),
  price: priceField,
});
export const orderForm = z.object({
  customerId: uuid,
  lines: z.array(lineSchema).min(1).max(12),
});
export const dealForm = z.object({
  customerId: uuid,
  title: nameField,
  value: priceField,
});
export const noteForm = z.string().trim().min(1).max(2000);
export const inviteForm = z.object({ email: emailField, role: accountRole });
export const redeemForm = z.object({
  token: z.string().regex(/^[a-f0-9]{64}$/),
  name: nameField,
  password: passwordField,
});

export type OrderInput = z.infer<typeof orderForm>;
export type DealInput = z.infer<typeof dealForm>;
export type OrderStatus = z.infer<typeof orderStatus>;
export type DealStage = z.infer<typeof dealStage>;
export type EventKind = z.infer<typeof eventKind>;

export const orderTransitions: Record<OrderStatus, readonly OrderStatus[]> = {
  DRAFT: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['FULFILLED', 'CANCELLED'],
  FULFILLED: [],
  CANCELLED: [],
};

export const dealTransitions: Record<DealStage, readonly DealStage[]> = {
  NEW: ['QUALIFIED', 'LOST'],
  QUALIFIED: ['PROPOSAL', 'LOST'],
  PROPOSAL: ['WON', 'LOST'],
  WON: [],
  LOST: [],
};
