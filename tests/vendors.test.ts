import { describe, expect, it } from 'vitest';
import { createStorage } from '@/lib/storage/storage';
import { detectImageType } from '@/modules/uploads/image';
import { issueVendorSession, issueVendorSetup, readVendorSession, readVendorSetup } from '@/modules/vendorAuth/vendor.tokens';
import { DEFAULT_HOURS, isOpenAt, parseHours, type WeekHours } from '@/modules/vendors/vendor.hours';
import { groupMenu } from '@/modules/vendors/vendor.mapper';
import { isReadyToPublish, readinessChecklist } from '@/modules/vendors/vendor.readiness';
import { profileUpdateSchema } from '@/modules/vendors/vendor.schema';
import { slugify, uniqueSlug } from '@/modules/vendors/vendor.slug';

const SECRET = 'x'.repeat(40);

function week(open: string, close: string): WeekHours {
  return DEFAULT_HOURS.map((day) => ({ ...day, open, close, closed: false }));
}

describe('vendor hours', () => {
  it('uses Lagos time to decide if a vendor is open', () => {
    const hours = week('08:00', '20:00');
    expect(isOpenAt(hours, new Date('2026-11-27T07:30:00Z'))).toBe(true);
    expect(isOpenAt(hours, new Date('2026-11-27T06:30:00Z'))).toBe(false);
    expect(isOpenAt(hours, new Date('2026-11-27T19:30:00Z'))).toBe(false);
  });

  it('handles hours that run past midnight', () => {
    const hours = week('18:00', '02:00');
    expect(isOpenAt(hours, new Date('2026-11-27T23:30:00Z'))).toBe(true);
    expect(isOpenAt(hours, new Date('2026-11-28T00:30:00Z'))).toBe(true);
    expect(isOpenAt(hours, new Date('2026-11-28T02:30:00Z'))).toBe(false);
  });

  it('respects closed days and falls back to defaults for bad data', () => {
    const closedFriday = week('08:00', '20:00').map((day) => (day.day === 5 ? { ...day, closed: true } : day));
    expect(isOpenAt(closedFriday, new Date('2026-11-27T12:00:00Z'))).toBe(false);
    expect(parseHours('nonsense')).toEqual(DEFAULT_HOURS);
  });
});

describe('vendor slugs', () => {
  it('builds clean slugs', () => {
    expect(slugify("Mama Funke's Kitchen & Grills")).toBe('mama-funke-s-kitchen-and-grills');
    expect(slugify('   ')).toBe('vendor');
  });

  it('adds a suffix when a slug is taken', async () => {
    const taken = new Set(['buka', 'buka-2']);
    expect(await uniqueSlug('Buka', async (slug) => taken.has(slug))).toBe('buka-3');
  });
});

describe('vendor tokens', () => {
  const vendor = { id: 'v1', tokenVersion: 2 };

  it('round-trips sessions and setup links separately', () => {
    const session = issueVendorSession(vendor, SECRET);
    const setup = issueVendorSetup(vendor, SECRET);
    expect(readVendorSession(session.token, SECRET)).toMatchObject({ sub: 'v1', ver: 2 });
    expect(readVendorSetup(setup.token, SECRET)).toMatchObject({ sub: 'v1', ver: 2 });
    expect(readVendorSession(setup.token, SECRET)).toBeNull();
    expect(readVendorSetup(session.token, SECRET)).toBeNull();
  });

  it('rejects expired or tampered tokens', () => {
    const { token } = issueVendorSetup(vendor, SECRET, Date.now() - 8 * 24 * 60 * 60 * 1000);
    expect(readVendorSetup(token, SECRET)).toBeNull();
    expect(readVendorSession(`${issueVendorSession(vendor, SECRET).token}x`, SECRET)).toBeNull();
    expect(readVendorSession(issueVendorSession(vendor, SECRET).token, 'y'.repeat(40))).toBeNull();
  });
});

describe('vendor profile', () => {
  it('validates hours and links', () => {
    expect(profileUpdateSchema.safeParse({ socialLink: 'instagram' }).success).toBe(false);
    expect(profileUpdateSchema.safeParse({ socialLink: '' }).data).toEqual({ socialLink: null });
    expect(profileUpdateSchema.safeParse({ hours: DEFAULT_HOURS.slice(0, 6) }).success).toBe(false);
    expect(profileUpdateSchema.safeParse({}).success).toBe(false);
  });

  it('lists what is missing before going live', () => {
    const vendor = {
      businessName: 'Buka',
      hours: DEFAULT_HOURS,
      offersDelivery: false,
      offersPickup: true,
      phone: '08012345678',
    };
    expect(isReadyToPublish(readinessChecklist(vendor, 0))).toBe(false);
    expect(readinessChecklist(vendor, 0).find((item) => !item.done)?.key).toBe('menu');
    expect(isReadyToPublish(readinessChecklist(vendor, 3))).toBe(true);
  });

  it('groups menu items under their categories', () => {
    const now = new Date();
    const item = (id: string, categoryId: string | null) => ({
      id,
      vendorId: 'v',
      categoryId,
      name: id,
      description: null,
      price: 100,
      imageUrl: null,
      foodType: null,
      options: [],
      servingInfo: null,
      available: true,
      position: 0,
      createdAt: now,
      updatedAt: now,
    });
    const sections = groupMenu(
      [
        { id: 'c1', vendorId: 'v', name: 'Rice', position: 0, createdAt: now },
        { id: 'c2', vendorId: 'v', name: 'Empty', position: 1, createdAt: now },
      ],
      [item('a', 'c1'), item('b', null)]
    );
    expect(sections.map((section) => [section.name, section.items.map((entry) => entry.id)])).toEqual([
      ['Rice', ['a']],
      ['More', ['b']],
    ]);
  });
});

describe('uploads', () => {
  it('detects image types from file bytes', () => {
    expect(detectImageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg');
    expect(detectImageType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe('image/png');
    expect(
      detectImageType(new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]))
    ).toBe('image/webp');
    expect(detectImageType(new TextEncoder().encode('<svg></svg>'))).toBeNull();
  });

  it('uploads to the bucket and recognises its own URLs', async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const storage = createStorage({
      url: 'https://x.afribase.dev/storage/v1/',
      serviceKey: 'key',
      bucket: 'vendor-media',
      fetchImpl: async (url, init) => {
        calls.push({ url: String(url), init });
        return new Response('{}', { status: 200 });
      },
    });
    const url = await storage.upload('vendors/v1/logo/a.webp', new Uint8Array([1]), 'image/webp');
    expect(url).toBe('https://x.afribase.dev/storage/v1/object/public/vendor-media/vendors/v1/logo/a.webp');
    expect(calls[0]?.url).toBe('https://x.afribase.dev/storage/v1/object/vendor-media/vendors/v1/logo/a.webp');
    expect(storage.ownsUrl(url)).toBe(true);
    expect(storage.ownsUrl('https://evil.example/a.webp')).toBe(false);
    expect(storage.pathFromUrl(url)).toBe('vendors/v1/logo/a.webp');
  });
});
