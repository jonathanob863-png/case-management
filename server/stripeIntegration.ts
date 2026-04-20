/**
 * Stripe Integration — Checkout Sessions & Webhook Handler
 */
import Stripe from "stripe";
import { router, protectedProcedure } from "./_core/trpc";
import { z } from "zod";
import { rawQuery, rawExecute } from "./rawDb";
import { PLANS } from "./stripeProducts";
import type { Request, Response } from "express";
import { logger } from "./logger";

// ─── Stripe client (lazy init) ──────────────────────────────────────────────
let _stripe: Stripe | null = null;

function getStripe(): Stripe {
  if (!_stripe) {
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key) throw new Error("STRIPE_SECRET_KEY is not configured");
    _stripe = new Stripe(key, { apiVersion: "2025-04-30.basil" as any });
  }
  return _stripe;
}

// ─── Price cache ────────────────────────────────────────────────────────────
const priceCache = new Map<string, string>();

// Exchange rates for Stripe price creation (GBP base)
const STRIPE_FX: Record<string, number> = { gbp: 1, usd: 1.27, eur: 1.17, aud: 1.92, cad: 1.73, chf: 1.10 };

async function getOrCreatePrice(
  planId: string,
  interval: "month" | "year",
  currency: string = "gbp"
): Promise<string> {
  const cacheKey = `${planId}:${interval}:${currency}`;
  if (priceCache.has(cacheKey)) return priceCache.get(cacheKey)!;

  const stripe = getStripe();
  const plan = PLANS.find((p) => p.id === planId);
  if (!plan) throw new Error(`Unknown plan: ${planId}`);

  // Search for existing product
  const products = await stripe.products.search({
    query: `metadata["plan_id"]:"${planId}"`,
  });

  let productId: string;
  if (products.data.length > 0) {
    productId = products.data[0].id;
  } else {
    const product = await stripe.products.create({
      name: `TriveraCore ${plan.name}`,
      description: plan.description,
      metadata: { plan_id: planId },
    });
    productId = product.id;
  }

  // Search for existing price
  const prices = await stripe.prices.list({
    product: productId,
    active: true,
    type: "recurring",
  });

  // Flat site license — convert GBP base price to target currency
  const fxRate = STRIPE_FX[currency] || 1;
  const baseAmount =
    interval === "month" ? plan.monthlyPricePence! : plan.annualPricePence!;
  const unitAmount = Math.round(baseAmount * fxRate);
  const existing = prices.data.find(
    (p) =>
      p.recurring?.interval === interval &&
      p.unit_amount === unitAmount &&
      p.currency === currency
  );

  if (existing) {
    priceCache.set(cacheKey, existing.id);
    return existing.id;
  }

  const price = await stripe.prices.create({
    product: productId,
    unit_amount: unitAmount,
    currency,
    recurring: { interval },
    metadata: { plan_id: planId, base_currency: "gbp", fx_rate: fxRate.toString() },
  });

  priceCache.set(cacheKey, price.id);
  return price.id;
}

// ─── tRPC Router ────────────────────────────────────────────────────────────
export const stripeRouter = router({
  createCheckout: protectedProcedure
    .input(
      z.object({
        planId: z.enum(["professional", "enterprise", "intelligence"]),
        interval: z.enum(["month", "year"]).default("month"),
        currency: z.enum(["gbp", "usd", "eur", "aud", "cad", "chf"]).default("gbp"),
        tenantId: z.number().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const stripe = getStripe();
      const plan = PLANS.find((p) => p.id === input.planId)!;

      // Intelligence tier is contact-sales only
      if (!plan.monthlyPricePence) {
        throw new Error("Please contact sales for Intelligence tier pricing.");
      }

      const priceId = await getOrCreatePrice(input.planId, input.interval, input.currency);
      const origin = ctx.req.headers.origin || ctx.req.headers.referer || "";

      const session = await stripe.checkout.sessions.create({
        mode: "subscription",
        payment_method_types: ["card"],
        line_items: [{ price: priceId, quantity: 1 }],
        customer_email: ctx.user.email || undefined,
        client_reference_id: ctx.user.id.toString(),
        allow_promotion_codes: true,
        metadata: {
          user_id: ctx.user.id.toString(),
          customer_email: ctx.user.email || "",
          customer_name: ctx.user.name || "",
          plan_id: input.planId,
          plan_name: plan.name,
          tenant_id: input.tenantId?.toString() || "",
        },
        success_url: `${origin}/payment-success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/pricing`,
      });

      return { checkoutUrl: session.url };
    }),

  getPlans: protectedProcedure.query(async () => {
    return PLANS.map((p) => ({
      id: p.id,
      name: p.name,
      tagline: p.tagline,
      description: p.description,
      monthlyPrice: p.monthlyPricePence ? p.monthlyPricePence / 100 : null,
      annualPrice: p.annualPricePence ? p.annualPricePence / 100 : null,
      replacesValue: p.replacesValue,
      savingsPercent: p.savingsPercent,
      features: p.features,
      highlighted: p.highlighted || false,
      cta: p.cta,
    }));
  }),

  getPaymentHistory: protectedProcedure.query(async ({ ctx }) => {
    const rows = await rawQuery(
      `SELECT * FROM stripe_events WHERE userId = ? ORDER BY createdAt DESC LIMIT 50`,
      [ctx.user.id]
    );
    return rows;
  }),

  getSubscriptionStatus: protectedProcedure
    .input(z.object({ tenantId: z.number().optional() }).optional())
    .query(async ({ ctx }) => {
      const rows = await rawQuery(
        `SELECT t.plan, t.status, t.stripeSubscriptionId, t.stripeCustomerId, t.trialEndsAt
         FROM tenants t
         JOIN tenant_users tu ON tu.tenantId = t.id
         WHERE tu.userId = ? AND tu.status = 'active'
         ORDER BY t.createdAt DESC LIMIT 1`,
        [ctx.user.id]
      );
      if (!rows.length) return null;
      const tenant = rows[0] as any;

      if (tenant.stripeSubscriptionId) {
        try {
          const stripe = getStripe();
          const subResponse = await stripe.subscriptions.retrieve(tenant.stripeSubscriptionId);
          const sub = subResponse as any;
          return {
            plan: tenant.plan,
            status: sub.status,
            currentPeriodEnd: sub.current_period_end ? sub.current_period_end * 1000 : null,
            cancelAtPeriodEnd: sub.cancel_at_period_end,
            trialEndsAt: tenant.trialEndsAt,
          };
        } catch {
          // Stripe API error — return local data
        }
      }

      return {
        plan: tenant.plan,
        status: tenant.status,
        currentPeriodEnd: null,
        cancelAtPeriodEnd: false,
        trialEndsAt: tenant.trialEndsAt,
      };
    }),
});

// ─── Webhook Handler (Express route) ────────────────────────────────────────
export async function handleStripeWebhook(req: Request, res: Response): Promise<void> {
  const stripe = getStripe();
  const sig = req.headers["stripe-signature"] as string;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!webhookSecret) {
    logger.error("[Stripe Webhook] STRIPE_WEBHOOK_SECRET not configured");
    res.status(500).json({ error: "Webhook secret not configured" });
    return;
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
  } catch (err: any) {
    logger.error({ err: err.message }, "[Stripe Webhook] Signature verification failed:");
    res.status(400).json({ error: "Invalid signature" });
    return;
  }

  // Test event handling
  if (event.id.startsWith("evt_test_")) {
    logger.info("[Stripe Webhook] Test event detected, returning verification response");
    res.json({ verified: true });
    return;
  }

  logger.info(`[Stripe Webhook] Received event: ${event.type} (${event.id})`);

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const userId = session.metadata?.user_id;
        const planId = session.metadata?.plan_id;
        const tenantId = session.metadata?.tenant_id;

        await rawExecute(
          `INSERT INTO stripe_events (eventId, eventType, userId, stripeCustomerId, stripeSubscriptionId, planId, metadata, createdAt)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            event.id, event.type,
            userId ? parseInt(userId) : null,
            session.customer?.toString() || null,
            session.subscription?.toString() || null,
            planId || session.metadata?.addon_id || null,
            JSON.stringify(session.metadata || {}),
            Date.now(),
          ]
        );

        if (tenantId && session.customer && session.subscription) {
          await rawExecute(
            `UPDATE tenants SET stripeCustomerId = ?, stripeSubscriptionId = ?, plan = ?, status = 'active', updatedAt = ? WHERE id = ?`,
            [session.customer.toString(), session.subscription.toString(), planId || "professional", Date.now(), parseInt(tenantId)]
          );
        }

        if (userId && session.customer) {
          await rawExecute(
            `UPDATE users SET stripeCustomerId = ? WHERE id = ?`,
            [session.customer.toString(), parseInt(userId)]
          );
        }

        logger.info(`[Stripe Webhook] Checkout completed: user=${userId}, plan=${planId}`);
        break;
      }

      case "customer.subscription.updated": {
        const sub = event.data.object as Stripe.Subscription;
        await rawExecute(
          `UPDATE tenants SET status = ?, updatedAt = ? WHERE stripeSubscriptionId = ?`,
          [sub.status === "active" ? "active" : "suspended", Date.now(), sub.id]
        );
        await rawExecute(
          `INSERT INTO stripe_events (eventId, eventType, stripeCustomerId, stripeSubscriptionId, metadata, createdAt) VALUES (?, ?, ?, ?, ?, ?)`,
          [event.id, event.type, sub.customer?.toString() || null, sub.id, JSON.stringify({ status: sub.status }), Date.now()]
        );
        break;
      }

      case "customer.subscription.deleted": {
        const sub = event.data.object as Stripe.Subscription;
        await rawExecute(
          `UPDATE tenants SET status = 'cancelled', updatedAt = ? WHERE stripeSubscriptionId = ?`,
          [Date.now(), sub.id]
        );
        await rawExecute(
          `INSERT INTO stripe_events (eventId, eventType, stripeCustomerId, stripeSubscriptionId, metadata, createdAt) VALUES (?, ?, ?, ?, ?, ?)`,
          [event.id, event.type, sub.customer?.toString() || null, sub.id, JSON.stringify({ status: "cancelled" }), Date.now()]
        );
        break;
      }

      case "invoice.paid": {
        const invoicePaid = event.data.object as any;
        await rawExecute(
          `INSERT INTO stripe_events (eventId, eventType, stripeCustomerId, stripeSubscriptionId, metadata, createdAt) VALUES (?, ?, ?, ?, ?, ?)`,
          [event.id, event.type, invoicePaid.customer?.toString() || null, invoicePaid.subscription?.toString() || null, JSON.stringify({ amount_paid: invoicePaid.amount_paid, currency: invoicePaid.currency }), Date.now()]
        );
        break;
      }

      case "invoice.payment_failed": {
        const invoiceFailed = event.data.object as any;
        await rawExecute(
          `INSERT INTO stripe_events (eventId, eventType, stripeCustomerId, stripeSubscriptionId, metadata, createdAt) VALUES (?, ?, ?, ?, ?, ?)`,
          [event.id, event.type, invoiceFailed.customer?.toString() || null, invoiceFailed.subscription?.toString() || null, JSON.stringify({ amount_due: invoiceFailed.amount_due, attempt_count: invoiceFailed.attempt_count }), Date.now()]
        );
        logger.warn(`[Stripe Webhook] Payment failed for subscription: ${invoiceFailed.subscription}`);
        break;
      }

      default:
        logger.info(`[Stripe Webhook] Unhandled event type: ${event.type}`);
    }

    res.json({ received: true });
  } catch (err: any) {
    logger.error({ err: err.message }, `[Stripe Webhook] Error processing ${event.type}:`);
    res.status(500).json({ error: "Webhook processing failed" });
  }
}
