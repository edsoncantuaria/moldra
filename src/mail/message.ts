export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export interface MailEnvelope {
  fromHeader: string;
  fromAddress: string;
}

const HEADER_BREAK = /[\r\n]/;

export function assertSafeHeader(value: string, label: string): string {
  if (HEADER_BREAK.test(value)) throw new Error(`Cabeçalho inválido em ${label}.`);
  return value.trim();
}

export function parseFromAddress(from: string): MailEnvelope {
  const safe = assertSafeHeader(from, 'From');
  const match = /<([^<>\s]+@[^<>\s]+)>\s*$/.exec(safe);
  const address = match?.[1] ?? safe;
  if (!/^[^\s@<>]+@[^\s@<>]+$/.test(address)) throw new Error('Remetente de e-mail inválido.');
  return { fromHeader: safe, fromAddress: address };
}

function toBase64(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

function foldBase64(value: string): string {
  return (toBase64(value).match(/.{1,76}/g) ?? ['']).join('\r\n');
}

export function encodeSubject(subject: string): string {
  return `=?UTF-8?B?${toBase64(assertSafeHeader(subject, 'Subject'))}?=`;
}

export function buildMimeMessage(
  envelope: MailEnvelope,
  msg: MailMessage,
  messageId: string,
  date: Date,
): string {
  const to = assertSafeHeader(msg.to, 'To');
  const boundary = `moldra-${messageId}`;
  const part = (type: string, body: string) =>
    [
      `--${boundary}`,
      `Content-Type: ${type}; charset=UTF-8`,
      'Content-Transfer-Encoding: base64',
      '',
      foldBase64(body),
    ].join('\r\n');
  return [
    `From: ${envelope.fromHeader}`,
    `To: ${to}`,
    `Subject: ${encodeSubject(msg.subject)}`,
    `Date: ${date.toUTCString()}`,
    `Message-ID: <${messageId}@${envelope.fromAddress.split('@')[1] ?? 'moldra'}>`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    '',
    part('text/plain', msg.text),
    part('text/html', msg.html),
    `--${boundary}--`,
    '',
  ].join('\r\n');
}

export function dotStuff(data: string): string {
  return data.replace(/^\./gm, '..');
}
