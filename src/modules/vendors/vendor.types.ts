import type { MenuOption } from '@/modules/menu/menu.options';
import type { WeekHours } from '@/modules/vendors/vendor.hours';

export interface ReadinessItem {
  key: 'name' | 'menu' | 'hours' | 'fulfilment' | 'contact';
  label: string;
  done: boolean;
}

export interface VendorProfileDto {
  id: string;
  slug: string;
  businessName: string;
  ownerName: string;
  phone: string;
  email: string;
  category: string;
  tagline: string;
  description: string;
  area: string;
  address: string;
  locations: string[];
  socialLink: string;
  logoUrl: string;
  coverUrl: string;
  hours: WeekHours;
  offersDelivery: boolean;
  offersPickup: boolean;
  deliveryFee: number;
  minimumOrder: number;
  prepTimeMinutes: number;
  paymentNote: string;
  vendorType: string;
  deliveryAreas: string[];
  deliveryConditions: string;
  pickupInstructions: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
  ratingAverage: number;
  ratingCount: number;
  acceptingOrders: boolean;
  published: boolean;
  suspended: boolean;
  isOpen: boolean;
  publicUrl: string;
}

export interface PublicVendorSummary {
  slug: string;
  businessName: string;
  tagline: string;
  category: string;
  area: string;
  logoUrl: string;
  coverUrl: string;
  isOpen: boolean;
  acceptingOrders: boolean;
  offersDelivery: boolean;
  offersPickup: boolean;
}

export interface PublicMenuItem {
  id: string;
  name: string;
  description: string;
  price: number;
  imageUrl: string;
  foodType: string | null;
  options: MenuOption[];
  servingInfo: string;
  available: boolean;
}

export interface PublicMenuSection {
  id: string;
  name: string;
  items: PublicMenuItem[];
}

export interface PublicVendor extends PublicVendorSummary {
  description: string;
  address: string;
  locations: string[];
  socialLink: string;
  phone: string;
  hours: WeekHours;
  deliveryFee: number;
  minimumOrder: number;
  prepTimeMinutes: number;
  canOrder: boolean;
  vendorType: string;
  deliveryAreas: string[];
  deliveryConditions: string;
  pickupInstructions: string;
  ratingAverage: number;
  ratingCount: number;
  menu: PublicMenuSection[];
}

export interface MarketplaceVendor extends PublicVendor {
  areas: string[];
}

export interface VendorAccountSummary {
  id: string;
  slug: string;
  activated: boolean;
  published: boolean;
  suspended: boolean;
  publicUrl: string;
}
