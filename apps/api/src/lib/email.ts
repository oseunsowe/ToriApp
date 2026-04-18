/**
 * Email transport — Nodemailer with SMTP (Gmail/SendGrid/any SMTP).
 * All emails are sent in the background; failures are logged, not thrown.
 */
import nodemailer from 'nodemailer';

// ─── Transport ────────────────────────────────────────────────────────────────

function getTransport() {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST ?? 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

const FROM = process.env.SMTP_FROM ?? 'Toriapp <no-reply@toriapp.ng>';

// ─── Helpers ──────────────────────────────────────────────────────────────────

async function send(to: string, subject: string, html: string) {
  if (process.env.NODE_ENV === 'test') return; // no emails in test
  try {
    const transport = getTransport();
    await transport.sendMail({ from: FROM, to, subject, html });
  } catch (err) {
    console.error('[Email] send failed:', err);
  }
}

function toriTemplate(title: string, body: string) {
  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#0D0D0D;font-family:'Inter',Arial,sans-serif">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0D0D0D">
    <tr><td align="center" style="padding:40px 16px">
      <table width="480" cellpadding="0" cellspacing="0" style="background:#111111;border-radius:16px;border:1px solid #1A1A1A">
        <tr>
          <td style="padding:32px 32px 0 32px;text-align:center">
            <span style="font-size:24px;font-weight:700;color:#FFFFFF">Tori</span><span style="font-size:24px;font-weight:700;color:#00C896">app</span>
          </td>
        </tr>
        <tr>
          <td style="padding:24px 32px 8px 32px">
            <h1 style="color:#FFFFFF;font-size:20px;font-weight:600;margin:0 0 16px">${title}</h1>
            ${body}
          </td>
        </tr>
        <tr>
          <td style="padding:24px 32px 32px 32px;border-top:1px solid #1A1A1A;color:#555555;font-size:12px;text-align:center">
            Toriapp · Synlix Tech Hub, Abuja 🇳🇬 · <a href="https://toriapp.ng" style="color:#00C896;text-decoration:none">toriapp.ng</a>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

// ─── Email templates ──────────────────────────────────────────────────────────

export async function sendEmailVerification(to: string, name: string, token: string) {
  const link = `${process.env.APP_URL ?? 'http://localhost:3001'}/auth/email/verify/${token}`;
  await send(
    to,
    'Verify your Toriapp email',
    toriTemplate(
      'Verify your email address',
      `<p style="color:#AAAAAA;font-size:15px;line-height:1.6">Hi ${name}, click the button below to verify your email. This link expires in 24 hours.</p>
      <a href="${link}" style="display:block;background:#00C896;color:#0D0D0D;text-decoration:none;text-align:center;padding:14px 24px;border-radius:12px;font-weight:700;font-size:16px;margin:24px 0">${link}</a>
      <p style="color:#555555;font-size:12px">If you didn't create a Toriapp account, ignore this email.</p>`
    )
  );
}

export async function sendPasswordResetEmail(to: string, name: string, token: string) {
  const link = `${process.env.APP_URL ?? 'http://localhost:3001'}/auth/email/reset-password/${token}`;
  await send(
    to,
    'Reset your Toriapp password',
    toriTemplate(
      'Password reset request',
      `<p style="color:#AAAAAA;font-size:15px;line-height:1.6">Hi ${name}, someone (hopefully you) requested a password reset. Click below — link expires in 1 hour.</p>
      <a href="${link}" style="display:block;background:#00C896;color:#0D0D0D;text-decoration:none;text-align:center;padding:14px 24px;border-radius:12px;font-weight:700;font-size:16px;margin:24px 0">Reset Password</a>
      <p style="color:#555555;font-size:12px">Didn't request this? Your account is safe — ignore this email.</p>`
    )
  );
}

export async function sendNewDeviceAlert(to: string, name: string, deviceName: string, ip: string) {
  await send(
    to,
    '⚠️ New device signed in to your Toriapp',
    toriTemplate(
      'New sign-in detected',
      `<p style="color:#AAAAAA;font-size:15px;line-height:1.6">Hi ${name}, a new device just signed in to your account.</p>
      <table style="background:#0D0D0D;border-radius:8px;padding:16px;width:100%;margin:16px 0">
        <tr><td style="color:#888888;font-size:13px;padding:4px 0">Device</td><td style="color:#FFFFFF;font-size:13px">${deviceName}</td></tr>
        <tr><td style="color:#888888;font-size:13px;padding:4px 0">IP Address</td><td style="color:#FFFFFF;font-size:13px">${ip}</td></tr>
      </table>
      <p style="color:#AAAAAA;font-size:14px">If this wasn't you, secure your account immediately by logging out all devices.</p>`
    )
  );
}
