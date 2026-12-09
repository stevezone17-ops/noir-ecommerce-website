import { createHmac, timingSafeEqual } from "node:crypto";

export function razorpayConfig() {
  const mode = process.env.RAZORPAY_MODE ?? "test";
  const publicKey = process.env.RAZORPAY_KEY_ID;
  const secret = process.env.RAZORPAY_KEY_SECRET;
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if ((mode !== "test" && mode !== "live") ||
      !publicKey?.match(new RegExp(`^rzp_${mode}_[A-Za-z0-9]+$`)) ||
      !secret?.trim() || !webhookSecret?.trim()) return null;
  return { mode, publicKey, secret, webhookSecret };
}

export function requireRazorpay() {
  const config = razorpayConfig();
  if (!config) throw new Error("Payments are unavailable.");
  return config;
}

function safeEqualHex(actual: string, expected: string): boolean {
  if (!/^[a-f0-9]{64}$/i.test(actual)) return false;
  const a = Buffer.from(actual, "hex");
  const b = Buffer.from(expected, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

export function verifyCheckoutSignature(orderId: string, paymentId: string, signature: string): boolean {
  const { secret } = requireRazorpay();
  const expected = createHmac("sha256", secret).update(orderId + "|" + paymentId).digest("hex");
  return safeEqualHex(signature, expected);
}

export function verifyWebhookSignature(rawBody: Buffer, signature: string): boolean {
  const { webhookSecret: secret } = requireRazorpay();
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  return safeEqualHex(signature, expected);
}

export async function createRazorpayOrder(amountPaise: number, receipt: string) {
  const { publicKey, secret } = requireRazorpay();
  if (!Number.isSafeInteger(amountPaise) || amountPaise <= 0) throw new Error("Invalid amount");
  const response = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: "Basic " + Buffer.from(publicKey + ":" + secret).toString("base64"),
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ amount: amountPaise, currency: "INR", receipt }),
    signal: AbortSignal.timeout(8000), cache: "no-store"
  });
  if (!response.ok) throw new Error("Razorpay order creation failed");
  const order: unknown = await response.json();
  if (!order || typeof order !== "object" || !("id" in order) || typeof order.id !== "string" || !/^order_[A-Za-z0-9]+$/.test(order.id) ||
      !("amount" in order) || order.amount !== amountPaise || !("currency" in order) || order.currency !== "INR") throw new Error("Invalid Razorpay response");
  return order.id;
}

export async function fetchRazorpayPayment(id: string): Promise<unknown> {
  const { publicKey, secret } = requireRazorpay();
  const auth = Buffer.from(publicKey + ':' + secret).toString('base64');
  const response = await fetch('https://api.razorpay.com/v1/payments/' + encodeURIComponent(id), {
    headers: {Authorization:'Basic ' + auth}, cache:'no-store', signal:AbortSignal.timeout(8000)
  });
  if (!response.ok) throw Error('Payment lookup unavailable.');
  return response.json();
}
