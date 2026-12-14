import { describe, expect, it } from 'vitest';
import { ValidationError } from '@/lib/errors';
import { startOfLagosDay } from '@/modules/orders/order.clock';
import { generateOrderCode } from '@/modules/orders/order.code';
import { priceOrder, type PricingItem, type PricingVendor } from '@/modules/orders/order.pricing';
import { createOrderSchema, statusUpdateSchema } from '@/modules/orders/order.schema';
import { canTransition, nextStatuses } from '@/modules/orders/order.status';

const vendor: PricingVendor = { deliveryFee: 500, minimumOrder: 0, offersDelivery: true, offersPickup: true };
const menu: PricingItem[] = [
  { id: 'rice', name: 'Jollof rice', price: 1500, available: true },
  { id: 'meat', name: 'Beef', price: 700, available: true },
  { id: 'fish', name: 'Fish', price: 1200, available: false },
];

describe('priceOrder', () => {
  it('uses server prices, merges duplicate lines and adds delivery', () => {
    const priced = priceOrder(
      vendor,
      menu,
      [
        { itemId: 'rice', quantity: 1 },
        { itemId: 'meat', quantity: 2 },
        { itemId: 'rice', quantity: 1 },
      ],
      'DELIVERY'
    );
    expect(priced.lines).toEqual([
      { menuItemId: 'rice', name: 'Jollof rice', price: 1500, quantity: 2, lineTotal: 3000, options: [] },
      { menuItemId: 'meat', name: 'Beef', price: 700, quantity: 2, lineTotal: 1400, options: [] },
    ]);
    expect(priced).toMatchObject({ subtotal: 4400, deliveryFee: 500, total: 4900 });
  });

  it('charges no delivery fee for pickup', () => {
    expect(priceOrder(vendor, menu, [{ itemId: 'rice', quantity: 1 }], 'PICKUP').total).toBe(1500);
  });

  it('rejects sold out, unknown and below-minimum orders', () => {
    expect(() => priceOrder(vendor, menu, [{ itemId: 'fish', quantity: 1 }], 'PICKUP')).toThrow(/sold out/);
    expect(() => priceOrder(vendor, menu, [{ itemId: 'nope', quantity: 1 }], 'PICKUP')).toThrow(ValidationError);
    expect(() =>
      priceOrder({ ...vendor, minimumOrder: 2000 }, menu, [{ itemId: 'rice', quantity: 1 }], 'PICKUP')
    ).toThrow(/minimum order/);
  });

  it('rejects fulfilment the vendor does not offer', () => {
    expect(() =>
      priceOrder({ ...vendor, offersDelivery: false }, menu, [{ itemId: 'rice', quantity: 1 }], 'DELIVERY')
    ).toThrow(/does not deliver/);
  });
});

describe('order status flow', () => {
  it('follows accept, ready and complete', () => {
    expect(nextStatuses('PENDING', 'PICKUP')).toEqual(['ACCEPTED', 'REJECTED']);
    expect(canTransition('ACCEPTED', 'READY', 'PICKUP')).toBe(true);
    expect(canTransition('READY', 'COMPLETED', 'PICKUP')).toBe(true);
  });

  it('only offers out for delivery on delivery orders', () => {
    expect(nextStatuses('READY', 'PICKUP')).not.toContain('OUT_FOR_DELIVERY');
    expect(nextStatuses('READY', 'DELIVERY')).toContain('OUT_FOR_DELIVERY');
  });

  it('blocks skipping steps and reopening closed orders', () => {
    expect(canTransition('PENDING', 'COMPLETED', 'PICKUP')).toBe(false);
    expect(canTransition('COMPLETED', 'ACCEPTED', 'PICKUP')).toBe(false);
    expect(canTransition('REJECTED', 'ACCEPTED', 'PICKUP')).toBe(false);
  });

  it('requires a reason to reject or cancel', () => {
    expect(statusUpdateSchema.safeParse({ status: 'REJECTED' }).success).toBe(false);
    expect(statusUpdateSchema.safeParse({ status: 'REJECTED', reason: 'Sold out' }).success).toBe(true);
    expect(statusUpdateSchema.safeParse({ status: 'READY' }).success).toBe(true);
  });
});

describe('createOrderSchema', () => {
  const base = {
    customerName: 'Tobi',
    customerPhone: '08012345678',
    fulfilment: 'PICKUP',
    items: [{ itemId: 'rice', quantity: 1 }],
  };

  it('accepts a pickup order without an address', () => {
    expect(createOrderSchema.safeParse(base).success).toBe(true);
  });

  it('requires an address for delivery and a real phone number', () => {
    expect(createOrderSchema.safeParse({ ...base, fulfilment: 'DELIVERY' }).success).toBe(false);
    expect(createOrderSchema.safeParse({ ...base, fulfilment: 'DELIVERY', address: '12 Ibadan Road' }).success).toBe(true);
    expect(createOrderSchema.safeParse({ ...base, customerPhone: '123' }).success).toBe(false);
  });
});

describe('order helpers', () => {
  it('generates readable codes', () => {
    const code = generateOrderCode();
    expect(code).toMatch(/^CH[A-HJ-NP-Z2-9]{6}$/);
  });

  it('finds the start of the day in Lagos time', () => {
    const lateNightUtc = new Date('2026-11-27T23:30:00Z');
    expect(startOfLagosDay(lateNightUtc).toISOString()).toBe('2026-11-27T23:00:00.000Z');
    const morningUtc = new Date('2026-11-27T08:00:00Z');
    expect(startOfLagosDay(morningUtc).toISOString()).toBe('2026-11-26T23:00:00.000Z');
    expect(startOfLagosDay(morningUtc, 6).toISOString()).toBe('2026-11-20T23:00:00.000Z');
  });
});
