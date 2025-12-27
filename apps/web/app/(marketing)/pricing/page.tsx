import Link from 'next/link';
import { plans } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default async function PricingPage() {
  let pricingPlans: Awaited<ReturnType<typeof plans.list>> = [];

  try {
    pricingPlans = await plans.list();
  } catch (error) {
    console.error('Failed to fetch plans:', error);
  }

  // Fallback plans if API fails
  if (pricingPlans.length === 0) {
    pricingPlans = [
      {
        id: 'free',
        name: 'Free',
        description: 'For individuals and small teams',
        billing_provider: 'stripe' as const,
        features: ['3 projects', '5 team members', 'Basic support'],
        limits: { projects: 3, team_members: 5 },
        price_monthly: null,
        price_yearly: null,
        is_free: true,
        sort_order: 0,
        created_at: '',
      },
      {
        id: 'pro',
        name: 'Pro',
        description: 'For growing teams',
        billing_provider: 'stripe' as const,
        features: ['Unlimited projects', '25 team members', 'Priority support', 'API access'],
        limits: { projects: -1, team_members: 25 },
        price_monthly: 2900,
        price_yearly: 29000,
        is_free: false,
        sort_order: 1,
        created_at: '',
      },
      {
        id: 'enterprise',
        name: 'Enterprise',
        description: 'For large organizations',
        billing_provider: 'stripe' as const,
        features: [
          'Unlimited everything',
          'Dedicated support',
          'Custom integrations',
          'SLA',
        ],
        limits: { projects: -1, team_members: -1 },
        price_monthly: 9900,
        price_yearly: 99000,
        is_free: false,
        sort_order: 2,
        created_at: '',
      },
    ];
  }

  function formatPrice(cents: number | null): string {
    if (cents === null) return 'Free';
    return `$${(cents / 100).toFixed(0)}`;
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b">
        <div className="container mx-auto flex h-16 items-center justify-between px-4">
          <Link href="/" className="text-xl font-bold">
            SaaS Starter
          </Link>
          <nav className="flex items-center gap-4">
            <Link
              href="/pricing"
              className="text-sm font-medium"
            >
              Pricing
            </Link>
            <Link
              href="/login"
              className="text-sm text-muted-foreground hover:text-foreground"
            >
              Sign In
            </Link>
            <Link
              href="/register"
              className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              Get Started
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="container mx-auto px-4 py-24">
          <div className="text-center mb-16">
            <h1 className="text-4xl font-bold tracking-tight">
              Simple, transparent pricing
            </h1>
            <p className="mt-4 text-lg text-muted-foreground">
              Choose the plan that works best for your team
            </p>
          </div>

          <div className="grid gap-8 md:grid-cols-3 max-w-5xl mx-auto">
            {pricingPlans.map((plan) => (
              <Card
                key={plan.id}
                className={plan.name === 'Pro' ? 'border-primary shadow-lg' : ''}
              >
                <CardHeader>
                  {plan.name === 'Pro' && (
                    <span className="text-xs font-medium text-primary mb-2">Most Popular</span>
                  )}
                  <CardTitle>{plan.name}</CardTitle>
                  <CardDescription>{plan.description}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div>
                    <span className="text-4xl font-bold">
                      {formatPrice(plan.price_monthly)}
                    </span>
                    {!plan.is_free && (
                      <span className="text-muted-foreground">/month</span>
                    )}
                  </div>

                  <ul className="space-y-2">
                    {plan.features.map((feature, i) => (
                      <li key={i} className="flex items-center gap-2 text-sm">
                        <svg
                          className="h-4 w-4 text-green-500"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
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

                  <Link href="/register" className="block">
                    <Button
                      className="w-full"
                      variant={plan.name === 'Pro' ? 'default' : 'outline'}
                    >
                      {plan.is_free ? 'Get started free' : 'Start free trial'}
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t py-8">
        <div className="container mx-auto px-4 text-center text-sm text-muted-foreground">
          Built with Postrust, Next.js, and PostgreSQL
        </div>
      </footer>
    </div>
  );
}
