import nodemailer from 'nodemailer';
import { env } from '../config/env';
import { logger } from '../utils/logger';

export interface ResetEmailPayload {
  to: string;
  name: string;
  resetUrl: string;
  expiresMinutes: number;
}

export interface EmailSendResult {
  delivered: boolean;
  mode: 'smtp' | 'disabled';
}

export interface EmailSender {
  sendPasswordResetEmail(payload: ResetEmailPayload): Promise<EmailSendResult>;
}

let customSender: EmailSender | null = null;

export function setEmailSender(sender: EmailSender | null) {
  customSender = sender;
}

function createTransport() {
  if (!env.SMTP_HOST) return null;
  return nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    auth: env.SMTP_USER && env.SMTP_PASS ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 10_000,
  });
}

export async function sendPasswordResetEmail(payload: ResetEmailPayload): Promise<EmailSendResult> {
  if (customSender) return customSender.sendPasswordResetEmail(payload);

  const transporter = createTransport();
  if (!transporter) {
    logger.warn('SMTP not configured; password reset email not sent', { mode: 'disabled' });
    return { delivered: false, mode: 'disabled' };
  }

  await transporter.sendMail({
    from: env.SMTP_FROM,
    to: payload.to,
    subject: 'Reset your Vinxa password',
    text: [
      `Hi ${payload.name},`,
      '',
      `You requested a password reset for your Vinxa account.`,
      `Open the link below within ${payload.expiresMinutes} minutes to set a new password:`,
      payload.resetUrl,
      '',
      'If you did not request this, you can safely ignore this email.',
    ].join('\n'),
  });

  logger.info('Password reset email dispatched', { mode: 'smtp' });
  return { delivered: true, mode: 'smtp' };
}
