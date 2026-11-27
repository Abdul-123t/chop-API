import type { RenderedEmail } from '@/lib/email/types';
import { renderLayout } from '@/lib/email/templates/layout';
import { emailButton } from '@/lib/email/templates/parts';
import { heading, textToHtml } from '@/lib/email/templates/text';

export function customerResetEmail(firstName: string, url: string): RenderedEmail {
  const subject = 'Reset your CHOP password';
  const intro = `Hi ${firstName.trim() || 'there'},\n\nWe received a request to reset your CHOP password. Use the button below to choose a new one.`;
  const outro = 'This link works for 2 hours. If you did not ask for this, you can ignore this email.\n\nThe CHOP team';
  return {
    subject,
    text: `${intro}\n\nChoose a new password: ${url}\n\n${outro}`,
    html: renderLayout({
      preheader: subject,
      body: heading(subject) + textToHtml(intro) + emailButton(url, 'Choose a new password') + textToHtml(outro),
    }),
  };
}
