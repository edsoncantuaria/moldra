import type { MailMessage } from './message';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function actionEmail(params: {
  to: string;
  subject: string;
  intro: string;
  url: string;
  footer: string;
}): MailMessage {
  const { intro, url, footer } = params;
  return {
    to: params.to,
    subject: params.subject,
    text: `${intro}\n\n${url}\n\n${footer}\n`,
    html: `<p>${escapeHtml(intro)}</p><p><a href="${escapeHtml(url)}">${escapeHtml(url)}</a></p><p>${escapeHtml(footer)}</p>`,
  };
}
