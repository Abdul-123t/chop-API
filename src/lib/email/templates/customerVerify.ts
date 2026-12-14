import type { RenderedEmail } from '@/lib/email/types';
import { renderLayout } from '@/lib/email/templates/layout';
import { emailButton } from '@/lib/email/templates/parts';
import { heading, textToHtml } from '@/lib/email/templates/text';

export function customerVerifyEmail(firstName: string, url: string): RenderedEmail {
  const subject = 'Confirm your email for CHOP';
  const intro = `Hi ${firstName.trim() || 'there'},\n\nConfirm this email address so we can send your receipts, order updates and password resets here.`;
  const outro = 'This link works for 3 days. If you did not create a CHOP account, you can ignore this email.\n\nThe CHOP team';
  return {
    subject,
    text: `${intro}\n\nConfirm email: ${url}\n\n${outro}`,
    html: renderLayout({
      preheader: subject,
      body: heading(subject) + textToHtml(intro) + emailButton(url, 'Confirm my email') + textToHtml(outro),
    }),
  };
}
