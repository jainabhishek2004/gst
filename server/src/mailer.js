import nodemailer from 'nodemailer';
import { publicClientOrigin } from './config.js';

let transporter;

function mailer() {
  if (!process.env.SMTP_HOST) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT || 587) === 465,
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS || '' }
        : undefined,
    });
  }
  return transporter;
}

export async function sendMail({ to, subject, text }) {
  const transport = mailer();
  if (!transport) return { delivered: false };
  await transport.sendMail({
    from: process.env.SMTP_FROM || 'taskflow <noreply@example.com>',
    to,
    subject,
    text,
  });
  return { delivered: true };
}

export function inviteLink(token) {
  return `${publicClientOrigin()}/invite/${token}`;
}

export function resetLink(token) {
  return `${publicClientOrigin()}/reset-password?token=${token}`;
}
