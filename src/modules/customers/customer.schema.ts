import { z } from 'zod';
import { MARKETPLACE_AREAS } from '@/config/catalog';

const password = z
  .string()
  .min(8, 'Use at least 8 characters.')
  .max(200, 'Password is too long.')
  .refine((value) => value.trim().length >= 8, 'Use at least 8 characters.');

const phone = z
  .string()
  .trim()
  .max(20)
  .refine((value) => /^\+?[\d\s-]{7,20}$/.test(value) && value.replace(/\D/g, '').length >= 10, 'Enter a valid phone number.');

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => value || null);

export const customerRegisterSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name.').max(80),
  email: z
    .union([z.email('Enter a valid email address.').max(254), z.literal('')])
    .optional()
    .transform((value) => (value ? value.trim().toLowerCase() : null)),
  phone,
  password,
  preferredArea: z.enum(MARKETPLACE_AREAS).default('ijebu-ode'),
});

export const customerLoginSchema = z.object({
  identifier: z.string().trim().min(3, 'Enter your phone number or email.').max(254),
  password: z.string().min(1, 'Password is required.').max(200),
});

export const customerForgotSchema = z.object({
  identifier: z.string().trim().min(3, 'Enter your phone number or email.').max(254),
});

export const customerResetSchema = z.object({
  token: z.string().trim().min(10, 'This link is not valid.').max(2000),
  password,
});

export const customerAddressSchema = z.object({
  label: z.string().trim().min(1, 'Give this address a label.').max(40),
  area: z.enum(MARKETPLACE_AREAS),
  street: z.string().trim().min(2, 'Enter the street or area.').max(160),
  building: optionalText(120),
  landmark: z.string().trim().min(2, 'Enter a landmark.').max(160),
  directions: optionalText(300),
  isDefault: z.boolean().default(false),
});

export const customerProfileSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Enter your full name.').max(80),
    email: z
      .union([z.email('Enter a valid email address.').max(254), z.literal('')])
      .transform((value) => (value ? value.trim().toLowerCase() : null)),
    phone,
    preferredArea: z.enum(MARKETPLACE_AREAS),
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Nothing to update.');

export const customerPasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Enter your current password.').max(200),
  newPassword: password,
});

const clearableText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => value || null);

export const customerAddressUpdateSchema = z
  .object({
    label: z.string().trim().min(1, 'Give this address a label.').max(40),
    area: z.enum(MARKETPLACE_AREAS),
    street: z.string().trim().min(2, 'Enter the street or area.').max(160),
    building: clearableText(120),
    landmark: z.string().trim().min(2, 'Enter a landmark.').max(160),
    directions: clearableText(300),
    isDefault: z.boolean(),
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Nothing to update.');

export const customerIdSchema = z.string().trim().min(1).max(64);
