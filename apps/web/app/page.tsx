import Link from 'next/link';

export default function HomePage() {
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
              className="text-sm text-muted-foreground hover:text-foreground"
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
        <section className="container mx-auto px-4 py-24 text-center">
          <h1 className="text-4xl font-bold tracking-tight sm:text-6xl">
            Build your SaaS faster
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
            A production-ready starter kit with authentication, team management,
            billing, and everything you need to launch your next SaaS product.
          </p>
          <div className="mt-10 flex items-center justify-center gap-4">
            <Link
              href="/register"
              className="rounded-md bg-primary px-6 py-3 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              Start for free
            </Link>
            <Link
              href="/docs"
              className="rounded-md border px-6 py-3 text-sm font-medium hover:bg-accent"
            >
              Documentation
            </Link>
          </div>
        </section>

        <section className="border-t bg-muted/50 py-24">
          <div className="container mx-auto px-4">
            <h2 className="text-center text-3xl font-bold">Features</h2>
            <div className="mt-12 grid gap-8 md:grid-cols-3">
              <div className="rounded-lg border bg-card p-6">
                <h3 className="text-lg font-semibold">Authentication</h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  Magic link and OAuth authentication with Google and GitHub.
                </p>
              </div>
              <div className="rounded-lg border bg-card p-6">
                <h3 className="text-lg font-semibold">Team Management</h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  Create teams, invite members, and manage roles.
                </p>
              </div>
              <div className="rounded-lg border bg-card p-6">
                <h3 className="text-lg font-semibold">Billing</h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  Stripe and LemonSqueezy integration with subscription management.
                </p>
              </div>
              <div className="rounded-lg border bg-card p-6">
                <h3 className="text-lg font-semibold">API Keys</h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  Generate and manage API keys for programmatic access.
                </p>
              </div>
              <div className="rounded-lg border bg-card p-6">
                <h3 className="text-lg font-semibold">REST & GraphQL APIs</h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  Choose REST or GraphQL. Full query, mutation, and subscription support.
                </p>
              </div>
              <div className="rounded-lg border bg-card p-6">
                <h3 className="text-lg font-semibold">Real-time Subscriptions</h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  WebSocket-based GraphQL subscriptions for live data updates.
                </p>
              </div>
              <div className="rounded-lg border bg-card p-6">
                <h3 className="text-lg font-semibold">Row Level Security</h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  PostgreSQL RLS policies for secure data access.
                </p>
              </div>
              <div className="rounded-lg border bg-card p-6">
                <h3 className="text-lg font-semibold">Audit Logs</h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  Track all team actions for compliance and debugging.
                </p>
              </div>
            </div>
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
