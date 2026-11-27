import type { RenderedEmail } from '@/lib/email/types';
import { renderLayout } from '@/lib/email/templates/layout';
import { emailButton } from '@/lib/email/templates/parts';
import { heading, textToHtml } from '@/lib/email/templates/text';

export interface VendorAccessInput {
  kind: 'invite' | 'reset';
  firstName: string;
  businessName: string;
  url: string;
}

export function vendorAccessEmail({ kind, firstName, businessName, url }: VendorAccessInput): RenderedEmail {
  const name = firstName.trim() || 'there';
  const subject = kind === 'invite' ? `Set up ${businessName} on CHOP` : 'Reset your CHOP vendor password';
  const intro =
    kind === 'invite'
      ? `Hi ${name},\n\nGood news: ${businessName} has been approved for CHOP. Create your password to set up your page, add your menu and start receiving orders.`
      : `Hi ${name},\n\nWe received a request to reset the password for ${businessName} on CHOP. Use the button below to choose a new one.`;
  const outro =
    kind === 'invite'
      ? 'This link works for 7 days. If it expires, reply to this email and we will send a new one.'
      : 'This link works for 7 days. If you did not ask for this, you can ignore this email.';
  const button = kind === 'invite' ? 'Set up my vendor page' : 'Choose a new password';

  return {
    subject,
    text: `${intro}\n\n${button}: ${url}\n\n${outro}\n\nThe CHOP team`,
    html: renderLayout({
      preheader: subject,
      body: heading(subject) + textToHtml(intro) + emailButton(url, button) + textToHtml(`${outro}\n\nThe CHOP team`),
    }),
  };
}
