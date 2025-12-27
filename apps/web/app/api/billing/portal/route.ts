import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { createPortalSession } from '@/lib/stripe';
import { billing, data } from '@/lib/api';

export async function POST(request: Request) {
  try {
    const session = await auth();

    if (!session?.user?.id || !session.postrustToken) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { teamId } = body;

    if (!teamId) {
      return NextResponse.json(
        { error: 'Missing required field: teamId' },
        { status: 400 }
      );
    }

    // Get billing info and verify membership
    const billingInfo = await billing.getTeamBillingInfo(session.postrustToken, teamId);

    if (!billingInfo || billingInfo.length === 0) {
      return NextResponse.json(
        { error: 'Team not found or you are not a member' },
        { status: 404 }
      );
    }

    const teamBilling = billingInfo[0];

    if (!teamBilling.billing_customer_id) {
      return NextResponse.json(
        { error: 'No billing customer found for this team' },
        { status: 400 }
      );
    }

    // Get team slug for return URL
    const teams = await data.getMyTeams(session.postrustToken);
    const team = teams.find(t => t.id === teamId);
    const teamSlug = team?.slug || '';

    const origin = request.headers.get('origin') || 'http://localhost:3000';

    // Create portal session
    const portalSession = await createPortalSession({
      customerId: teamBilling.billing_customer_id,
      returnUrl: `${origin}/teams/${teamSlug}/billing`,
    });

    return NextResponse.json({ url: portalSession.url });
  } catch (error) {
    console.error('Portal error:', error);
    return NextResponse.json(
      { error: 'Failed to create portal session' },
      { status: 500 }
    );
  }
}
