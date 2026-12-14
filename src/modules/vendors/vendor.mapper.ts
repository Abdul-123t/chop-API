import type { MenuCategory, MenuItem, Vendor } from '@/generated/prisma/client';
import { readOptions } from '@/modules/menu/menu.options';
import { isOpenAt, parseHours } from '@/modules/vendors/vendor.hours';
import { vendorPublicUrl } from '@/modules/vendors/vendor.links';
import type {
  PublicMenuItem,
  PublicMenuSection,
  PublicVendor,
  PublicVendorSummary,
  VendorAccountSummary,
  VendorProfileDto,
} from '@/modules/vendors/vendor.types';

export function isPubliclyVisible(vendor: Pick<Vendor, 'published' | 'suspended' | 'passwordHash'>): boolean {
  return vendor.published && !vendor.suspended && Boolean(vendor.passwordHash);
}

export function toVendorProfile(vendor: Vendor, now = new Date()): VendorProfileDto {
  const hours = parseHours(vendor.hours);
  return {
    id: vendor.id,
    slug: vendor.slug,
    businessName: vendor.businessName,
    ownerName: vendor.ownerName,
    phone: vendor.phone,
    email: vendor.email ?? '',
    category: vendor.category,
    tagline: vendor.tagline ?? '',
    description: vendor.description ?? '',
    area: vendor.area,
    address: vendor.address ?? '',
    locations: vendor.locations,
    socialLink: vendor.socialLink ?? '',
    logoUrl: vendor.logoUrl ?? '',
    coverUrl: vendor.coverUrl ?? '',
    hours,
    offersDelivery: vendor.offersDelivery,
    offersPickup: vendor.offersPickup,
    deliveryFee: vendor.deliveryFee,
    minimumOrder: vendor.minimumOrder,
    prepTimeMinutes: vendor.prepTimeMinutes,
    paymentNote: vendor.paymentNote ?? '',
    vendorType: vendor.vendorType ?? '',
    deliveryAreas: vendor.deliveryAreas,
    deliveryConditions: vendor.deliveryConditions ?? '',
    pickupInstructions: vendor.pickupInstructions ?? '',
    bankName: vendor.bankName ?? '',
    accountNumber: vendor.accountNumber ?? '',
    accountName: vendor.accountName ?? '',
    ratingAverage: vendor.ratingAverage,
    ratingCount: vendor.ratingCount,
    acceptingOrders: vendor.acceptingOrders,
    published: vendor.published,
    suspended: vendor.suspended,
    isOpen: isOpenAt(hours, now),
    publicUrl: vendorPublicUrl(vendor.slug),
  };
}

export function toPublicSummary(vendor: Vendor, now = new Date()): PublicVendorSummary {
  return {
    slug: vendor.slug,
    businessName: vendor.businessName,
    tagline: vendor.tagline ?? '',
    category: vendor.category,
    area: vendor.area,
    logoUrl: vendor.logoUrl ?? '',
    coverUrl: vendor.coverUrl ?? '',
    isOpen: isOpenAt(parseHours(vendor.hours), now),
    acceptingOrders: vendor.acceptingOrders,
    offersDelivery: vendor.offersDelivery,
    offersPickup: vendor.offersPickup,
  };
}

function toPublicItem(item: MenuItem): PublicMenuItem {
  return {
    id: item.id,
    name: item.name,
    description: item.description ?? '',
    price: item.price,
    imageUrl: item.imageUrl ?? '',
    foodType: item.foodType,
    options: readOptions(item.options),
    servingInfo: item.servingInfo ?? '',
    available: item.available,
  };
}

export function groupMenu(categories: MenuCategory[], items: MenuItem[]): PublicMenuSection[] {
  const known = new Set(categories.map((category) => category.id));
  const sections: PublicMenuSection[] = categories.map((category) => ({
    id: category.id,
    name: category.name,
    items: items.filter((item) => item.categoryId === category.id).map(toPublicItem),
  }));
  const loose = items.filter((item) => !item.categoryId || !known.has(item.categoryId)).map(toPublicItem);
  if (loose.length > 0) sections.push({ id: 'other', name: sections.length > 0 ? 'More' : 'Menu', items: loose });
  return sections.filter((section) => section.items.length > 0);
}

export function toPublicVendor(
  vendor: Vendor,
  categories: MenuCategory[],
  items: MenuItem[],
  now = new Date()
): PublicVendor {
  const summary = toPublicSummary(vendor, now);
  return {
    ...summary,
    description: vendor.description ?? '',
    address: vendor.address ?? '',
    locations: vendor.locations,
    socialLink: vendor.socialLink ?? '',
    phone: vendor.phone,
    hours: parseHours(vendor.hours),
    deliveryFee: vendor.deliveryFee,
    minimumOrder: vendor.minimumOrder,
    prepTimeMinutes: vendor.prepTimeMinutes,
    canOrder: vendor.acceptingOrders && (vendor.offersDelivery || vendor.offersPickup),
    vendorType: vendor.vendorType ?? '',
    deliveryAreas: vendor.deliveryAreas,
    deliveryConditions: vendor.deliveryConditions ?? '',
    pickupInstructions: vendor.pickupInstructions ?? '',
    ratingAverage: vendor.ratingAverage,
    ratingCount: vendor.ratingCount,
    menu: groupMenu(categories, items),
  };
}

export function toAccountSummary(vendor: Vendor): VendorAccountSummary {
  return {
    id: vendor.id,
    slug: vendor.slug,
    activated: Boolean(vendor.passwordHash),
    published: vendor.published,
    suspended: vendor.suspended,
    publicUrl: vendorPublicUrl(vendor.slug),
  };
}
