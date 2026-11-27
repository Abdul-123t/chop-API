import { BRAND } from '@/lib/email/templates/brand';
import { escapeHtml } from '@/lib/email/templates/text';

export function emailButton(url: string, label: string): string {
  return `<p style="margin:20px 0;"><a href="${escapeHtml(url)}" style="display:inline-block;background:${BRAND.orange};color:${BRAND.charcoal};font-weight:700;font-size:15px;text-decoration:none;padding:12px 22px;border-radius:999px;">${escapeHtml(label)}</a></p>`;
}

export function emailRows(rows: ReadonlyArray<readonly [string, string]>): string {
  const filled = rows.filter(([, value]) => value.trim() !== '');
  const body = filled
    .map(
      ([label, value]) =>
        `<tr><td style="padding:6px 12px 6px 0;font-size:13px;color:${BRAND.muted};vertical-align:top;white-space:nowrap;">${escapeHtml(
          label
        )}</td><td style="padding:6px 0;font-size:14px;color:${BRAND.charcoal};font-weight:600;">${escapeHtml(value)}</td></tr>`
    )
    .join('');
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 8px;">${body}</table>`;
}

export function rowsText(rows: ReadonlyArray<readonly [string, string]>): string {
  return rows
    .filter(([, value]) => value.trim() !== '')
    .map(([label, value]) => `${label}: ${value}`)
    .join('\n');
}

export function formatNaira(amount: number): string {
  return `₦${amount.toLocaleString('en-NG')}`;
}
