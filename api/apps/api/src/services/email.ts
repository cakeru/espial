import { env } from "../config";
import { addDevMessage } from "./devMailbox";

let resendClient: any = null;

async function getClient() {
  if (!env.RESEND_API_KEY) return null;
  if (!resendClient) {
    const { Resend } = await import("resend");
    resendClient = new Resend(env.RESEND_API_KEY);
  }
  return resendClient;
}

export async function sendVerificationEmail(opts: { to: string; name: string; code: string }) {
  const subject = "Verify your PurrBook account";
  const htmlBody = `
    <div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:32px;background:#faf9f6">
      <h2 style="color:#914d00;font-size:24px;margin-bottom:8px">Verify your email 🐾</h2>
      <p style="color:#303330">Hi <strong>${opts.name}</strong>,</p>
      <p style="color:#303330">Use the code below to verify your PurrBook account. It expires in <strong>10 minutes</strong>.</p>
      <div style="margin:32px 0;text-align:center">
        <span style="display:inline-block;font-size:40px;font-weight:900;letter-spacing:12px;color:#914d00;background:#fff8f0;border:2px solid #f5c89a;border-radius:12px;padding:16px 32px">${opts.code}</span>
      </div>
      <p style="color:#5d605c;font-size:13px">If you didn't create a PurrBook account, you can safely ignore this email.</p>
    </div>
  `;
  const body = `Verify your PurrBook account\n\nHi ${opts.name},\n\nYour verification code is: ${opts.code}\n\nThis code expires in 10 minutes.\n\nIf you didn't create a PurrBook account, ignore this email.`;

  const client = await getClient();
  if (!client) {
    addDevMessage({ type: "email", to: opts.to, subject, body, htmlBody });
    return;
  }
  await client.emails.send({ from: env.RESEND_FROM, to: opts.to, subject, html: htmlBody });
}

export async function sendBookingConfirmation(opts: {
  to: string;
  userName: string;
  refNumber: string;
  shopName: string;
  petName: string;
  service: string;
  date: string;
  time: string;
}) {
  const subject = `Booking Confirmed — ${opts.refNumber}`;
  const htmlBody = `
    <div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:32px;background:#faf9f6">
      <h2 style="color:#914d00;font-size:24px;margin-bottom:8px">Your booking is confirmed! 🐾</h2>
      <p style="color:#303330">Hi <strong>${opts.userName}</strong>,</p>
      <p style="color:#303330">Your appointment at <strong>${opts.shopName}</strong> has been confirmed.</p>
      <table style="width:100%;border-collapse:collapse;margin:24px 0">
        <tr><td style="padding:10px;border-bottom:1px solid #e1e3de;color:#5d605c;font-size:14px">Reference</td><td style="padding:10px;border-bottom:1px solid #e1e3de;font-weight:bold">${opts.refNumber}</td></tr>
        <tr><td style="padding:10px;border-bottom:1px solid #e1e3de;color:#5d605c;font-size:14px">Pet</td><td style="padding:10px;border-bottom:1px solid #e1e3de">${opts.petName}</td></tr>
        <tr><td style="padding:10px;border-bottom:1px solid #e1e3de;color:#5d605c;font-size:14px">Service</td><td style="padding:10px;border-bottom:1px solid #e1e3de">${opts.service}</td></tr>
        <tr><td style="padding:10px;color:#5d605c;font-size:14px">Schedule</td><td style="padding:10px">${opts.date} at ${opts.time}</td></tr>
      </table>
      <p style="color:#5d605c;font-size:13px">See you at ${opts.shopName}! Questions? Reply to this email or message them directly in PurrBook.</p>
    </div>
  `;
  const body = `Booking Confirmed — ${opts.refNumber}\n\nHi ${opts.userName},\nYour appointment at ${opts.shopName} is confirmed.\n\nPet: ${opts.petName}\nService: ${opts.service}\nDate: ${opts.date} at ${opts.time}\n\nSee you soon! 🐾`;

  const client = await getClient();
  if (!client) {
    addDevMessage({ type: "email", to: opts.to, subject, body, htmlBody });
    return;
  }

  await client.emails.send({ from: env.RESEND_FROM, to: opts.to, subject, html: htmlBody });
}

export async function sendGuestClaimEmail(opts: { to: string; name: string; claimUrl: string }) {
  const subject = "Claim your PurrBook account";
  const htmlBody = `
    <div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:32px;background:#faf9f6">
      <h2 style="color:#914d00;font-size:24px;margin-bottom:8px">Your PurrBook account is ready 🐾</h2>
      <p style="color:#303330">Hi <strong>${opts.name}</strong>,</p>
      <p style="color:#303330">A grooming shop recorded a booking for you. Click below to claim your account and set a password — you'll instantly have access to your full booking history.</p>
      <div style="margin:32px 0;text-align:center">
        <a href="${opts.claimUrl}" style="display:inline-block;background:#914d00;color:#fff;font-weight:700;font-size:16px;padding:14px 32px;border-radius:999px;text-decoration:none">Claim My Account</a>
      </div>
      <p style="color:#5d605c;font-size:13px">This link expires in <strong>24 hours</strong>. If you didn't book at a pet grooming shop recently, you can safely ignore this email.</p>
    </div>
  `;
  const body = `Claim your PurrBook account\n\nHi ${opts.name},\n\nA shop created a booking for you. Claim your account:\n${opts.claimUrl}\n\nThis link expires in 24 hours.`;

  const client = await getClient();
  if (!client) {
    addDevMessage({ type: "email", to: opts.to, subject, body, htmlBody });
    return;
  }
  await client.emails.send({ from: env.RESEND_FROM, to: opts.to, subject, html: htmlBody });
}

export async function sendBookingReminderEmail(opts: {
  to: string;
  userName: string;
  refNumber: string;
  shopName: string;
  petName: string;
  service: string;
  date: string;
  time: string;
}) {
  const subject = `Reminder: Your appointment tomorrow — ${opts.refNumber}`;
  const htmlBody = `
    <div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:32px;background:#faf9f6">
      <h2 style="color:#914d00;font-size:24px;margin-bottom:8px">Don't forget — your appointment is tomorrow! 🐾</h2>
      <p style="color:#303330">Hi <strong>${opts.userName}</strong>,</p>
      <p style="color:#303330">Just a friendly reminder that <strong>${opts.petName}</strong>'s appointment at <strong>${opts.shopName}</strong> is tomorrow.</p>
      <table style="width:100%;border-collapse:collapse;margin:24px 0">
        <tr><td style="padding:10px;border-bottom:1px solid #e1e3de;color:#5d605c;font-size:14px">Reference</td><td style="padding:10px;border-bottom:1px solid #e1e3de;font-weight:bold">${opts.refNumber}</td></tr>
        <tr><td style="padding:10px;border-bottom:1px solid #e1e3de;color:#5d605c;font-size:14px">Service</td><td style="padding:10px;border-bottom:1px solid #e1e3de">${opts.service}</td></tr>
        <tr><td style="padding:10px;color:#5d605c;font-size:14px">Schedule</td><td style="padding:10px">${opts.date} at ${opts.time}</td></tr>
      </table>
      <p style="color:#5d605c;font-size:13px">See you tomorrow at ${opts.shopName}!</p>
    </div>
  `;
  const body = `Reminder: Your appointment at ${opts.shopName} is tomorrow.\n\nRef: ${opts.refNumber}\nService: ${opts.service}\nDate: ${opts.date} at ${opts.time}`;

  const client = await getClient();
  if (!client) {
    addDevMessage({ type: "email", to: opts.to, subject, body, htmlBody });
    return;
  }
  await client.emails.send({ from: env.RESEND_FROM, to: opts.to, subject, html: htmlBody });
}
