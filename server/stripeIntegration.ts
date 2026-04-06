/**
 * Stripe Integration — Checkout Sessions & Webhook Handler
 */
import Stripe from "stripe";
import { router, protectedProcedure } from "./_core/trpc";
import { z } from "zod";
import { rawQuery, rawExecute } from "./rawDb";
import { PLANS, ADDONS } from "./stripeProducts";
import type { Request, Response } from "express";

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

async function getOrCreatePrice(
  planId: string,
  interval: "month" | "year"
): Promise<string> {
  const cacheKey = `${planId}:${interval}`;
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
      name: plan.name,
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

  const unitAmount =
    interval === "month" ? plan.monthlyPricePence : plan.annualPricePence;
  const existing = prices.data.find(
    (p) =>
      p.recurring?.interval === interval &&
      p.unit_amount === unitAmount &&
      p.currency === "gbp"
  );

  if (existing) {
    priceCache.set(cacheKey, existing.id);
    return existing.id;
  }

  const price = await stripe.prices.create({
    product: productId,
    unit_amount: unitAmount,
    currency: "gbp",
    recurring: { interval },
    metadata: { plan_id: planId },
  });

  priceCache.set(cacheKey, price.id);
  return price.id;
}

// ─── tRPC Router ────────────────────────────────────────────────────────────
export const stripeRouter = router({
  createCheckout: protectedProcedure
    .input(
      z.object({
        planId: z.enum(["starter", "professional"]),
        interval: z.enum(["month", "year"]).default("month"),
        tenantId: z.number().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const stripe = getStripe();
      const priceId = await getOrCreatePrice(input.planId, input.interval);
      const plan = PLANS.find((p) => p.id === input.planId)!;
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
          seats: plan.seats.toString(),
          tenant_id: input.tenantId?.toString() || "",
        },
        success_url: `${origin}/payment-success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/pricing`,
      });

      return { checkoutUrl: session.url };
    }),

  createAddonCheckout: protectedProcedure
    .input(
      z.object({
        addonId: z.string(),
        tenantId: z.number().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const stripe = getStripe();
      const addon = ADDONS.find((a) => a.id === input.addonId);
      if (!addon) throw new Error(`Unknown addon: ${input.addonId}`);
      const origin = ctx.req.headers.origin || ctx.req.headers.referer || "";

      const products = await stripe.products.search({
        query: `metadata["addon_id"]:"${input.addonId}"`,
      });

      let productId: string;
      if (products.data.length > 0) {
        productId = products.data[0].id;
      } else {
        const product = await stripe.products.create({
          name: addon.name,
          description: addon.description,
          metadata: { addon_id: input.addonId },
        });
        productId = product.id;
      }

      const prices = await stripe.prices.list({
        product: productId,
        active: true,
      });
      let priceId: string;
      const existing = prices.data.find(
        (p) =>
          p.unit_amount === addon.monthlyPricePence && p.currency === "gbp"
      );
      if (existing) {
        priceId = existing.id;
      } else {
        const price = await stripe.prices.create({
          product: productId,
          unit_amount: addon.monthlyPricePence,
          currency: "gbp",
          recurring: { interval: "month" },
          metadata: { addon_id: input.addonId },
        });
        priceId = price.id;
      }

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
          addon_id: input.addonId,
          addon_name: addon.name,
          tenant_id: input.tenantId?.toString() || "",
        },
        success_url: `${origin}/payment-success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/pricing`,
      });

      return { checkoutUrl: session.url };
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
    console.error("[Stripe Webhook] STRIPE_WEBHOOK_SECRET not configured");
    res.status(500).json({ error: "Webhook secret not configured" });
    return;
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
  } catch (err: any) {
    console.error("[Stripe Webhook] Signature verification failed:", err.message);
    res.status(400).json({ error: "Invalid signature" });
    return;
  }

  // Test event handling
  if (event.id.startsWith("evt_test_")) {
    console.log("[Stripe Webhook] Test event detected, returning verification response");
    res.json({ verified: true });
    return;
  }

  console.log(`[Stripe Webhook] Received event: ${event.type} (${event.id})`);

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

        console.log(`[Stripe Webhook] Checkout completed: user=${userId}, plan=${planId}`);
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
        console.warn(`[Stripe Webhook] Payment failed for subscription: ${invoiceFailed.subscription}`);
        break;
      }

      default:
        console.log(`[Stripe Webhook] Unhandled event type: ${event.type}`);
    }

    res.json({ received: true });
  } catch (err: any) {
    console.error(`[Stripe Webhook] Error processing ${event.type}:`, err.message);
    res.status(500).json({ error: "Webhook processing failed" });
  }
}
