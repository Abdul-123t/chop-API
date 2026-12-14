import type { FulfilmentType } from '@/generated/prisma/client';
import { ValidationError } from '@/lib/errors';
import type { ChosenOption, MenuOption, SelectedOption } from '@/modules/menu/menu.options';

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
  options?: MenuOption[];
}

export interface RequestedLine {
  itemId: string;
  quantity: number;
  options?: SelectedOption[];
}

export interface PricedLine {
  menuItemId: string;
  name: string;
  price: number;
  quantity: number;
  lineTotal: number;
  options: ChosenOption[];
}

export interface PricedOrder {
  lines: PricedLine[];
  subtotal: number;
  deliveryFee: number;
  serviceFee: number;
  total: number;
}

const MAX_QUANTITY = 50;

function formatNaira(amount: number): string {
  return `₦${amount.toLocaleString('en-NG')}`;
}

function signature(line: RequestedLine): string {
  const options = [...(line.options ?? [])]
    .map((option) => `${option.optionId}:${[...option.choiceIds].sort().join(',')}`)
    .sort()
    .join('|');
  return `${line.itemId}#${options}`;
}

function mergeLines(lines: RequestedLine[]): RequestedLine[] {
  const merged = new Map<string, RequestedLine>();
  for (const line of lines) {
    const key = signature(line);
    const existing = merged.get(key);
    merged.set(key, existing ? { ...existing, quantity: existing.quantity + line.quantity } : { ...line });
  }
  return [...merged.values()];
}

export function chooseOptions(item: PricingItem, selected: SelectedOption[] = []): ChosenOption[] {
  const options = item.options ?? [];
  const byOption = new Map(selected.map((entry) => [entry.optionId, [...new Set(entry.choiceIds)]]));
  for (const optionId of byOption.keys()) {
    if (!options.some((option) => option.id === optionId)) {
      throw new ValidationError(`Some choices for ${item.name} changed. Refresh and pick again.`);
    }
  }
  return options.flatMap((option) => {
    const choiceIds = byOption.get(option.id) ?? [];
    if (option.required && choiceIds.length === 0) throw new ValidationError(`Choose ${option.name.toLowerCase()} for ${item.name}.`);
    if (choiceIds.length > option.maxSelections) {
      throw new ValidationError(`Pick up to ${option.maxSelections} for ${option.name.toLowerCase()} on ${item.name}.`);
    }
    if (choiceIds.length === 0) return [];
    const choices = choiceIds.map((choiceId) => {
      const choice = option.choices.find((entry) => entry.id === choiceId);
      if (!choice) throw new ValidationError(`Some choices for ${item.name} changed. Refresh and pick again.`);
      return choice;
    });
    return [
      {
        option: option.name,
        choices: choices.map((choice) => choice.name),
        priceDelta: choices.reduce((sum, choice) => sum + choice.priceDelta, 0),
      },
    ];
  });
}

export function priceOrder(
  vendor: PricingVendor,
  menu: PricingItem[],
  requested: RequestedLine[],
  fulfilment: FulfilmentType,
  serviceFee = 0
): PricedOrder {
  if (fulfilment === 'DELIVERY' && !vendor.offersDelivery) throw new ValidationError('This vendor does not deliver.');
  if (fulfilment === 'PICKUP' && !vendor.offersPickup) throw new ValidationError('This vendor does not offer pickup.');

  const byId = new Map(menu.map((item) => [item.id, item]));
  const lines = mergeLines(requested).map((line) => {
    const item = byId.get(line.itemId);
    if (!item) throw new ValidationError('Some items are no longer on the menu. Refresh the page and try again.');
    if (!item.available) throw new ValidationError(`${item.name} is sold out right now.`);
    if (line.quantity > MAX_QUANTITY) throw new ValidationError(`You can order up to ${MAX_QUANTITY} of ${item.name}.`);
    const options = chooseOptions(item, line.options);
    const unit = item.price + options.reduce((sum, option) => sum + option.priceDelta, 0);
    return { menuItemId: item.id, name: item.name, price: unit, quantity: line.quantity, lineTotal: unit * line.quantity, options };
  });

  if (lines.length === 0) throw new ValidationError('Add at least one item.');

  const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);
  if (subtotal < vendor.minimumOrder) {
    throw new ValidationError(`The minimum order here is ${formatNaira(vendor.minimumOrder)}.`);
  }

  const deliveryFee = fulfilment === 'DELIVERY' ? vendor.deliveryFee : 0;
  return { lines, subtotal, deliveryFee, serviceFee, total: subtotal + deliveryFee + serviceFee };
}
