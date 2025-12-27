/**
 * Stripe Server-Side Client
 *
 * This module provides the Stripe client and helper functions for billing operations.
 * Only use this on the server side - never import in client components.
 */

import Stripe from 'stripe';

// Initialize Stripe client
export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2024-11-20.acacia',
  typescript: true,
});

// Price ID mappings from environment
export const STRIPE_PRICES = {
  pro: {
    monthly: process.env.STRIPE_PRICE_PRO_MONTHLY || '',
    yearly: process.env.STRIPE_PRICE_PRO_YEARLY || '',
  },
  enterprise: {
    monthly: process.env.STRIPE_PRICE_ENTERPRISE_MONTHLY || '',
    yearly: process.env.STRIPE_PRICE_ENTERPRISE_YEARLY || '',
  },
} as const;

// All valid price IDs for validation
export const VALID_PRICE_IDS = [
  STRIPE_PRICES.pro.monthly,
  STRIPE_PRICES.pro.yearly,
  STRIPE_PRICES.enterprise.monthly,
  STRIPE_PRICES.enterprise.yearly,
].filter(Boolean);

/**
 * Get plan name from Stripe price ID
 */
export function getPlanFromPriceId(priceId: string): 'pro' | 'enterprise' | null {
  if (priceId === STRIPE_PRICES.pro.monthly || priceId === STRIPE_PRICES.pro.yearly) {
    return 'pro';
  }
  if (priceId === STRIPE_PRICES.enterprise.monthly || priceId === STRIPE_PRICES.enterprise.yearly) {
    return 'enterprise';
  }
  return null;
}

/**
 * Get billing interval from Stripe price ID
 */
export function getBillingInterval(priceId: string): 'monthly' | 'yearly' | null {
  if (priceId === STRIPE_PRICES.pro.monthly || priceId === STRIPE_PRICES.enterprise.monthly) {
    return 'monthly';
  }
  if (priceId === STRIPE_PRICES.pro.yearly || priceId === STRIPE_PRICES.enterprise.yearly) {
    return 'yearly';
  }
  return null;
}

/**
 * Get price ID from plan name and interval
 */
export function getPriceId(plan: 'pro' | 'enterprise', interval: 'monthly' | 'yearly'): string {
  return STRIPE_PRICES[plan][interval];
}

/**
 * Create a Stripe Checkout Session for subscription
 */
export async function createCheckoutSession({
  customerId,
  priceId,
  teamId,
  teamSlug,
  successUrl,
  cancelUrl,
}: {
  customerId?: string;
  priceId: string;
  teamId: string;
  teamSlug: string;
  successUrl: string;
  cancelUrl: string;
}): Promise<Stripe.Checkout.Session> {
  const session = await stripe.checkout.sessions.create({
    mode: 'subscription',
    payment_method_types: ['card'],
    customer: customerId,
    line_items: [
      {
        price: priceId,
        quantity: 1,
      },
    ],
    success_url: successUrl,
    cancel_url: cancelUrl,
    metadata: {
      teamId,
      teamSlug,
    },
    subscription_data: {
      metadata: {
        teamId,
        teamSlug,
      },
    },
    allow_promotion_codes: true,
  });

  return session;
}

/**
 * Create a Stripe Customer Portal session
 */
export async function createPortalSession({
  customerId,
  returnUrl,
}: {
  customerId: string;
  returnUrl: string;
}): Promise<Stripe.BillingPortal.Session> {
  const session = await stripe.billingPortal.sessions.create({
    customer: customerId,
    return_url: returnUrl,
  });

  return session;
}

/**
 * Create a Stripe Customer
 */
export async function createCustomer({
  email,
  name,
  metadata,
}: {
  email: string;
  name: string;
  metadata?: Record<string, string>;
}): Promise<Stripe.Customer> {
  const customer = await stripe.customers.create({
    email,
    name,
    metadata,
  });

  return customer;
}

/**
 * Construct and verify Stripe webhook event
 */
export function constructWebhookEvent(
  payload: string | Buffer,
  signature: string
): Stripe.Event {
  return stripe.webhooks.constructEvent(
    payload,
    signature,
    process.env.STRIPE_WEBHOOK_SECRET!
  );
}

// =============================================================================
// Metered Billing Functions
// =============================================================================

/**
 * Report usage for a metered subscription item
 * Used for usage-based billing (e.g., API calls, storage, etc.)
 */
export async function reportUsage({
  subscriptionItemId,
  quantity,
  timestamp,
  action = 'increment',
}: {
  subscriptionItemId: string;
  quantity: number;
  timestamp?: number;
  action?: 'increment' | 'set';
}): Promise<Stripe.UsageRecord> {
  const usageRecord = await stripe.subscriptionItems.createUsageRecord(
    subscriptionItemId,
    {
      quantity,
      timestamp: timestamp || Math.floor(Date.now() / 1000),
      action,
    }
  );

  return usageRecord;
}

/**
 * Get usage records for a subscription item
 */
export async function getUsageRecords(
  subscriptionItemId: string,
  options?: { limit?: number; starting_after?: string }
): Promise<Stripe.ApiList<Stripe.UsageRecordSummary>> {
  return stripe.subscriptionItems.listUsageRecordSummaries(
    subscriptionItemId,
    options
  );
}

/**
 * Get subscription with items (for metered billing lookup)
 */
export async function getSubscriptionWithItems(
  subscriptionId: string
): Promise<Stripe.Subscription> {
  return stripe.subscriptions.retrieve(subscriptionId, {
    expand: ['items.data.price.product'],
  });
}

// =============================================================================
// Plan/Product Sync Functions
// =============================================================================

export interface SyncedPlan {
  id: string;
  stripe_product_id: string;
  name: string;
  description: string | null;
  features: string[];
  price_monthly: number | null;
  price_yearly: number | null;
  is_metered: boolean;
  meter_name: string | null;
  meter_unit: string | null;
  is_free: boolean;
}

/**
 * Fetch all active products and prices from Stripe
 */
export async function fetchStripePlans(): Promise<SyncedPlan[]> {
  const products = await stripe.products.list({
    active: true,
    expand: ['data.default_price'],
  });

  const plans: SyncedPlan[] = [];

  for (const product of products.data) {
    // Get all prices for this product
    const prices = await stripe.prices.list({
      product: product.id,
      active: true,
    });

    const monthlyPrice = prices.data.find(
      (p) => p.recurring?.interval === 'month' && p.type === 'recurring'
    );
    const yearlyPrice = prices.data.find(
      (p) => p.recurring?.interval === 'year' && p.type === 'recurring'
    );
    const meteredPrice = prices.data.find(
      (p) => p.recurring?.usage_type === 'metered'
    );

    // Parse features from product metadata or description
    const features = product.metadata?.features
      ? JSON.parse(product.metadata.features)
      : product.features?.map((f) => f.name) || [];

    plans.push({
      id: monthlyPrice?.id || yearlyPrice?.id || meteredPrice?.id || product.id,
      stripe_product_id: product.id,
      name: product.name,
      description: product.description,
      features,
      price_monthly: monthlyPrice?.unit_amount || null,
      price_yearly: yearlyPrice?.unit_amount || null,
      is_metered: !!meteredPrice,
      meter_name: meteredPrice ? product.metadata?.meter_name || null : null,
      meter_unit: meteredPrice ? product.metadata?.meter_unit || null : null,
      is_free: !monthlyPrice && !yearlyPrice && !meteredPrice,
    });
  }

  return plans;
}

/**
 * Get a single product with its prices
 */
export async function getProductWithPrices(
  productId: string
): Promise<{ product: Stripe.Product; prices: Stripe.Price[] }> {
  const [product, prices] = await Promise.all([
    stripe.products.retrieve(productId),
    stripe.prices.list({ product: productId, active: true }),
  ]);

  return { product, prices: prices.data };
}

/**
 * Get upcoming invoice (useful for showing users what they'll be charged)
 */
export async function getUpcomingInvoice(
  customerId: string,
  subscriptionId?: string
): Promise<Stripe.UpcomingInvoice | null> {
  try {
    return await stripe.invoices.retrieveUpcoming({
      customer: customerId,
      subscription: subscriptionId,
    });
  } catch (error) {
    // No upcoming invoice (e.g., no active subscription)
    return null;
  }
}

/**
 * List invoices for a customer
 */
export async function listInvoices(
  customerId: string,
  options?: { limit?: number; starting_after?: string }
): Promise<Stripe.ApiList<Stripe.Invoice>> {
  return stripe.invoices.list({
    customer: customerId,
    ...options,
  });
}

/**
 * Cancel a subscription
 */
export async function cancelSubscription(
  subscriptionId: string,
  options?: { immediately?: boolean }
): Promise<Stripe.Subscription> {
  if (options?.immediately) {
    return stripe.subscriptions.cancel(subscriptionId);
  }
  return stripe.subscriptions.update(subscriptionId, {
    cancel_at_period_end: true,
  });
}

/**
 * Resume a subscription that was set to cancel
 */
export async function resumeSubscription(
  subscriptionId: string
): Promise<Stripe.Subscription> {
  return stripe.subscriptions.update(subscriptionId, {
    cancel_at_period_end: false,
  });
}

/**
 * Update subscription to a different price
 */
export async function updateSubscriptionPrice(
  subscriptionId: string,
  newPriceId: string
): Promise<Stripe.Subscription> {
  const subscription = await stripe.subscriptions.retrieve(subscriptionId);
  const subscriptionItemId = subscription.items.data[0]?.id;

  if (!subscriptionItemId) {
    throw new Error('No subscription item found');
  }

  return stripe.subscriptions.update(subscriptionId, {
    items: [
      {
        id: subscriptionItemId,
        price: newPriceId,
      },
    ],
    proration_behavior: 'create_prorations',
  });
}
