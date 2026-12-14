import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import type { Customer, SupportTicket } from '@/generated/prisma/client';
import { getDb } from '@/lib/db/client';
import { getAdminRecipients, getEmailSender } from '@/lib/email/sender';
import { adminSignupEmail } from '@/lib/email/templates/adminSignup';
import { renderLayout } from '@/lib/email/templates/layout';
import { heading, textToHtml } from '@/lib/email/templates/text';
import { NotFoundError } from '@/lib/errors';
import { adminUrl } from '@/lib/links';
import { publishAdminEvent } from '@/lib/realtime/publish';
import { createRateLimiter } from '@/lib/security/rateLimit';
import { parseWith } from '@/lib/validation';

export const TICKET_CATEGORIES = ['order_issue', 'missing_item', 'late_delivery', 'quality', 'payment', 'account', 'vendor', 'other'] as const;

const createSchema = z.object({
  name: z.string().trim().min(2, 'Enter your name.').max(80),
  phone: z
    .string()
    .trim()
    .max(20)
    .refine((value) => value.replace(/\D/g, '').length >= 10, 'Enter a valid phone number.'),
  email: z
    .union([z.email('Enter a valid email address.').max(254), z.literal('')])
    .optional()
    .transform((value) => (value ? value.toLowerCase() : null)),
  category: z.enum(TICKET_CATEGORIES).default('other'),
  message: z.string().trim().min(10, 'Tell us a bit more (at least 10 characters).').max(2000),
  orderId: z.string().trim().max(64).optional(),
  website: z.string().max(200).optional(),
});

const updateSchema = z
  .object({
    status: z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']),
    resolution: z.string().trim().max(1000),
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Nothing to update.');

const idSchema = z.string().trim().min(1).max(64);
const limiter = createRateLimiter(60 * 60 * 1000, 8);

export interface TicketDto {
  id: string;
  code: string;
  name: string;
  phone: string;
  email: string;
  category: string;
  message: string;
  status: SupportTicket['status'];
  resolution: string;
  orderId: string;
  orderCode: string;
  vendorName: string;
  createdAt: string;
  updatedAt: string;
}

type TicketRow = SupportTicket & { order: { code: string } | null; vendor: { businessName: string } | null };
const INCLUDE = { order: { select: { code: true } }, vendor: { select: { businessName: true } } } as const;

function toDto(ticket: TicketRow): TicketDto {
  return {
    id: ticket.id,
    code: ticket.code,
    name: ticket.name,
    phone: ticket.phone,
    email: ticket.email ?? '',
    category: ticket.category,
    message: ticket.message,
    status: ticket.status,
    resolution: ticket.resolution ?? '',
    orderId: ticket.orderId ?? '',
    orderCode: ticket.order?.code ?? '',
    vendorName: ticket.vendor?.businessName ?? '',
    createdAt: ticket.createdAt.toISOString(),
    updatedAt: ticket.updatedAt.toISOString(),
  };
}

function newCode(): string {
  return `T-${randomBytes(3).toString('hex').toUpperCase()}`;
}

async function notifyAdmins(ticket: TicketRow): Promise<void> {
  const sender = getEmailSender();
  const admins = getAdminRecipients();
  if (!sender || admins.length === 0) return;
  try {
    await sender.send({
      to: admins,
      ...adminSignupEmail({
        title: `Support request ${ticket.code}: ${ticket.category.replace(/_/g, ' ')}`,
        rows: [
          ['From', ticket.name],
          ['Phone', ticket.phone],
          ['Email', ticket.email ?? ''],
          ['Order', ticket.order?.code ?? ''],
          ['Vendor', ticket.vendor?.businessName ?? ''],
          ['Message', ticket.message],
        ],
        adminUrl: adminUrl(),
      }),
    });
  } catch (error) {
    console.error('[support] Admin email failed.', error instanceof Error ? error.message : error);
  }
}

async function notifyCustomer(ticket: TicketRow): Promise<void> {
  const sender = getEmailSender();
  if (!sender || !ticket.email || !ticket.resolution) return;
  const subject = `Update on your CHOP request ${ticket.code}`;
  const text = `Hi ${ticket.name.split(/\s+/)[0]},\n\n${ticket.resolution}\n\nThe CHOP team`;
  try {
    await sender.send({ to: [ticket.email], subject, text, html: renderLayout({ preheader: subject, body: heading(subject) + textToHtml(text) }) });
  } catch (error) {
    console.error('[support] Customer email failed.', error instanceof Error ? error.message : error);
  }
}

export const supportService = {
  async create(input: unknown, clientIp: string, customer: Customer | null) {
    const data = parseWith(createSchema, input, 'Check your message.');
    if (data.website) return { ticket: null };
    limiter.enforce(clientIp);
    const order = data.orderId ? await getDb().order.findUnique({ where: { id: data.orderId }, select: { id: true, vendorId: true } }) : null;
    const ticket = await getDb().supportTicket.create({
      data: {
        code: newCode(),
        customerId: customer?.id ?? null,
        orderId: order?.id ?? null,
        vendorId: order?.vendorId ?? null,
        name: data.name,
        phone: data.phone,
        email: data.email ?? customer?.email ?? null,
        category: data.category,
        message: data.message,
      },
      include: INCLUDE,
    });
    await publishAdminEvent('tickets.changed', ticket.id);
    await notifyAdmins(ticket);
    return { ticket: toDto(ticket) };
  },

  async forCustomer(customer: Customer) {
    const tickets = await getDb().supportTicket.findMany({ where: { customerId: customer.id }, include: INCLUDE, orderBy: { createdAt: 'desc' } });
    return tickets.map(toDto);
  },

  async listForAdmin(status: string | null) {
    const filter = status && ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'].includes(status) ? { status: status as SupportTicket['status'] } : {};
    const tickets = await getDb().supportTicket.findMany({ where: filter, include: INCLUDE, orderBy: { createdAt: 'desc' }, take: 300 });
    return tickets.map(toDto);
  },

  async update(idInput: string, input: unknown) {
    const id = parseWith(idSchema, idInput, 'Ticket not found.');
    const data = parseWith(updateSchema, input);
    const existing = await getDb().supportTicket.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError('Ticket not found.');
    const ticket = await getDb().supportTicket.update({ where: { id }, data, include: INCLUDE });
    if (data.resolution && data.resolution !== existing.resolution) await notifyCustomer(ticket);
    await publishAdminEvent('tickets.changed', id);
    return toDto(ticket);
  },
};
