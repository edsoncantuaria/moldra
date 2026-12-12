import { buildMimeMessage, dotStuff, parseFromAddress, type MailMessage } from './message';

export type SmtpSecurity = 'starttls' | 'tls' | 'none';

export interface SmtpSettings {
  host: string;
  port: number;
  security: SmtpSecurity;
  user: string;
  pass: string;
  from: string;
}

export interface SmtpSocket {
  readable: ReadableStream<Uint8Array>;
  writable: WritableStream<Uint8Array>;
  startTls(): SmtpSocket;
  close(): Promise<void>;
}

export type SmtpConnect = (settings: SmtpSettings) => Promise<SmtpSocket>;

const TIMEOUT_MS = 15_000;

export class SmtpError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SmtpError';
  }
}

export const connectWithWorkerSockets: SmtpConnect = async (settings) => {
  const { connect } = await import('cloudflare:sockets');
  const secureTransport =
    settings.security === 'tls' ? 'on' : settings.security === 'starttls' ? 'starttls' : 'off';
  return connect(
    { hostname: settings.host, port: settings.port },
    { secureTransport, allowHalfOpen: false },
  ) as unknown as SmtpSocket;
};

interface SmtpReply {
  code: number;
  text: string;
}

class SmtpSession {
  private reader: ReadableStreamDefaultReader<Uint8Array>;
  private writer: WritableStreamDefaultWriter<Uint8Array>;
  private buffer = '';
  private readonly decoder = new TextDecoder();
  private readonly encoder = new TextEncoder();

  constructor(private socket: SmtpSocket) {
    this.reader = socket.readable.getReader();
    this.writer = socket.writable.getWriter();
  }

  async reply(): Promise<SmtpReply> {
    const lines: string[] = [];
    for (;;) {
      const line = await this.readLine();
      lines.push(line);
      if (/^\d{3} /.test(line) || /^\d{3}$/.test(line)) {
        return { code: Number(line.slice(0, 3)), text: lines.join('\n') };
      }
    }
  }

  async command(line: string, expected: number[]): Promise<SmtpReply> {
    await this.write(`${line}\r\n`);
    return this.expect(expected, line.split(' ')[0] ?? line);
  }

  async expect(expected: number[], step: string): Promise<SmtpReply> {
    const res = await this.reply();
    if (!expected.includes(res.code)) {
      throw new SmtpError(`SMTP recusou ${step}: ${res.text.slice(0, 200)}`);
    }
    return res;
  }

  async write(data: string): Promise<void> {
    await this.writer.write(this.encoder.encode(data));
  }

  upgradeToTls(): void {
    this.reader.releaseLock();
    this.writer.releaseLock();
    this.socket = this.socket.startTls();
    this.reader = this.socket.readable.getReader();
    this.writer = this.socket.writable.getWriter();
    this.buffer = '';
  }

  async close(): Promise<void> {
    try {
      await this.socket.close();
    } catch {
      // conexão já encerrada pelo servidor
    }
  }

  private async readLine(): Promise<string> {
    for (;;) {
      const idx = this.buffer.indexOf('\r\n');
      if (idx >= 0) {
        const line = this.buffer.slice(0, idx);
        this.buffer = this.buffer.slice(idx + 2);
        return line;
      }
      const { value, done } = await this.reader.read();
      if (done) throw new SmtpError('Conexão SMTP encerrada pelo servidor.');
      this.buffer += this.decoder.decode(value, { stream: true });
    }
  }
}

function withTimeout<T>(work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new SmtpError('Tempo esgotado falando com o servidor SMTP.')),
      TIMEOUT_MS,
    );
  });
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer));
}

async function deliver(
  session: SmtpSession,
  settings: SmtpSettings,
  msg: MailMessage,
): Promise<void> {
  const envelope = parseFromAddress(settings.from);
  await session.expect([220], 'a saudação');
  const ehloName = 'moldra';
  let ehlo = await session.command(`EHLO ${ehloName}`, [250]);
  if (settings.security === 'starttls') {
    await session.command('STARTTLS', [220]);
    session.upgradeToTls();
    ehlo = await session.command(`EHLO ${ehloName}`, [250]);
  }
  if (settings.user) {
    const mechanisms = ehlo.text.toUpperCase();
    if (!mechanisms.includes('AUTH')) {
      throw new SmtpError('O servidor SMTP não oferece autenticação, mas SMTP_USER foi definido.');
    }
    const token = btoa(`\0${settings.user}\0${settings.pass}`);
    await session.command(`AUTH PLAIN ${token}`, [235]);
  }
  await session.command(`MAIL FROM:<${envelope.fromAddress}>`, [250]);
  await session.command(`RCPT TO:<${msg.to}>`, [250, 251]);
  await session.command('DATA', [354]);
  const messageId = crypto.randomUUID();
  const mime = buildMimeMessage(envelope, msg, messageId, new Date());
  await session.write(`${dotStuff(mime)}\r\n.\r\n`);
  await session.expect([250], 'a mensagem');
  await session.write('QUIT\r\n');
}

export async function sendViaSmtp(
  settings: SmtpSettings,
  msg: MailMessage,
  connect: SmtpConnect = connectWithWorkerSockets,
): Promise<void> {
  const socket = await withTimeout(connect(settings));
  const session = new SmtpSession(socket);
  try {
    await withTimeout(deliver(session, settings, msg));
  } finally {
    await session.close();
  }
}
