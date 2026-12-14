import { describe, expect, it, vi } from 'vitest';
import { customerRegisterSchema, usernameSchema } from '@/modules/customers/customer.schema';
import { menuOptionsSchema, readOptions, withIds } from '@/modules/menu/menu.options';
import { chooseOptions, priceOrder, type PricingItem } from '@/modules/orders/order.pricing';
import { settingsUpdateSchema } from '@/modules/settings/settings.schema';

const options = withIds([
  {
    name: 'Protein',
    required: true,
    maxSelections: 1,
    choices: [
      { name: 'Chicken', priceDelta: 800 },
      { name: 'Beef', priceDelta: 500 },
    ],
  },
  { name: 'Extras', required: false, maxSelections: 2, choices: [{ name: 'Plantain', priceDelta: 300 }, { name: 'Egg', priceDelta: 200 }, { name: 'Salad', priceDelta: 0 }] },
]);

const jollof: PricingItem = { id: 'rice', name: 'Jollof rice', price: 1500, available: true, options };
const vendor = { deliveryFee: 500, minimumOrder: 0, offersDelivery: true, offersPickup: true };
const protein = options[0]!;
const extras = options[1]!;

describe('menu options', () => {
  it('assigns ids and keeps them stable when read back', () => {
    expect(protein.id).toBeTruthy();
    expect(protein.choices.every((choice) => choice.id)).toBe(true);
    expect(readOptions(options)[0]?.id).toBe(protein.id);
    expect(readOptions('junk')).toEqual([]);
  });

  it('rejects more selections than choices', () => {
    expect(menuOptionsSchema.safeParse([{ name: 'Side', maxSelections: 3, choices: [{ name: 'A' }] }]).success).toBe(false);
  });

  it('prices chosen options into the line', () => {
    const priced = priceOrder(
      vendor,
      [jollof],
      [
        {
          itemId: 'rice',
          quantity: 2,
          options: [
            { optionId: protein.id, choiceIds: [protein.choices[0]!.id] },
            { optionId: extras.id, choiceIds: [extras.choices[0]!.id, extras.choices[1]!.id] },
          ],
        },
      ],
      'PICKUP',
      100
    );
    expect(priced.lines[0]).toMatchObject({ price: 1500 + 800 + 300 + 200, quantity: 2, lineTotal: 5600 });
    expect(priced.lines[0]?.options).toEqual([
      { option: 'Protein', choices: ['Chicken'], priceDelta: 800 },
      { option: 'Extras', choices: ['Plantain', 'Egg'], priceDelta: 500 },
    ]);
    expect(priced).toMatchObject({ subtotal: 5600, serviceFee: 100, total: 5700 });
  });

  it('keeps different option picks as separate lines', () => {
    const priced = priceOrder(
      vendor,
      [jollof],
      [
        { itemId: 'rice', quantity: 1, options: [{ optionId: protein.id, choiceIds: [protein.choices[0]!.id] }] },
        { itemId: 'rice', quantity: 1, options: [{ optionId: protein.id, choiceIds: [protein.choices[1]!.id] }] },
        { itemId: 'rice', quantity: 1, options: [{ optionId: protein.id, choiceIds: [protein.choices[0]!.id] }] },
      ],
      'PICKUP'
    );
    expect(priced.lines.map((line) => line.quantity)).toEqual([2, 1]);
  });

  it('enforces required options, max selections and unknown choices', () => {
    expect(() => chooseOptions(jollof, [])).toThrow(/choose protein/i);
    expect(() =>
      chooseOptions(jollof, [
        { optionId: protein.id, choiceIds: [protein.choices[0]!.id] },
        { optionId: extras.id, choiceIds: extras.choices.map((choice) => choice.id) },
      ])
    ).toThrow(/up to 2/);
    expect(() => chooseOptions(jollof, [{ optionId: protein.id, choiceIds: ['nope'] }])).toThrow(/changed/);
    expect(() => chooseOptions(jollof, [{ optionId: 'ghost', choiceIds: [] }])).toThrow(/changed/);
  });
});

describe('customer identity', () => {
  it('accepts email-only or phone-only sign up but not neither', () => {
    expect(customerRegisterSchema.safeParse({ email: 'ada@example.com', password: 'long-enough-1' }).success).toBe(true);
    expect(customerRegisterSchema.safeParse({ phone: '08012345678', password: 'long-enough-1' }).success).toBe(true);
    expect(customerRegisterSchema.safeParse({ password: 'long-enough-1' }).success).toBe(false);
  });

  it('normalises usernames', () => {
    expect(usernameSchema.parse('Ada_Eats')).toBe('ada_eats');
    expect(usernameSchema.safeParse('ad').success).toBe(false);
    expect(usernameSchema.safeParse('has space').success).toBe(false);
  });
});

describe('platform settings', () => {
  it('validates fee and commission ranges', () => {
    expect(settingsUpdateSchema.safeParse({ serviceFee: 200, commissionPercent: 10 }).success).toBe(true);
    expect(settingsUpdateSchema.safeParse({ commissionPercent: 80 }).success).toBe(false);
    expect(settingsUpdateSchema.safeParse({}).success).toBe(false);
  });
});

describe('flutterwave webhook', () => {
  it('only accepts the configured secret hash', async () => {
    vi.resetModules();
    vi.doMock('@/config/env', () => ({ getEnv: () => ({ FLUTTERWAVE_WEBHOOK_HASH: 'secret-hash', FLUTTERWAVE_API_URL: 'https://example.test' }) }));
    const { flutterwave } = await import('@/lib/payments/flutterwave');
    expect(flutterwave.verifyWebhook('secret-hash')).toBe(true);
    expect(flutterwave.verifyWebhook('wrong')).toBe(false);
    expect(flutterwave.verifyWebhook(null)).toBe(false);
    vi.doUnmock('@/config/env');
  });
});
