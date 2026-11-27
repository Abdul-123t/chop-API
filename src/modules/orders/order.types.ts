import type { FulfilmentType, OrderStatus } from '@/generated/prisma/client';

export interface OrderLineDto {
  menuItemId: string | null;
  name: string;
  price: number;
  quantity: number;
  lineTotal: number;
}

export interface VendorOrderDto {
  id: string;
  code: string;
  status: OrderStatus;
  nextStatuses: OrderStatus[];
  fulfilment: FulfilmentType;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  address: string;
  note: string;
  items: OrderLineDto[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  prepTimeMinutes: number | null;
  reason: string;
  createdAt: string;
  acceptedAt: string;
  closedAt: string;
}

export interface PublicOrderDto {
  id: string;
  code: string;
  status: OrderStatus;
  fulfilment: FulfilmentType;
  customerName: string;
  items: OrderLineDto[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  prepTimeMinutes: number | null;
  reason: string;
  paymentNote: string;
  createdAt: string;
  acceptedAt: string;
  vendor: {
    slug: string;
    businessName: string;
    phone: string;
    logoUrl: string;
    address: string;
  };
}

export interface CustomerOrderDto extends PublicOrderDto {
  customerPhone: string;
  address: string;
  note: string;
}

export interface VendorOverview {
  today: { orders: number; sales: number };
  week: { orders: number; sales: number };
  pending: number;
  active: number;
}
