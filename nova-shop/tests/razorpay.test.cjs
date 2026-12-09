const assert = require('node:assert/strict');
const { createHmac } = require('node:crypto');
const { test } = require('node:test');
const {
  createRazorpayOrder,
  fetchRazorpayPayment,
  verifyCheckoutSignature,
  verifyWebhookSignature,
} = require('../src/lib/razorpay.ts');

test('checkout uses matching credentials for test and live payments', async context => {
  const apiSecret = 'fixture-api-secret';
  const webhookSecret = 'fixture-webhook-secret';
  process.env.RAZORPAY_KEY_SECRET = apiSecret;
  process.env.RAZORPAY_WEBHOOK_SECRET = webhookSecret;
  const fetch = context.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(
      options.headers.Authorization,
      'Basic ' + Buffer.from(process.env.RAZORPAY_KEY_ID + ':' + apiSecret).toString('base64'),
    );
    if (url === 'https://api.razorpay.com/v1/orders') {
      assert.deepEqual(JSON.parse(options.body), { amount: 199800, currency: 'INR', receipt: 'fixture' });
      return Response.json({ id: 'order_fixture', amount: 199800, currency: 'INR' });
    }
    assert.equal(url, 'https://api.razorpay.com/v1/payments/pay_fixture');
    return Response.json({ id: 'pay_fixture', status: 'captured' });
  });

  const sign = (value, secret) => createHmac('sha256', secret).update(value).digest('hex');
  const raw = Buffer.from('{"event":"payment.captured"}');
  const signature = sign('order_fixture|pay_fixture', apiSecret);
  for (const mode of ['test', 'live']) {
    if (mode === 'test') delete process.env.RAZORPAY_MODE;
    else process.env.RAZORPAY_MODE = mode;
    process.env.RAZORPAY_KEY_ID = 'rzp_' + mode + '_fixture';
    assert.equal(await createRazorpayOrder(199800, 'fixture'), 'order_fixture');
    assert.equal((await fetchRazorpayPayment('pay_fixture')).status, 'captured');
    assert.equal(verifyCheckoutSignature('order_fixture', 'pay_fixture', signature), true);
    assert.equal(verifyCheckoutSignature('order_other', 'pay_fixture', signature), false);
    assert.equal(verifyWebhookSignature(raw, sign(raw, webhookSecret)), true);
    assert.equal(verifyWebhookSignature(raw, sign(raw, apiSecret)), false);
  }

  for (const mode of [undefined, 'test', 'invalid']) {
    if (mode === undefined) delete process.env.RAZORPAY_MODE;
    else process.env.RAZORPAY_MODE = mode;
    await assert.rejects(createRazorpayOrder(199800, 'fixture'), /Payments are unavailable/);
  }
  process.env.RAZORPAY_MODE = 'live';
  delete process.env.RAZORPAY_WEBHOOK_SECRET;
  await assert.rejects(createRazorpayOrder(199800, 'fixture'), /Payments are unavailable/);
  assert.equal(fetch.mock.callCount(), 4);
});
