'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

interface BillingInfo {
  team_id: string;
  team_name: string;
  billing_customer_id: string | null;
  plan_id: string;
  plan_name: string;
  plan_is_free: boolean;
  plan_features: string[];
  plan_limits: Record<string, number>;
  plan_price_monthly: number | null;
  plan_price_yearly: number | null;
  subscription_id: string | null;
  subscription_status: string | null;
  subscription_price_id: string | null;
  current_period_start: string | null;
  current_period_end: string | null;
  cancel_at: string | null;
  member_count: number;
  project_count: number;
  api_key_count: number;
}

interface Plan {
  id: string;
  name: string;
  description: string | null;
  features: string[];
  limits: Record<string, number>;
  price_monthly: number | null;
  price_yearly: number | null;
  is_free: boolean;
}

const PLAN_FEATURES: Record<string, string[]> = {
  'Free': [
    'Up to 3 team members',
    'Up to 5 projects',
    'Up to 5 API keys',
    'Community support',
  ],
  'Pro': [
    'Up to 10 team members',
    'Up to 25 projects',
    'Up to 50 API keys',
    'Priority email support',
    'Advanced analytics',
  ],
  'Enterprise': [
    'Unlimited team members',
    'Unlimited projects',
    'Unlimited API keys',
    '24/7 phone support',
    'Custom integrations',
    'SLA guarantee',
  ],
};

export default function BillingPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const slug = params.slug as string;

  const [billingInfo, setBillingInfo] = useState<BillingInfo | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [billingInterval, setBillingInterval] = useState<'monthly' | 'yearly'>('monthly');
  const [isLoading, setIsLoading] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (searchParams.get('success') === 'true') {
      setSuccessMessage('Your subscription has been updated successfully!');
      setTimeout(() => setSuccessMessage(null), 5000);
    }
  }, [searchParams]);

  useEffect(() => {
    fetchBillingInfo();
    fetchPlans();
  }, [slug]);

  async function fetchBillingInfo() {
    try {
      const response = await fetch(`/api/postrust/rpc/get_team_by_slug`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_slug: slug }),
      });

      if (!response.ok) throw new Error('Failed to fetch team');

      const teams = await response.json();
      if (!teams || teams.length === 0) throw new Error('Team not found');

      const teamId = teams[0].id;

      const billingResponse = await fetch(`/api/postrust/rpc/get_team_billing_info`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_team_id: teamId }),
      });

      if (!billingResponse.ok) throw new Error('Failed to fetch billing info');

      const billingData = await billingResponse.json();
      if (billingData && billingData.length > 0) {
        setBillingInfo(billingData[0]);
      }
    } catch (err) {
      console.error('Error fetching billing info:', err);
      setError('Failed to load billing information');
    } finally {
      setIsLoading(false);
    }
  }

  async function fetchPlans() {
    try {
      const response = await fetch('/api/postrust/plans?order=sort_order');
      if (!response.ok) throw new Error('Failed to fetch plans');
      const data = await response.json();
      setPlans(data);
    } catch (err) {
      console.error('Error fetching plans:', err);
    }
  }

  async function handleUpgrade(plan: 'pro' | 'enterprise') {
    if (!billingInfo) return;

    setIsProcessing(true);
    setError(null);

    try {
      const response = await fetch('/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          teamId: billingInfo.team_id,
          plan,
          interval: billingInterval,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to create checkout session');
      }

      const { url } = await response.json();
      window.location.href = url;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start checkout');
      setIsProcessing(false);
    }
  }

  async function handleManageBilling() {
    if (!billingInfo) return;

    setIsProcessing(true);
    setError(null);

    try {
      const response = await fetch('/api/billing/portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ teamId: billingInfo.team_id }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to open billing portal');
      }

      const { url } = await response.json();
      window.location.href = url;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to open billing portal');
      setIsProcessing(false);
    }
  }

  function formatDate(dateString: string | null) {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  }

  function formatPrice(cents: number | null) {
    if (cents === null) return 'Free';
    return `$${(cents / 100).toFixed(0)}`;
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-muted rounded w-48 mb-2"></div>
          <div className="h-4 bg-muted rounded w-32"></div>
        </div>
      </div>
    );
  }

  if (!billingInfo) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">Unable to load billing information.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">{billingInfo.team_name}</h1>
          <p className="text-muted-foreground">/{slug}</p>
        </div>
      </div>

      <div className="flex gap-4 border-b pb-4">
        <Link
          href={`/teams/${slug}`}
          className="text-sm text-muted-foreground hover:text-foreground pb-4 -mb-4"
        >
          Overview
        </Link>
        <Link
          href={`/teams/${slug}/projects`}
          className="text-sm text-muted-foreground hover:text-foreground pb-4 -mb-4"
        >
          Projects
        </Link>
        <Link
          href={`/teams/${slug}/members`}
          className="text-sm text-muted-foreground hover:text-foreground pb-4 -mb-4"
        >
          Members
        </Link>
        <Link
          href={`/teams/${slug}/billing`}
          className="text-sm font-medium border-b-2 border-primary pb-4 -mb-4"
        >
          Billing
        </Link>
      </div>

      {successMessage && (
        <div className="rounded-md bg-green-100 p-4 text-sm text-green-800">
          {successMessage}
        </div>
      )}

      {error && (
        <div className="rounded-md bg-destructive/15 p-4 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* Current Plan */}
      <Card>
        <CardHeader>
          <CardTitle>Current Plan</CardTitle>
          <CardDescription>Your team&apos;s active subscription</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-2xl font-bold">{billingInfo.plan_name}</p>
              {billingInfo.subscription_status && (
                <p className="text-sm text-muted-foreground">
                  Status:{' '}
                  <span
                    className={`font-medium ${
                      billingInfo.subscription_status === 'active'
                        ? 'text-green-600'
                        : billingInfo.subscription_status === 'past_due'
                        ? 'text-yellow-600'
                        : 'text-red-600'
                    }`}
                  >
                    {billingInfo.subscription_status}
                  </span>
                </p>
              )}
              {billingInfo.current_period_end && (
                <p className="text-sm text-muted-foreground">
                  {billingInfo.cancel_at
                    ? `Cancels on ${formatDate(billingInfo.cancel_at)}`
                    : `Renews on ${formatDate(billingInfo.current_period_end)}`}
                </p>
              )}
            </div>
            {billingInfo.billing_customer_id && (
              <Button
                variant="outline"
                onClick={handleManageBilling}
                disabled={isProcessing}
              >
                Manage Billing
              </Button>
            )}
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-3">
            <div className="rounded-lg border p-4">
              <p className="text-sm text-muted-foreground">Team Members</p>
              <p className="text-2xl font-bold">
                {billingInfo.member_count}
                <span className="text-sm font-normal text-muted-foreground">
                  {' '}
                  / {billingInfo.plan_limits?.team_members ?? 'Unlimited'}
                </span>
              </p>
            </div>
            <div className="rounded-lg border p-4">
              <p className="text-sm text-muted-foreground">Projects</p>
              <p className="text-2xl font-bold">
                {billingInfo.project_count}
                <span className="text-sm font-normal text-muted-foreground">
                  {' '}
                  / {billingInfo.plan_limits?.projects ?? 'Unlimited'}
                </span>
              </p>
            </div>
            <div className="rounded-lg border p-4">
              <p className="text-sm text-muted-foreground">API Keys</p>
              <p className="text-2xl font-bold">
                {billingInfo.api_key_count}
                <span className="text-sm font-normal text-muted-foreground">
                  {' '}
                  / {billingInfo.plan_limits?.api_keys ?? 'Unlimited'}
                </span>
              </p>
            </div>
          </div>

          <div className="mt-6">
            <p className="text-sm font-medium mb-2">Plan Features:</p>
            <ul className="grid gap-1 text-sm text-muted-foreground">
              {(PLAN_FEATURES[billingInfo.plan_name] || billingInfo.plan_features || []).map(
                (feature, idx) => (
                  <li key={idx} className="flex items-center gap-2">
                    <svg
                      className="h-4 w-4 text-green-500"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M5 13l4 4L19 7"
                      />
                    </svg>
                    {feature}
                  </li>
                )
              )}
            </ul>
          </div>
        </CardContent>
      </Card>

      {/* Available Plans */}
      {billingInfo.plan_is_free && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Upgrade Your Plan</CardTitle>
                <CardDescription>Choose the plan that fits your needs</CardDescription>
              </div>
              <div className="flex items-center gap-2 rounded-lg border p-1">
                <button
                  onClick={() => setBillingInterval('monthly')}
                  className={`px-3 py-1 text-sm rounded ${
                    billingInterval === 'monthly'
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground'
                  }`}
                >
                  Monthly
                </button>
                <button
                  onClick={() => setBillingInterval('yearly')}
                  className={`px-3 py-1 text-sm rounded ${
                    billingInterval === 'yearly'
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground'
                  }`}
                >
                  Yearly
                  <span className="ml-1 text-xs text-green-600">Save 20%</span>
                </button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid gap-6 md:grid-cols-2">
              {/* Pro Plan */}
              <div className="rounded-lg border p-6">
                <h3 className="text-xl font-bold">Pro</h3>
                <p className="text-muted-foreground text-sm mb-4">For growing teams</p>
                <p className="text-3xl font-bold mb-6">
                  {billingInterval === 'monthly' ? '$29' : '$279'}
                  <span className="text-sm font-normal text-muted-foreground">
                    /{billingInterval === 'monthly' ? 'month' : 'year'}
                  </span>
                </p>
                <ul className="space-y-2 mb-6">
                  {PLAN_FEATURES['Pro'].map((feature, idx) => (
                    <li key={idx} className="flex items-center gap-2 text-sm">
                      <svg
                        className="h-4 w-4 text-green-500"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M5 13l4 4L19 7"
                        />
                      </svg>
                      {feature}
                    </li>
                  ))}
                </ul>
                <Button
                  className="w-full"
                  onClick={() => handleUpgrade('pro')}
                  disabled={isProcessing}
                >
                  {isProcessing ? 'Processing...' : 'Upgrade to Pro'}
                </Button>
              </div>

              {/* Enterprise Plan */}
              <div className="rounded-lg border border-primary p-6 relative">
                <span className="absolute -top-3 left-4 bg-primary text-primary-foreground text-xs px-2 py-1 rounded">
                  Popular
                </span>
                <h3 className="text-xl font-bold">Enterprise</h3>
                <p className="text-muted-foreground text-sm mb-4">For large organizations</p>
                <p className="text-3xl font-bold mb-6">
                  {billingInterval === 'monthly' ? '$99' : '$949'}
                  <span className="text-sm font-normal text-muted-foreground">
                    /{billingInterval === 'monthly' ? 'month' : 'year'}
                  </span>
                </p>
                <ul className="space-y-2 mb-6">
                  {PLAN_FEATURES['Enterprise'].map((feature, idx) => (
                    <li key={idx} className="flex items-center gap-2 text-sm">
                      <svg
                        className="h-4 w-4 text-green-500"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M5 13l4 4L19 7"
                        />
                      </svg>
                      {feature}
                    </li>
                  ))}
                </ul>
                <Button
                  className="w-full"
                  onClick={() => handleUpgrade('enterprise')}
                  disabled={isProcessing}
                >
                  {isProcessing ? 'Processing...' : 'Upgrade to Enterprise'}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
