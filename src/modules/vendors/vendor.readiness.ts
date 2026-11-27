import type { Vendor } from '@/generated/prisma/client';
import { parseHours } from '@/modules/vendors/vendor.hours';
import type { ReadinessItem } from '@/modules/vendors/vendor.types';

type ReadinessVendor = Pick<Vendor, 'businessName' | 'hours' | 'offersDelivery' | 'offersPickup' | 'phone'>;

export function readinessChecklist(vendor: ReadinessVendor, availableItems: number): ReadinessItem[] {
  const openDays = parseHours(vendor.hours).filter((day) => !day.closed).length;
  return [
    { key: 'name', label: 'Add your business name', done: vendor.businessName.trim().length >= 2 },
    { key: 'menu', label: 'Add at least one available menu item', done: availableItems > 0 },
    { key: 'hours', label: 'Set your opening hours', done: openDays > 0 },
    { key: 'fulfilment', label: 'Offer delivery or pickup', done: vendor.offersDelivery || vendor.offersPickup },
    { key: 'contact', label: 'Add a WhatsApp number', done: vendor.phone.trim().length >= 7 },
  ];
}

export function isReadyToPublish(checklist: ReadinessItem[]): boolean {
  return checklist.every((item) => item.done);
}
