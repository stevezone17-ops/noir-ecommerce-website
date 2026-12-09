# NOIR checkout

Configure the database and customer accounts as described in README.md. Run all checked-in migrations with `npx prisma migrate deploy`. Set `RAZORPAY_MODE=test` for staging with matching `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET`. An unset mode defaults to test. The public key reaches Razorpay Checkout and both secrets stay on the server. Enable automatic payment capture and subscribe the public HTTPS endpoint `/api/razorpay/webhook` to `payment.captured` and `payment.failed` in the corresponding dashboard mode.

The shopping bag leads to /checkout. Sign in before placing an order. Shipping within India costs ₹99, with free shipping on subtotals above ₹2,999. All catalog prices and order snapshots are calculated on the server in paise. Account → Order history shows the customer's orders. The confirmation page doubles as the order detail view.

A checkout retry with the same account, details, and browser checkout key reuses the gateway order. Payment dismissal leaves an unpaid order available to resume or cancel. An invalid callback cannot confirm an order. A correctly signed callback still requires a gateway lookup showing an exact INR capture. The signed webhook can confirm independently. A late capture takes precedence over local cancellation. Failed attempts are recorded without overwriting a confirmed payment.

For fulfillment, a trusted operator with database access runs `node --env-file=.env scripts/fulfillment.mjs ORDER_ID PROCESSING` and then advances to SHIPPED (supply a tracking number as the final argument) and DELIVERED in sequence. The [admin dashboard](ADMIN.md) also supports these transitions. Use the database ID after the NOIR- prefix. Customer-facing pages cannot advance fulfillment.

## Launch for real sales

1. Complete merchant activation with Razorpay. Use a separate production PostgreSQL database and deployment, then apply the migrations and set `SITE_URL` to the production HTTPS origin. Keep staging orders, stock, and payment events in the staging database. [Razorpay activation and payment modes](https://razorpay.com/blog/instant-payment-gateway-activation-india/)
2. Verify the products and photos you can sell, enter actual variant stock and supplier costs, and make your shipping, returns, refunds, and support terms available to customers. Checkout accepts Indian shipping addresses. Compare the expected contribution per order against product cost, shipping, packaging, gateway fees, returns, applicable taxes, and customer acquisition before choosing prices. The admin product margin uses recorded purchase costs, so use your actual operating costs for pricing.
3. In the production deployment's secret settings, set `RAZORPAY_MODE=live`, the live `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`, and the secret for the live webhook. Configure live capture and webhook delivery as described above. [Razorpay webhook guidance](https://razorpay.com/blog/payment-gateway-webhooks-india/)
4. Before sending customers to checkout, place a controlled live order and verify its INR total, capture, webhook delivery, NOIR order status, stock, and fulfillment. Verify refunds and settlement in the Razorpay dashboard. Reconcile refunds with your order records because the storefront only processes capture and failure events.

## Integration checks

Run `node --experimental-strip-types --test tests/razorpay.test.cjs` to check payment modes and signatures without a database or Razorpay account.

Use an isolated PostgreSQL database. Apply the migrations, run `npm run build` and `npm test`. In a separate test environment set `RAZORPAY_MODE=test` and three disposable random fixture credentials (prefix the public ID with rzp_test_). With these variables and DATABASE_URL exported, run:

```sh
node --require ./tests/gateway.cjs node_modules/next/dist/bin/next start -p 3186
```

From another shell with the same fixture variables, run `python tests/checkout.py` using Python Playwright and Chromium (set CHROMIUM_PATH if needed). The test creates disposable accounts and orders. It substitutes both the Razorpay API and hosted checkout widget. An actual Razorpay test transaction and delivery to a publicly reachable webhook require merchant test credentials and a configured dashboard.
