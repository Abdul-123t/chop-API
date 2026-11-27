import type { FulfilmentType } from '@/generated/prisma/client';
import { ValidationError } from '@/lib/errors';

export interface PricingVendor {
  deliveryFee: number;
  minimumOrder: number;
  offersDelivery: boolean;
  offersPickup: boolean;
}

export interface PricingItem {
  id: string;
  name: string;
  price: number;
  available: boolean;
}

export interface RequestedLine {
  itemId: string;
  quantity: number;
}

export interface PricedLine {
  menuItemId: string;
  name: string;
  price: number;
  quantity: number;
  lineTotal: number;
}

export interface PricedOrder {
  lines: PricedLine[];
  subtotal: number;
  deliveryFee: number;
  total: number;
}

const MAX_QUANTITY = 50;

function mergeLines(lines: RequestedLine[]): RequestedLine[] {
  const merged = new Map<string, number>();
  for (const line of lines) merged.set(line.itemId, (merged.get(line.itemId) ?? 0) + line.quantity);
  return [...merged].map(([itemId, quantity]) => ({ itemId, quantity }));
}

function formatNaira(amount: number): string {
  return `₦${amount.toLocaleString('en-NG')}`;
}

export function priceOrder(
  vendor: PricingVendor,
  menu: PricingItem[],
  requested: RequestedLine[],
  fulfilment: FulfilmentType
): PricedOrder {
  if (fulfilment === 'DELIVERY' && !vendor.offersDelivery) throw new ValidationError('This vendor does not deliver.');
  if (fulfilment === 'PICKUP' && !vendor.offersPickup) throw new ValidationError('This vendor does not offer pickup.');

  const byId = new Map(menu.map((item) => [item.id, item]));
  const lines = mergeLines(requested).map(({ itemId, quantity }) => {
    const item = byId.get(itemId);
    if (!item) throw new ValidationError('Some items are no longer on the menu. Refresh the page and try again.');
    if (!item.available) throw new ValidationError(`${item.name} is sold out right now.`);
    if (quantity > MAX_QUANTITY) throw new ValidationError(`You can order up to ${MAX_QUANTITY} of ${item.name}.`);
    return { menuItemId: item.id, name: item.name, price: item.price, quantity, lineTotal: item.price * quantity };
  });

  if (lines.length === 0) throw new ValidationError('Add at least one item.');

  const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);
  if (subtotal < vendor.minimumOrder) {
    throw new ValidationError(`The minimum order here is ${formatNaira(vendor.minimumOrder)}.`);
  }

  const deliveryFee = fulfilment === 'DELIVERY' ? vendor.deliveryFee : 0;
  return { lines, subtotal, deliveryFee, total: subtotal + deliveryFee };
}
