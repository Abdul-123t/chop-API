import type { RenderedEmail } from '@/lib/email/types';
import { renderLayout } from '@/lib/email/templates/layout';
import { emailButton, emailRows, formatNaira, rowsText } from '@/lib/email/templates/parts';
import { heading, textToHtml } from '@/lib/email/templates/text';

export interface OrderEmailLine {
  name: string;
  quantity: number;
  lineTotal: number;
}

export interface OrderEmailData {
  code: string;
  customerName: string;
  customerPhone: string;
  fulfilment: 'DELIVERY' | 'PICKUP';
  address: string;
  note: string;
  lines: OrderEmailLine[];
  deliveryFee: number;
  serviceFee: number;
  total: number;
  paymentMethod: 'PAY_ON_DELIVERY' | 'ONLINE';
  paymentStatus: 'UNPAID' | 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';
}

function lineRows(order: OrderEmailData): Array<readonly [string, string]> {
  return [
    ...order.lines.map((line) => [`${line.quantity} × ${line.name}`, formatNaira(line.lineTotal)] as const),
    ...(order.deliveryFee > 0 ? [['Delivery', formatNaira(order.deliveryFee)] as const] : []),
    ...(order.serviceFee > 0 ? [['Service fee', formatNaira(order.serviceFee)] as const] : []),
    ['Total', formatNaira(order.total)] as const,
  ];
}

export function vendorNewOrderEmail(order: OrderEmailData, portalUrl: string): RenderedEmail {
  const subject = `New order ${order.code} · ${formatNaira(order.total)}`;
  const details: Array<readonly [string, string]> = [
    ['Customer', order.customerName],
    ['WhatsApp', order.customerPhone],
    ['Type', order.fulfilment === 'DELIVERY' ? 'Delivery' : 'Pickup'],
    ['Address', order.address],
    ['Note', order.note],
    ['Payment', order.paymentMethod === 'ONLINE' ? (order.paymentStatus === 'PAID' ? 'Paid online' : 'Online, awaiting payment') : 'Pay on delivery or pickup'],
  ];
  const intro = 'You have a new order on CHOP. Accept or reject it quickly so the customer knows what to expect.';
  return {
    subject,
    text: `${intro}\n\n${rowsText(details)}\n\n${rowsText(lineRows(order))}\n\nOpen orders: ${portalUrl}`,
    html: renderLayout({
      preheader: subject,
      body:
        heading(subject) +
        textToHtml(intro) +
        emailRows(details) +
        emailRows(lineRows(order)) +
        emailButton(portalUrl, 'Open orders'),
    }),
  };
}

export interface CustomerUpdateInput {
  order: OrderEmailData;
  businessName: string;
  headline: string;
  message: string;
  trackingUrl: string;
}

export function customerOrderEmail({ order, businessName, headline, message, trackingUrl }: CustomerUpdateInput): RenderedEmail {
  const subject = `${headline} · ${businessName} (${order.code})`;
  const name = order.customerName.split(/\s+/)[0] || 'there';
  const intro = `Hi ${name},\n\n${message}`;
  return {
    subject,
    text: `${intro}\n\n${rowsText(lineRows(order))}\n\nTrack your order: ${trackingUrl}\n\nThe CHOP team`,
    html: renderLayout({
      preheader: message,
      body:
        heading(headline) +
        textToHtml(intro) +
        emailRows(lineRows(order)) +
        emailButton(trackingUrl, 'Track order') +
        textToHtml('The CHOP team'),
    }),
  };
}
