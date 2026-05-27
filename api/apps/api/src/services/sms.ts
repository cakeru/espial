import { env } from "../config";
import { addDevMessage } from "./devMailbox";

export async function sendBookingConfirmationSMS(opts: {
  userName: string;
  refNumber: string;
  shopName: string;
  date: string;
  time: string;
  phone?: string;
}) {
  const body = `Hi ${opts.userName}! Booking ${opts.refNumber} at ${opts.shopName} on ${opts.date} at ${opts.time} is confirmed. See you there! -PurrBook`;
  const to = opts.phone ?? "(no phone on file)";

  if (!env.SEMAPHORE_API_KEY) {
    addDevMessage({ type: "sms", to, body });
    return;
  }

  // Real SMS via Semaphore (Philippines)
  const res = await fetch("https://api.semaphore.co/api/v4/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      apikey: env.SEMAPHORE_API_KEY,
      number: opts.phone,
      message: body,
      sendername: env.SEMAPHORE_SENDER_NAME,
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    console.error(`Semaphore SMS failed: ${res.status} ${err}`);
  }
}
