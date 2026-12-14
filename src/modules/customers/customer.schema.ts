import { z } from 'zod';
import { MARKETPLACE_AREAS, MARKETPLACE_FOOD_TYPES } from '@/config/catalog';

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

const emailField = z.email('Enter a valid email address.').max(254).transform((value) => value.trim().toLowerCase());

export const USERNAME_PATTERN = /^[a-z0-9_]{3,20}$/;

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(USERNAME_PATTERN, 'Use 3–20 lowercase letters, numbers or underscores.');

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => value || null);

const blankable = <T extends z.ZodType>(schema: T) =>
  z.union([schema, z.literal('')]).optional().transform((value) => (value === '' || value === undefined ? null : value));

export const customerRegisterSchema = z
  .object({
    fullName: z.string().trim().max(80).optional(),
    email: blankable(emailField),
    phone: blankable(phone),
    password,
    preferredArea: z.enum(MARKETPLACE_AREAS).default('ijebu-ode'),
  })
  .superRefine((value, context) => {
    if (!value.email && !value.phone) {
      context.addIssue({ code: 'custom', path: ['email'], message: 'Enter your email or phone number.' });
    }
  });

export const customerLoginSchema = z.object({
  identifier: z.string().trim().min(3, 'Enter your email, phone number or username.').max(254),
  password: z.string().min(1, 'Password is required.').max(200),
});

export const customerForgotSchema = z.object({
  identifier: z.string().trim().min(3, 'Enter your email or phone number.').max(254),
});

export const customerResetSchema = z.object({
  token: z.string().trim().min(10, 'This link is not valid.').max(2000),
  password,
});

export const tokenSchema = z.object({
  token: z.string().trim().min(10, 'This link is not valid.').max(2000),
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
    displayName: z.string().trim().min(1).max(40),
    username: usernameSchema,
    email: z.union([emailField, z.literal('')]).transform((value) => value || null),
    phone: z.union([phone, z.literal('')]).transform((value) => value || null),
    preferredArea: z.enum(MARKETPLACE_AREAS),
    foodPreferences: z.array(z.enum(MARKETPLACE_FOOD_TYPES)).max(11),
    onboardingDone: z.boolean(),
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Nothing to update.');

export const customerPasswordSchema = z.object({
  currentPassword: z.string().max(200).optional(),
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
