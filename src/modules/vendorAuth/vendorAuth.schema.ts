import { z } from 'zod';

const password = z
  .string()
  .min(8, 'Use at least 8 characters.')
  .max(200, 'Password is too long.')
  .refine((value) => value.trim().length >= 8, 'Use at least 8 characters.');

export const vendorLoginSchema = z.object({
  identifier: z.string().trim().min(3, 'Enter your email or WhatsApp number.').max(254),
  password: z.string().min(1, 'Password is required.').max(200),
});

export const vendorSetupSchema = z.object({
  token: z.string().trim().min(10, 'This link is not valid.').max(2000),
  password,
});

export const vendorSetupCheckSchema = z.object({
  token: z.string().trim().min(10, 'This link is not valid.').max(2000),
});

export const vendorForgotSchema = z.object({
  identifier: z.string().trim().min(3, 'Enter your email or WhatsApp number.').max(254),
});

export const vendorPasswordChangeSchema = z.object({
  currentPassword: z.string().min(1, 'Enter your current password.').max(200),
  newPassword: password,
});
