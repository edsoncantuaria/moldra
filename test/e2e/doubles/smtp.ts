import { createServer, type Socket } from 'node:net';

export interface ReceivedMail {
  to: string;
  text: string;
}

function decodeTextPart(data: string): string {
  const match = /Content-Type: text\/plain[\s\S]*?\r\n\r\n([\s\S]*?)\r\n--/.exec(data);
  return Buffer.from(match?.[1]?.replace(/\r\n/g, '') ?? '', 'base64').toString('utf-8');
}

function session(socket: Socket, inbox: ReceivedMail[]): void {
  let buffer = '';
  let to = '';
  let inData = false;
  const reply = (line: string) => socket.write(`${line}\r\n`);
  reply('220 dublê SMTP');
  socket.on('data', (chunk) => {
    buffer += chunk.toString('utf-8');
    for (;;) {
      const end = buffer.indexOf(inData ? '\r\n.\r\n' : '\r\n');
      if (end < 0) return;
      const piece = buffer.slice(0, end);
      buffer = buffer.slice(end + (inData ? 5 : 2));
      if (inData) {
        inData = false;
        inbox.push({ to, text: decodeTextPart(`${piece}\r\n`) });
        reply('250 aceito');
      } else if (piece.startsWith('RCPT TO:')) {
        to = piece.slice('RCPT TO:<'.length, -1);
        reply('250 ok');
      } else if (piece === 'DATA') {
        inData = true;
        reply('354 envie');
      } else if (piece === 'QUIT') {
        socket.end('221 tchau\r\n');
      } else {
        reply('250 ok');
      }
    }
  });
  socket.on('error', () => socket.destroy());
}

export function startSmtpDouble(port: number, inbox: ReceivedMail[]): void {
  createServer((socket) => session(socket, inbox)).listen(port, '127.0.0.1');
}
