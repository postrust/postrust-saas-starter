import { NextResponse } from 'next/server';
import { headers } from 'next/headers';
import Stripe from 'stripe';
import { constructWebhookEvent, getProductWithPrices } from '@/lib/stripe';
import { billing } from '@/lib/api';

export async function POST(request: Request) {
  const body = await request.text();
  const headersList = await headers();
  const signature = headersList.get('stripe-signature');

  if (!signature) {
    return NextResponse.json(
      { error: 'Missing stripe-signature header' },
      { status: 400 }
    );
  }

  let event: Stripe.Event;

  try {
    event = constructWebhookEvent(body, signature);
  } catch (err) {
    console.error('Webhook signature verification failed:', err);
    return NextResponse.json(
      { error: 'Webhook signature verification failed' },
      { status: 400 }
    );
  }

  try {
    switch (event.type) {
      // =============================================================================
      // Checkout Events
      // =============================================================================
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session;
        await handleCheckoutCompleted(session);
        break;
      }

      // =============================================================================
      // Subscription Events
      // =============================================================================
      case 'customer.subscription.created':
      case 'customer.subscription.updated': {
        const subscription = event.data.object as Stripe.Subscription;
        await handleSubscriptionUpdated(subscription);
        break;
      }

      case 'customer.subscription.deleted': {
        const subscription = event.data.object as Stripe.Subscription;
        await handleSubscriptionDeleted(subscription);
        break;
      }

      case 'customer.subscription.paused': {
        const subscription = event.data.object as Stripe.Subscription;
        console.log('Subscription paused:', subscription.id);
        await handleSubscriptionUpdated(subscription);
        break;
      }

      case 'customer.subscription.resumed': {
        const subscription = event.data.object as Stripe.Subscription;
        console.log('Subscription resumed:', subscription.id);
        await handleSubscriptionUpdated(subscription);
        break;
      }

      case 'customer.subscription.trial_will_end': {
        const subscription = event.data.object as Stripe.Subscription;
        console.log('Trial will end in 3 days:', subscription.id);
        // TODO: Send email notification to customer
        break;
      }

      // =============================================================================
      // Invoice Events
      // =============================================================================
      case 'invoice.created': {
        const invoice = event.data.object as Stripe.Invoice;
        console.log('Invoice created:', invoice.id);
        break;
      }

      case 'invoice.finalized': {
        const invoice = event.data.object as Stripe.Invoice;
        console.log('Invoice finalized:', invoice.id, 'Amount:', invoice.amount_due);
        break;
      }

      case 'invoice.paid':
      case 'invoice.payment_succeeded': {
        const invoice = event.data.object as Stripe.Invoice;
        await handleInvoicePaid(invoice);
        break;
      }

      case 'invoice.payment_failed': {
        const invoice = event.data.object as Stripe.Invoice;
        await handleInvoicePaymentFailed(invoice);
        break;
      }

      case 'invoice.upcoming': {
        const invoice = event.data.object as Stripe.Invoice;
        console.log('Upcoming invoice for customer:', invoice.customer);
        // TODO: Send notification about upcoming charge
        break;
      }

      // =============================================================================
      // Product & Price Events (for plan sync)
      // =============================================================================
      case 'product.created':
      case 'product.updated': {
        const product = event.data.object as Stripe.Product;
        await handleProductUpdated(product);
        break;
      }

      case 'product.deleted': {
        const product = event.data.object as Stripe.Product;
        await handleProductDeleted(product);
        break;
      }

      case 'price.created':
      case 'price.updated': {
        const price = event.data.object as Stripe.Price;
        await handlePriceUpdated(price);
        break;
      }

      case 'price.deleted': {
        const price = event.data.object as Stripe.Price;
        console.log('Price deleted:', price.id);
        // Prices linked to active subscriptions continue to work
        break;
      }

      // =============================================================================
      // Customer Events
      // =============================================================================
      case 'customer.created': {
        const customer = event.data.object as Stripe.Customer;
        console.log('Customer created:', customer.id, customer.email);
        break;
      }

      case 'customer.updated': {
        const customer = event.data.object as Stripe.Customer;
        console.log('Customer updated:', customer.id);
        break;
      }

      case 'customer.deleted': {
        const customer = event.data.object as Stripe.Customer;
        console.log('Customer deleted:', customer.id);
        // Customer deletion is handled by Stripe - subscriptions are cancelled
        break;
      }

      // =============================================================================
      // Payment Method Events
      // =============================================================================
      case 'payment_method.attached': {
        const paymentMethod = event.data.object as Stripe.PaymentMethod;
        console.log('Payment method attached:', paymentMethod.id);
        break;
      }

      case 'payment_method.detached': {
        const paymentMethod = event.data.object as Stripe.PaymentMethod;
        console.log('Payment method detached:', paymentMethod.id);
        break;
      }

      // =============================================================================
      // Payment Intent Events (for one-time payments)
      // =============================================================================
      case 'payment_intent.succeeded': {
        const paymentIntent = event.data.object as Stripe.PaymentIntent;
        console.log('Payment succeeded:', paymentIntent.id, 'Amount:', paymentIntent.amount);
        break;
      }

      case 'payment_intent.payment_failed': {
        const paymentIntent = event.data.object as Stripe.PaymentIntent;
        console.log('Payment failed:', paymentIntent.id);
        break;
      }

      // =============================================================================
      // Billing Portal Events
      // =============================================================================
      case 'billing_portal.configuration.created':
      case 'billing_portal.configuration.updated':
      case 'billing_portal.session.created': {
        // These are informational - no action needed
        console.log('Billing portal event:', event.type);
        break;
      }

      default:
        console.log(`Unhandled event type: ${event.type}`);
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error('Webhook handler error:', error);
    return NextResponse.json(
      { error: 'Webhook handler failed' },
      { status: 500 }
    );
  }
}

// =============================================================================
// Handler Functions
// =============================================================================

async function handleCheckoutCompleted(session: Stripe.Checkout.Session) {
  const teamId = session.metadata?.teamId;
  const customerId = session.customer as string;

  if (!teamId) {
    console.error('No teamId in checkout session metadata');
    return;
  }

  console.log(`Checkout completed for team ${teamId}, customer ${customerId}`);

  // Ensure customer ID is saved
  if (customerId) {
    await billing.upsertStripeCustomer(teamId, customerId);
  }
}

async function handleSubscriptionUpdated(subscription: Stripe.Subscription) {
  const customerId = subscription.customer as string;

  // Get team by customer ID
  const teams = await billing.getTeamByCustomerId(customerId);

  if (!teams || teams.length === 0) {
    console.error(`No team found for customer ${customerId}`);
    return;
  }

  const team = teams[0];
  const priceId = subscription.items.data[0]?.price.id;
  const subscriptionItem = subscription.items.data[0];

  console.log(`Subscription ${subscription.id} updated for team ${team.team_id}: ${subscription.status}`);

  // Map Stripe status to our status
  let status = subscription.status;
  if (!['active', 'trialing', 'past_due', 'canceled', 'incomplete'].includes(status)) {
    status = 'active'; // Default fallback
  }

  // Store metered subscription item ID if applicable
  const isMetered = subscriptionItem?.price?.recurring?.usage_type === 'metered';
  if (isMetered) {
    console.log(`Metered subscription item: ${subscriptionItem.id}`);
    // TODO: Store subscription item ID for usage reporting
  }

  await billing.upsertSubscription({
    teamId: team.team_id,
    subscriptionId: subscription.id,
    status,
    priceId: priceId || '',
    currentPeriodStart: new Date(subscription.current_period_start * 1000).toISOString(),
    currentPeriodEnd: new Date(subscription.current_period_end * 1000).toISOString(),
    cancelAt: subscription.cancel_at
      ? new Date(subscription.cancel_at * 1000).toISOString()
      : null,
  });
}

async function handleSubscriptionDeleted(subscription: Stripe.Subscription) {
  console.log(`Subscription ${subscription.id} deleted`);
  await billing.deleteSubscription(subscription.id);
}

async function handleInvoicePaid(invoice: Stripe.Invoice) {
  console.log('Invoice paid:', invoice.id, 'Amount:', invoice.amount_paid);

  // If this is a subscription invoice, the subscription webhook handles the update
  if (invoice.subscription) {
    console.log('Subscription invoice paid:', invoice.subscription);
  }

  // Log for audit purposes
  const customerId = invoice.customer as string;
  const teams = await billing.getTeamByCustomerId(customerId);

  if (teams && teams.length > 0) {
    console.log(`Invoice ${invoice.id} paid for team ${teams[0].team_name}`);
    // TODO: Create audit log entry for payment
  }
}

async function handleInvoicePaymentFailed(invoice: Stripe.Invoice) {
  console.error('Invoice payment failed:', invoice.id);

  const customerId = invoice.customer as string;
  const teams = await billing.getTeamByCustomerId(customerId);

  if (teams && teams.length > 0) {
    console.log(`Payment failed for team ${teams[0].team_name}`);
    // TODO: Send notification to team owners about failed payment
    // TODO: Consider implementing grace period or account restrictions
  }
}

async function handleProductUpdated(product: Stripe.Product) {
  console.log('Product updated:', product.id, product.name);

  try {
    // Fetch full product with prices
    const { prices } = await getProductWithPrices(product.id);

    const monthlyPrice = prices.find(
      (p) => p.recurring?.interval === 'month' && p.type === 'recurring'
    );
    const yearlyPrice = prices.find(
      (p) => p.recurring?.interval === 'year' && p.type === 'recurring'
    );

    // Parse features from product metadata
    const features = product.metadata?.features
      ? JSON.parse(product.metadata.features)
      : product.features?.map((f) => f.name) || [];

    // Parse limits from product metadata
    const limits = product.metadata?.limits
      ? JSON.parse(product.metadata.limits)
      : {};

    const planId = monthlyPrice?.id || yearlyPrice?.id || product.id;
    const isMetered = prices.some((p) => p.recurring?.usage_type === 'metered');
    const meteredPrice = prices.find((p) => p.recurring?.usage_type === 'metered');

    console.log('Syncing product to plans table:', {
      id: planId,
      name: product.name,
      features,
      limits,
      price_monthly: monthlyPrice?.unit_amount,
      price_yearly: yearlyPrice?.unit_amount,
      is_metered: isMetered,
    });

    // Sync plan to database
    await billing.syncPlan({
      id: planId,
      stripeProductId: product.id,
      name: product.name,
      description: product.description,
      features,
      limits,
      priceMonthly: monthlyPrice?.unit_amount || null,
      priceYearly: yearlyPrice?.unit_amount || null,
      isMetered,
      meterName: isMetered ? product.metadata?.meter_name || null : null,
      meterUnit: isMetered ? product.metadata?.meter_unit || null : null,
      isFree: !monthlyPrice && !yearlyPrice && !meteredPrice,
      sortOrder: parseInt(product.metadata?.sort_order || '0', 10),
    });
  } catch (error) {
    console.error('Error syncing product:', error);
  }
}

async function handleProductDeleted(product: Stripe.Product) {
  console.log('Product deleted:', product.id);
  // Note: We don't delete plans from DB as they might be referenced by existing subscriptions
  // Instead, mark as inactive or handle gracefully
}

async function handlePriceUpdated(price: Stripe.Price) {
  console.log('Price updated:', price.id, 'Product:', price.product);

  // When a price is updated, re-sync the associated product
  if (typeof price.product === 'string') {
    try {
      const { product } = await getProductWithPrices(price.product);
      await handleProductUpdated(product);
    } catch (error) {
      console.error('Error syncing price update:', error);
    }
  }
}
