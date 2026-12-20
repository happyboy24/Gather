import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

function createTransport() {
  if (env.smtpHost) {
    return nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpPort === 465,
      auth: env.smtpUser
        ? { user: env.smtpUser, pass: env.smtpPass }
        : undefined,
    });
  }
  return null;
}

export async function sendMagicLink(email: string, link: string): Promise<void> {
  const transport = createTransport();

  if (!transport) {
    if (env.nodeEnv === 'production') {
      throw new Error('SMTP is not configured. Cannot send magic link.');
    }
    // Dev fallback: print the link to stdout so dev mode still works without SMTP
    console.log('\n────────────────────────────────────────');
    console.log(`Magic link for ${email}:`);
    console.log(link);
    console.log('────────────────────────────────────────\n');
    return;
  }

  const info = await transport.sendMail({
    from: env.emailFrom,
    to: email,
    subject: 'Your Gather login link',
    text: `Hi,\n\nClick the link below to sign in to Gather. It expires in 15 minutes.\n\n${link}\n\nIf you didn't request this, you can ignore it.`,
    html: `
      <!DOCTYPE html>
      <html>
      <body style="font-family:'DM Sans',sans-serif;background:#f5f2eb;margin:0;padding:40px 20px;">
        <div style="max-width:480px;margin:0 auto;background:#fff;border-radius:8px;padding:40px;box-shadow:0 2px 12px rgba(0,0,0,.07);">
          <div style="text-align:center;margin-bottom:28px;">
            <span style="display:inline-grid;width:38px;height:38px;place-items:center;border-radius:50%;background:#c46b50;color:#fffaf3;font-family:Georgia,serif;font-size:21px;">g.</span>
          </div>
          <h1 style="margin:0 0 8px;font-family:Georgia,serif;font-size:26px;font-weight:500;color:#24231f;text-align:center;">Sign in to Gather</h1>
          <p style="margin:0 0 28px;color:#77746d;font-size:14px;line-height:1.7;text-align:center;">Click the button below to sign in. This link expires in 15 minutes.</p>
          <div style="text-align:center;margin-bottom:28px;">
            <a href="${link}" style="display:inline-block;padding:14px 32px;background:#24231f;color:#fff;border-radius:4px;font-size:13px;font-weight:600;text-decoration:none;letter-spacing:.4px;">Sign in to Gather</a>
          </div>
          <p style="margin:0;color:#a09d95;font-size:11px;text-align:center;line-height:1.6;">If you didn't request this, you can safely ignore this email.</p>
        </div>
      </body>
      </html>
    `,
  });

  if (!info.messageId) {
    throw new Error('Email delivery failed: no message ID returned.');
  }
}
