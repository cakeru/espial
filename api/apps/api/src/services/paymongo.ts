import { env } from "../config";

const PAYMONGO_BASE = "https://api.paymongo.com/v1";

function authHeader() {
  const key = env.PAYMONGO_SECRET_KEY ?? "sk_test_placeholder";
  return "Basic " + Buffer.from(key + ":").toString("base64");
}

export interface PayMongoLink {
  id: string;
  checkoutUrl: string;
  referenceNumber: string;
}

export async function createPaymentLink(opts: {
  amountCentavos: number;
  description: string;
  referenceNumber: string;
}): Promise<PayMongoLink> {
  if (!env.PAYMONGO_SECRET_KEY) {
    // Dev mock — redirect to our own simulated checkout endpoint
    return {
      id: `mock_link_${opts.referenceNumber}`,
      checkoutUrl: `${env.APP_BASE_URL}/v1/payments/mock-checkout?ref=${opts.referenceNumber}`,
      referenceNumber: opts.referenceNumber,
    };
  }

  const res = await fetch(`${PAYMONGO_BASE}/links`, {
    method: "POST",
    headers: { Authorization: authHeader(), "Content-Type": "application/json" },
    body: JSON.stringify({
      data: {
        attributes: {
          amount: opts.amountCentavos,
          description: opts.description,
          remarks: opts.referenceNumber,
        },
      },
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`PayMongo createLink failed: ${res.status} ${err}`);
  }

  const json = (await res.json()) as { data: { id: string; attributes: { checkout_url: string; reference_number: string } } };
  return {
    id: json.data.id,
    checkoutUrl: json.data.attributes.checkout_url,
    referenceNumber: json.data.attributes.reference_number,
  };
}

export function verifyWebhookSignature(rawBody: Buffer, signature: string, secret: string): boolean {
  const crypto = require("crypto") as typeof import("crypto");
  // PayMongo signature format: t=<timestamp>,te=<hmac> (test) or t=<timestamp>,li=<hmac> (live)
  const parts: Record<string, string> = {};
  for (const pair of signature.split(",")) {
    const [k, v] = pair.split("=");
    if (k && v) parts[k] = v;
  }
  const timestamp = parts["t"];
  const hmac = parts["te"] ?? parts["li"];
  if (!timestamp || !hmac) return false;

  const payload = timestamp + "." + rawBody.toString("utf8");
  const expected = crypto.createHmac("sha256", secret).update(payload).digest("hex");
  return crypto.timingSafeEqual(Buffer.from(hmac, "hex"), Buffer.from(expected, "hex"));
}
