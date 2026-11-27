import { describe, expect, it } from 'vitest';
import {
  customerAddressSchema,
  customerAddressUpdateSchema,
  customerProfileSchema,
  customerRegisterSchema,
} from '@/modules/customers/customer.schema';
import {
  issueCustomerReset,
  issueCustomerSession,
  readCustomerReset,
  readCustomerSession,
} from '@/modules/customers/customer.tokens';
import { itemCreateSchema } from '@/modules/menu/menu.schema';
import { serviceAreas } from '@/modules/vendors/vendor.areas';

const SECRET = 'z'.repeat(40);

describe('service areas', () => {
  it('maps vendor locations to marketplace areas', () => {
    expect(serviceAreas('Ijebu Ode', [])).toEqual(['ijebu-ode']);
    expect(serviceAreas('Ijebu Ode', ['Ijagun (TASUED)'])).toEqual(['ijebu-ode', 'ijagun']);
    expect(serviceAreas('TASUED campus', [])).toEqual(['ijagun']);
    expect(serviceAreas('Somewhere', [])).toEqual(['ijebu-ode']);
  });
});

describe('customer tokens', () => {
  it('keeps sessions and reset links separate', () => {
    const subject = { id: 'c1', tokenVersion: 0 };
    const session = issueCustomerSession(subject, SECRET);
    const reset = issueCustomerReset(subject, SECRET);
    expect(readCustomerSession(session.token, SECRET)?.sub).toBe('c1');
    expect(readCustomerReset(reset.token, SECRET)?.sub).toBe('c1');
    expect(readCustomerSession(reset.token, SECRET)).toBeNull();
    expect(readCustomerReset(session.token, SECRET)).toBeNull();
  });

  it('expires reset links after two hours', () => {
    const old = issueCustomerReset({ id: 'c1', tokenVersion: 0 }, SECRET, Date.now() - 3 * 60 * 60 * 1000);
    expect(readCustomerReset(old.token, SECRET)).toBeNull();
  });
});

describe('customer validation', () => {
  it('requires a real phone and a strong password', () => {
    const base = { fullName: 'Tobi Ade', phone: '08012345678', password: 'long-enough-1' };
    expect(customerRegisterSchema.safeParse(base).success).toBe(true);
    expect(customerRegisterSchema.safeParse({ ...base, phone: '123' }).success).toBe(false);
    expect(customerRegisterSchema.safeParse({ ...base, password: 'short' }).success).toBe(false);
    expect(customerRegisterSchema.parse({ ...base, email: '' }).email).toBeNull();
    expect(customerRegisterSchema.parse(base).preferredArea).toBe('ijebu-ode');
  });

  it('validates saved addresses', () => {
    const address = { label: 'Hostel', area: 'ijagun', street: 'TASUED road', landmark: 'Main gate' };
    expect(customerAddressSchema.safeParse(address).success).toBe(true);
    expect(customerAddressSchema.safeParse({ ...address, area: 'lagos' }).success).toBe(false);
  });
});

describe('customer updates', () => {
  it('only changes the address fields that were sent', () => {
    expect(customerAddressUpdateSchema.parse({ isDefault: true })).toEqual({ isDefault: true });
    expect(customerAddressUpdateSchema.parse({ building: '' })).toEqual({ building: null });
    expect(customerAddressUpdateSchema.safeParse({}).success).toBe(false);
  });

  it('validates profile changes', () => {
    expect(customerProfileSchema.parse({ email: '' })).toEqual({ email: null });
    expect(customerProfileSchema.safeParse({ phone: '12' }).success).toBe(false);
    expect(customerProfileSchema.parse({ preferredArea: 'ijagun' })).toEqual({ preferredArea: 'ijagun' });
  });
});

describe('menu food types', () => {
  it('only accepts marketplace food types', () => {
    expect(itemCreateSchema.safeParse({ name: 'Jollof', price: 1500, foodType: 'rice-one-pot' }).success).toBe(true);
    expect(itemCreateSchema.safeParse({ name: 'Jollof', price: 1500, foodType: 'pizza' }).success).toBe(false);
  });
});
