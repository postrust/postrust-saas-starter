# Stripe Billing Integration

This guide covers the Stripe integration for subscriptions, metered billing, and plan synchronization.

## Overview

The billing system supports:
- Subscription-based plans (monthly/yearly)
- Metered/usage-based billing
- Automatic plan sync from Stripe
- Customer portal for self-service

## Setup

### 1. Stripe Dashboard Configuration

Create products and prices in Stripe Dashboard:

1. Go to **Products** > **Add Product**
2. Set the product name and description
3. Add pricing (monthly and/or yearly)
4. Configure metadata (see below)

### 2. Environment Variables

```env
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...

# Price IDs from Stripe Dashboard
STRIPE_PRICE_PRO_MONTHLY=price_...
STRIPE_PRICE_PRO_YEARLY=price_...
STRIPE_PRICE_ENTERPRISE_MONTHLY=price_...
STRIPE_PRICE_ENTERPRISE_YEARLY=price_...
```

### 3. Webhook Setup

Configure webhook in Stripe Dashboard:

1. Go to **Developers** > **Webhooks**
2. Add endpoint: `https://your-domain.com/api/webhooks/stripe`
3. Select events (see list below)
4. Copy the signing secret to `STRIPE_WEBHOOK_SECRET`

## Product Metadata

Configure these metadata fields on Stripe products:

```json
{
  "features": "[\"Feature 1\", \"Feature 2\", \"Feature 3\"]",
  "limits": "{\"members\": 10, \"projects\": 5, \"api_calls\": 10000}",
  "sort_order": "1"
}
```

For metered plans, add:

```json
{
  "meter_name": "api_calls",
  "meter_unit": "calls"
}
```

## Webhook Events

The webhook handler (`/api/webhooks/stripe`) processes these events:

### Checkout Events
| Event | Action |
|-------|--------|
| `checkout.session.completed` | Save customer ID to team |

### Subscription Events
| Event | Action |
|-------|--------|
| `customer.subscription.created` | Create subscription record |
| `customer.subscription.updated` | Update subscription status |
| `customer.subscription.deleted` | Mark subscription canceled |
| `customer.subscription.paused` | Update status to paused |
| `customer.subscription.resumed` | Update status to active |
| `customer.subscription.trial_will_end` | (TODO) Send notification |

### Invoice Events
| Event | Action |
|-------|--------|
| `invoice.paid` | Log payment success |
| `invoice.payment_failed` | Log failure, notify team |
| `invoice.upcoming` | (TODO) Send notification |

### Product/Price Events
| Event | Action |
|-------|--------|
| `product.created` | Sync plan to database |
| `product.updated` | Update plan in database |
| `price.created` | Trigger product sync |
| `price.updated` | Trigger product sync |

## Metered Billing

### How It Works

1. Your app records usage via `billing.recordUsage()`
2. Usage is stored in `usage_records` table
3. Background job syncs to Stripe via `reportUsage()`
4. Stripe bills customer at end of period

### Recording Usage

```typescript
import { billing } from '@/lib/api';

// Record API call usage
await billing.recordUsage({
  teamId: 'team-uuid',
  subscriptionId: 'sub_xxx',
  subscriptionItemId: 'si_xxx',
  meterName: 'api_calls',
  quantity: 1,
});
```

### Syncing to Stripe

```typescript
import { billing } from '@/lib/api';
import { reportUsage } from '@/lib/stripe';

// Get unsynced records
const records = await billing.getUnsyncedUsageRecords(100);

for (const record of records) {
  // Report to Stripe
  const usageRecord = await reportUsage({
    subscriptionItemId: record.subscription_item_id,
    quantity: record.quantity,
    timestamp: Math.floor(new Date(record.recorded_at).getTime() / 1000),
  });

  // Mark as synced
  await billing.markUsageSynced(record.id, usageRecord.id);
}
```

### Usage Dashboard

```typescript
// Get usage summary for current billing period
const usage = await billing.getTeamUsageSummary(
  token,
  teamId,
  startOfMonth.toISOString(),
  now.toISOString()
);

// Returns: [{ meter_name: 'api_calls', total_quantity: 1500, record_count: 150 }]
```

## Checkout Flow

### Creating a Checkout Session

```typescript
import { createCheckoutSession } from '@/lib/stripe';

const session = await createCheckoutSession({
  customerId: team.billing_customer_id, // Optional - creates new if not provided
  priceId: 'price_xxx',
  teamId: team.id,
  teamSlug: team.slug,
  successUrl: `${baseUrl}/teams/${team.slug}/billing?success=true`,
  cancelUrl: `${baseUrl}/teams/${team.slug}/billing?canceled=true`,
});

// Redirect user to session.url
```

### Customer Portal

```typescript
import { createPortalSession } from '@/lib/stripe';

const session = await createPortalSession({
  customerId: team.billing_customer_id,
  returnUrl: `${baseUrl}/teams/${team.slug}/billing`,
});

// Redirect user to session.url
```

## Database Schema

### teams table
```sql
billing_customer_id TEXT     -- Stripe customer ID
billing_provider TEXT        -- 'stripe' or 'lemonsqueezy'
```

### subscriptions table
```sql
id TEXT PRIMARY KEY          -- Stripe subscription ID
team_id UUID                 -- Reference to team
status subscription_status   -- active, trialing, past_due, canceled, incomplete
price_id TEXT                -- Stripe price ID
current_period_start TIMESTAMPTZ
current_period_end TIMESTAMPTZ
cancel_at TIMESTAMPTZ        -- Scheduled cancellation
canceled_at TIMESTAMPTZ      -- Actual cancellation time
```

### plans table
```sql
id TEXT PRIMARY KEY          -- Stripe price ID
name TEXT
description TEXT
features JSONB               -- Array of feature strings
limits JSONB                 -- Object with limit values
price_monthly INT            -- Price in cents
price_yearly INT             -- Price in cents
is_free BOOLEAN
sort_order INT
```

### usage_records table
```sql
id UUID PRIMARY KEY
team_id UUID
subscription_id TEXT
subscription_item_id TEXT
meter_name TEXT
quantity INT
recorded_at TIMESTAMPTZ
stripe_usage_record_id TEXT  -- Set after sync
synced_at TIMESTAMPTZ        -- Set after sync
```

## API Functions

### Service Role (Webhooks)

```typescript
billing.upsertStripeCustomer(teamId, customerId)
billing.upsertSubscription({ teamId, subscriptionId, status, priceId, ... })
billing.deleteSubscription(subscriptionId)
billing.getTeamByCustomerId(customerId)
billing.syncPlan({ id, name, features, limits, priceMonthly, ... })
billing.recordUsage({ teamId, subscriptionId, meterName, quantity })
billing.markUsageSynced(usageRecordId, stripeUsageRecordId)
billing.getUnsyncedUsageRecords(limit)
```

### Authenticated User

```typescript
billing.getTeamBillingInfo(token, teamId)
billing.getDashboardStats(token)
billing.getTeamUsageSummary(token, teamId, startDate, endDate)
billing.getPlans()
```

## Testing Webhooks Locally

Use Stripe CLI to forward webhooks:

```bash
# Install Stripe CLI
brew install stripe/stripe-cli/stripe

# Login
stripe login

# Forward webhooks
stripe listen --forward-to localhost:3000/api/webhooks/stripe

# The CLI will output a webhook secret - use it in .env.local
# STRIPE_WEBHOOK_SECRET=whsec_...
```

Trigger test events:

```bash
stripe trigger checkout.session.completed
stripe trigger customer.subscription.created
stripe trigger invoice.paid
```
