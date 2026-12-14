import { z } from 'zod';
import type { Payout, Vendor } from '@/generated/prisma/client';
import { getDb } from '@/lib/db/client';
import { NotFoundError, ValidationError } from '@/lib/errors';
import { publishAdminEvent, publishVendorEvent } from '@/lib/realtime/publish';
import { parseWith } from '@/lib/validation';
import { settingsService } from '@/modules/settings/settings.service';
import { vendorIdSchema } from '@/modules/vendors/vendor.schema';

const ELIGIBLE = { status: 'COMPLETED', paymentMethod: 'ONLINE', paymentStatus: 'PAID', payoutId: null } as const;
const createSchema = z.object({ vendorId: vendorIdSchema, note: z.string().trim().max(200).optional() });
const paySchema = z.object({ reference: z.string().trim().min(2, 'Enter the transfer reference.').max(80) });
const idSchema = z.string().trim().min(1).max(64);

export interface PayoutDto {
  id: string;
  vendorId: string;
  vendorName: string;
  orderCount: number;
  gross: number;
  commission: number;
  net: number;
  status: Payout['status'];
  reference: string;
  note: string;
  createdBy: string;
  paidAt: string;
  createdAt: string;
  bank: { bankName: string; accountNumber: string; accountName: string };
}

function toDto(payout: Payout & { vendor: Vendor }): PayoutDto {
  return {
    id: payout.id,
    vendorId: payout.vendorId,
    vendorName: payout.vendor.businessName,
    orderCount: payout.orderCount,
    gross: payout.gross,
    commission: payout.commission,
    net: payout.net,
    status: payout.status,
    reference: payout.reference ?? '',
    note: payout.note ?? '',
    createdBy: payout.createdBy,
    paidAt: payout.paidAt?.toISOString() ?? '',
    createdAt: payout.createdAt.toISOString(),
    bank: { bankName: payout.vendor.bankName ?? '', accountNumber: payout.vendor.accountNumber ?? '', accountName: payout.vendor.accountName ?? '' },
  };
}

function split(gross: number, commissionPercent: number) {
  const commission = Math.round((gross * commissionPercent) / 100);
  return { commission, net: gross - commission };
}

async function eligibleFor(vendorId: string) {
  const orders = await getDb().order.findMany({ where: { vendorId, ...ELIGIBLE }, select: { id: true, subtotal: true, deliveryFee: true } });
  const gross = orders.reduce((sum, order) => sum + order.subtotal + order.deliveryFee, 0);
  return { orders, gross };
}

export const payoutsService = {
  async summary() {
    const settings = await settingsService.get();
    const rows = await getDb().order.groupBy({ by: ['vendorId'], where: ELIGIBLE, _count: { _all: true }, _sum: { subtotal: true, deliveryFee: true } });
    const vendors = await getDb().vendor.findMany({ where: { id: { in: rows.map((row) => row.vendorId) } } });
    const byId = new Map(vendors.map((vendor) => [vendor.id, vendor]));
    const due = rows.map((row) => {
      const vendor = byId.get(row.vendorId);
      const gross = (row._sum.subtotal ?? 0) + (row._sum.deliveryFee ?? 0);
      return {
        vendorId: row.vendorId,
        vendorName: vendor?.businessName ?? 'Vendor',
        orderCount: row._count._all,
        gross,
        ...split(gross, settings.commissionPercent),
        bankReady: Boolean(vendor?.bankName && vendor.accountNumber && vendor.accountName),
      };
    });
    const payouts = await getDb().payout.findMany({ include: { vendor: true }, orderBy: { createdAt: 'desc' }, take: 200 });
    return { commissionPercent: settings.commissionPercent, due, payouts: payouts.map(toDto) };
  },

  async create(input: unknown, adminEmail: string) {
    const { vendorId, note } = parseWith(createSchema, input);
    const settings = await settingsService.get();
    const vendor = await getDb().vendor.findUnique({ where: { id: vendorId } });
    if (!vendor) throw new NotFoundError('Vendor not found.');
    const { orders, gross } = await eligibleFor(vendorId);
    if (orders.length === 0) throw new ValidationError('Nothing to pay out for this vendor yet.');
    const amounts = split(gross, settings.commissionPercent);
    const payout = await getDb().$transaction(async (tx) => {
      const created = await tx.payout.create({
        data: { vendorId, orderCount: orders.length, gross, ...amounts, note: note || null, createdBy: adminEmail },
        include: { vendor: true },
      });
      await tx.order.updateMany({ where: { id: { in: orders.map((order) => order.id) }, payoutId: null }, data: { payoutId: created.id } });
      return created;
    });
    await publishAdminEvent('payouts.changed', payout.id);
    await publishVendorEvent(vendorId, 'payout.updated', payout.id);
    return toDto(payout);
  },

  async markPaid(idInput: string, input: unknown) {
    const id = parseWith(idSchema, idInput, 'Payout not found.');
    const { reference } = parseWith(paySchema, input);
    const existing = await getDb().payout.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError('Payout not found.');
    if (existing.status === 'PAID') throw new ValidationError('This payout is already marked as paid.');
    const payout = await getDb().payout.update({ where: { id }, data: { status: 'PAID', reference, paidAt: new Date() }, include: { vendor: true } });
    await publishAdminEvent('payouts.changed', id);
    await publishVendorEvent(payout.vendorId, 'payout.updated', id);
    return toDto(payout);
  },

  async forVendor(vendor: Vendor) {
    const settings = await settingsService.get();
    const { orders, gross } = await eligibleFor(vendor.id);
    const payouts = await getDb().payout.findMany({ where: { vendorId: vendor.id }, include: { vendor: true }, orderBy: { createdAt: 'desc' } });
    return {
      commissionPercent: settings.commissionPercent,
      upcoming: { orderCount: orders.length, gross, ...split(gross, settings.commissionPercent) },
      payouts: payouts.map(toDto),
    };
  },
};
