import { z } from 'zod';
import { REASON_REQUIRED } from '@/modules/orders/order.status';

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => value || null);

export const orderIdSchema = z.string().trim().min(1).max(64);

export const createOrderSchema = z
  .object({
    customerName: z.string().trim().min(2, 'Enter your name.').max(80),
    customerPhone: z
      .string()
      .trim()
      .max(20)
      .refine((value) => /^\+?[\d\s-]{7,20}$/.test(value) && value.replace(/\D/g, '').length >= 10, 'Enter a valid WhatsApp number.'),
    customerEmail: z
      .union([z.email('Enter a valid email address.').max(254), z.literal('')])
      .optional()
      .transform((value) => (value ? value.trim().toLowerCase() : null)),
    fulfilment: z.enum(['DELIVERY', 'PICKUP'], 'Choose delivery or pickup.'),
    address: optionalText(200),
    note: optionalText(300),
    items: z
      .array(
        z.object({
          itemId: z.string().trim().min(1).max(64),
          quantity: z.number().int().min(1).max(50),
          options: z
            .array(
              z.object({
                optionId: z.string().trim().min(1).max(40),
                choiceIds: z.array(z.string().trim().min(1).max(40)).max(10),
              })
            )
            .max(10)
            .optional(),
        })
      )
      .min(1, 'Add at least one item.')
      .max(30, 'That is too many different items for one order.'),
    paymentMethod: z.enum(['PAY_ON_DELIVERY', 'ONLINE']).default('PAY_ON_DELIVERY'),
    deliveryArea: z.enum(['ijebu-ode', 'ijagun']).optional(),
    website: z.string().max(200).optional(),
  })
  .superRefine((value, context) => {
    if (value.fulfilment === 'DELIVERY' && (!value.address || value.address.length < 5)) {
      context.addIssue({ code: 'custom', path: ['address'], message: 'Enter your delivery address.' });
    }
  });

export type CreateOrderInput = z.infer<typeof createOrderSchema>;

export const statusUpdateSchema = z
  .object({
    status: z.enum(['ACCEPTED', 'READY', 'OUT_FOR_DELIVERY', 'COMPLETED', 'REJECTED', 'CANCELLED']),
    reason: optionalText(200),
    prepTimeMinutes: z.number().int().min(5).max(240).optional(),
  })
  .superRefine((value, context) => {
    if (REASON_REQUIRED.has(value.status) && !value.reason) {
      context.addIssue({ code: 'custom', path: ['reason'], message: 'Tell the customer why.' });
    }
  });

export const customerCancelSchema = z.object({ reason: optionalText(200) });

export const orderScopeSchema = z.enum(['active', 'history']).default('active');
