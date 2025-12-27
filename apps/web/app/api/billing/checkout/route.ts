import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { stripe, createCheckoutSession, createCustomer, getPriceId } from '@/lib/stripe';
import { billing, data } from '@/lib/api';

export async function POST(request: Request) {
  try {
    const session = await auth();

    if (!session?.user?.id || !session.postrustToken) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { teamId, plan, interval = 'monthly' } = body;

    if (!teamId || !plan) {
      return NextResponse.json(
        { error: 'Missing required fields: teamId and plan' },
        { status: 400 }
      );
    }

    if (!['pro', 'enterprise'].includes(plan)) {
      return NextResponse.json(
        { error: 'Invalid plan. Must be "pro" or "enterprise"' },
        { status: 400 }
      );
    }

    if (!['monthly', 'yearly'].includes(interval)) {
      return NextResponse.json(
        { error: 'Invalid interval. Must be "monthly" or "yearly"' },
        { status: 400 }
      );
    }

    // Verify user is a member of the team and get team info
    const billingInfo = await billing.getTeamBillingInfo(session.postrustToken, teamId);

    if (!billingInfo || billingInfo.length === 0) {
      return NextResponse.json(
        { error: 'Team not found or you are not a member' },
        { status: 404 }
      );
    }

    const teamBilling = billingInfo[0];
    let customerId = teamBilling.billing_customer_id;

    // Create Stripe customer if doesn't exist
    if (!customerId) {
      const customer = await createCustomer({
        email: session.user.email,
        name: teamBilling.team_name,
        metadata: {
          teamId,
          userId: session.user.id,
        },
      });

      customerId = customer.id;

      // Save customer ID to database
      await billing.upsertStripeCustomer(teamId, customerId);
    }

    // Get the price ID for the selected plan
    const priceId = getPriceId(plan as 'pro' | 'enterprise', interval as 'monthly' | 'yearly');

    if (!priceId) {
      return NextResponse.json(
        { error: 'Price not configured for this plan' },
        { status: 500 }
      );
    }

    // Get team slug for redirect URLs
    const teams = await data.getMyTeams(session.postrustToken);
    const team = teams.find(t => t.id === teamId);
    const teamSlug = team?.slug || '';

    // Create checkout session
    const origin = request.headers.get('origin') || 'http://localhost:3000';
    const checkoutSession = await createCheckoutSession({
      customerId,
      priceId,
      teamId,
      teamSlug,
      successUrl: `${origin}/teams/${teamSlug}/billing?success=true`,
      cancelUrl: `${origin}/teams/${teamSlug}/billing?canceled=true`,
    });

    return NextResponse.json({ url: checkoutSession.url });
  } catch (error) {
    console.error('Checkout error:', error);
    return NextResponse.json(
      { error: 'Failed to create checkout session' },
      { status: 500 }
    );
  }
}
