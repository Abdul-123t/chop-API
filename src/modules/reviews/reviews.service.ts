import { z } from 'zod';
import type { Customer, Review, Vendor } from '@/generated/prisma/client';
import { getDb } from '@/lib/db/client';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '@/lib/errors';
import { publishAdminEvent, publishVendorEvent } from '@/lib/realtime/publish';
import { parseWith } from '@/lib/validation';
import { orderIdSchema } from '@/modules/orders/order.schema';

const reviewSchema = z.object({
  rating: z.number().int().min(1, 'Pick 1 to 5 stars.').max(5),
  comment: z
    .string()
    .trim()
    .max(500)
    .optional()
    .transform((value) => value || null),
});

const replySchema = z.object({ reply: z.string().trim().min(1, 'Write a reply.').max(500) });
const moderationSchema = z.object({ hidden: z.boolean() });
const idSchema = z.string().trim().min(1).max(64);

export interface ReviewDto {
  id: string;
  orderId: string;
  orderCode: string;
  vendorSlug: string;
  vendorName: string;
  authorName: string;
  rating: number;
  comment: string;
  vendorReply: string;
  hidden: boolean;
  createdAt: string;
}

type ReviewRow = Review & { order: { code: string }; vendor: { slug: string; businessName: string } };

const INCLUDE = { order: { select: { code: true } }, vendor: { select: { slug: true, businessName: true } } } as const;

export function toReviewDto(review: ReviewRow): ReviewDto {
  return {
    id: review.id,
    orderId: review.orderId,
    orderCode: review.order.code,
    vendorSlug: review.vendor.slug,
    vendorName: review.vendor.businessName,
    authorName: review.authorName,
    rating: review.rating,
    comment: review.comment ?? '',
    vendorReply: review.vendorReply ?? '',
    hidden: review.hidden,
    createdAt: review.createdAt.toISOString(),
  };
}

async function refreshRating(vendorId: string): Promise<void> {
  const result = await getDb().review.aggregate({
    where: { vendorId, hidden: false },
    _avg: { rating: true },
    _count: { _all: true },
  });
  await getDb().vendor.update({
    where: { id: vendorId },
    data: { ratingAverage: Math.round((result._avg.rating ?? 0) * 10) / 10, ratingCount: result._count._all },
  });
}

export const reviewsService = {
  async create(customer: Customer, orderIdInput: string, input: unknown) {
    const orderId = parseWith(orderIdSchema, orderIdInput, 'Order not found.');
    const data = parseWith(reviewSchema, input, 'Check your review.');
    const order = await getDb().order.findUnique({ where: { id: orderId }, include: { review: true } });
    if (!order || order.customerId !== customer.id) throw new NotFoundError('We could not find this order in your account.');
    if (order.status !== 'COMPLETED') throw new ValidationError('You can review an order once it is completed.');
    if (order.review) throw new ConflictError('You already reviewed this order.');
    const review = await getDb().review.create({
      data: {
        orderId,
        vendorId: order.vendorId,
        customerId: customer.id,
        authorName: customer.displayName ?? customer.fullName.split(/\s+/)[0] ?? 'Customer',
        rating: data.rating,
        comment: data.comment,
      },
      include: INCLUDE,
    });
    await refreshRating(order.vendorId);
    await publishVendorEvent(order.vendorId, 'review.created', review.id);
    await publishAdminEvent('reviews.changed', review.id);
    return toReviewDto(review);
  },

  async forCustomer(customer: Customer) {
    const reviews = await getDb().review.findMany({ where: { customerId: customer.id }, include: INCLUDE, orderBy: { createdAt: 'desc' } });
    return reviews.map(toReviewDto);
  },

  async forVendor(vendor: Vendor) {
    const reviews = await getDb().review.findMany({ where: { vendorId: vendor.id }, include: INCLUDE, orderBy: { createdAt: 'desc' }, take: 200 });
    return { reviews: reviews.map(toReviewDto), ratingAverage: vendor.ratingAverage, ratingCount: vendor.ratingCount };
  },

  async publicForVendor(vendorId: string, take = 10) {
    const reviews = await getDb().review.findMany({ where: { vendorId, hidden: false }, include: INCLUDE, orderBy: { createdAt: 'desc' }, take });
    return reviews.map(toReviewDto);
  },

  async reply(vendor: Vendor, idInput: string, input: unknown) {
    const id = parseWith(idSchema, idInput, 'Review not found.');
    const { reply } = parseWith(replySchema, input);
    const review = await getDb().review.findFirst({ where: { id, vendorId: vendor.id } });
    if (!review) throw new NotFoundError('Review not found.');
    if (review.hidden) throw new ForbiddenError('This review was hidden by CHOP.');
    const updated = await getDb().review.update({ where: { id }, data: { vendorReply: reply, repliedAt: new Date() }, include: INCLUDE });
    await publishAdminEvent('reviews.changed', id);
    return toReviewDto(updated);
  },

  async listForAdmin() {
    const reviews = await getDb().review.findMany({ include: INCLUDE, orderBy: { createdAt: 'desc' }, take: 300 });
    return reviews.map(toReviewDto);
  },

  async moderate(idInput: string, input: unknown) {
    const id = parseWith(idSchema, idInput, 'Review not found.');
    const { hidden } = parseWith(moderationSchema, input);
    const review = await getDb().review.update({ where: { id }, data: { hidden }, include: INCLUDE }).catch(() => null);
    if (!review) throw new NotFoundError('Review not found.');
    await refreshRating(review.vendorId);
    await publishAdminEvent('reviews.changed', id);
    return toReviewDto(review);
  },
};
