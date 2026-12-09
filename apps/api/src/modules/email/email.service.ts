import nodemailer from 'nodemailer';
import { config } from '../../config/index.js';

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface EmailService {
  send(message: EmailMessage): Promise<void>;
}

export function createSmtpEmailService(): EmailService {
  const transporter = nodemailer.createTransport({
    host: config.email.host,
    port: config.email.port,
    secure: config.email.port === 465,
    auth:
      config.email.user && config.email.pass
        ? { user: config.email.user, pass: config.email.pass }
        : undefined,
  });

  return {
    async send(message) {
      if (config.isTest) {
        return;
      }
      await transporter.sendMail({
        from: config.email.from,
        to: message.to,
        subject: message.subject,
        text: message.text,
        html: message.html,
      });
    },
  };
}

export const defaultEmailService = createSmtpEmailService();
