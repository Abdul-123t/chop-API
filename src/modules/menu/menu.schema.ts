import { z } from 'zod';
import { MARKETPLACE_FOOD_TYPES } from '@/config/catalog';
import { menuOptionsSchema } from '@/modules/menu/menu.options';

const name = (max: number, label: string) => z.string().trim().min(1, `${label} is required.`).max(max);

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => (value === undefined ? undefined : value || null));

export const menuIdSchema = z.string().trim().min(1).max(64);

export const categoryCreateSchema = z.object({
  name: name(60, 'Category name'),
});

export const categoryUpdateSchema = z
  .object({
    name: name(60, 'Category name'),
    position: z.number().int().min(0).max(10_000),
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Nothing to update.');

const itemFields = z.object({
  name: name(80, 'Item name'),
  description: optionalText(300),
  price: z.number().int('Use whole naira amounts.').min(0, 'Price cannot be negative.').max(1_000_000),
  categoryId: z.string().trim().min(1).max(64).nullable(),
  available: z.boolean(),
  position: z.number().int().min(0).max(10_000),
  imageUrl: z.url().max(500).nullable(),
  foodType: z.enum(MARKETPLACE_FOOD_TYPES, 'Choose a CHOP food type.').nullable(),
  options: menuOptionsSchema,
  servingInfo: z.string().trim().max(120).nullable(),
});

export const itemCreateSchema = itemFields.partial({
  description: true,
  categoryId: true,
  available: true,
  position: true,
  imageUrl: true,
  foodType: true,
  options: true,
  servingInfo: true,
});

export const itemUpdateSchema = itemFields
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Nothing to update.');

export type ItemCreate = z.infer<typeof itemCreateSchema>;

export type ItemUpdate = z.infer<typeof itemUpdateSchema>;
