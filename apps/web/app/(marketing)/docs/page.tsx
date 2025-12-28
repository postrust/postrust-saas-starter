import Link from 'next/link';

export default function DocsPage() {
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
        <section className="container mx-auto px-4 py-24 max-w-4xl">
          <h1 className="text-4xl font-bold tracking-tight mb-8">Documentation</h1>

          <div className="grid gap-6 md:grid-cols-2 mb-12">
            <a
              href="https://github.com/your-repo/postrust-saas-starter/blob/main/docs/SETUP.md"
              className="block p-6 border rounded-lg hover:border-primary transition-colors"
              target="_blank"
              rel="noopener noreferrer"
            >
              <h3 className="font-semibold mb-2">Setup Guide</h3>
              <p className="text-sm text-muted-foreground">
                Get started with local development. Install dependencies, configure
                environment variables, and run the app.
              </p>
            </a>

            <a
              href="https://github.com/your-repo/postrust-saas-starter/blob/main/docs/AUTHENTICATION.md"
              className="block p-6 border rounded-lg hover:border-primary transition-colors"
              target="_blank"
              rel="noopener noreferrer"
            >
              <h3 className="font-semibold mb-2">Authentication</h3>
              <p className="text-sm text-muted-foreground">
                Configure NextAuth.js with email/password, GitHub, and Google OAuth
                providers.
              </p>
            </a>

            <a
              href="https://github.com/your-repo/postrust-saas-starter/blob/main/docs/DATABASE.md"
              className="block p-6 border rounded-lg hover:border-primary transition-colors"
              target="_blank"
              rel="noopener noreferrer"
            >
              <h3 className="font-semibold mb-2">Database</h3>
              <p className="text-sm text-muted-foreground">
                PostgreSQL schema, migrations, Row Level Security policies, and
                PostgREST configuration.
              </p>
            </a>

            <a
              href="https://github.com/your-repo/postrust-saas-starter/blob/main/docs/BILLING.md"
              className="block p-6 border rounded-lg hover:border-primary transition-colors"
              target="_blank"
              rel="noopener noreferrer"
            >
              <h3 className="font-semibold mb-2">Billing</h3>
              <p className="text-sm text-muted-foreground">
                Stripe integration, webhooks, subscriptions, and metered billing
                setup.
              </p>
            </a>

            <a
              href="https://github.com/your-repo/postrust-saas-starter/blob/main/docs/API.md"
              className="block p-6 border rounded-lg hover:border-primary transition-colors"
              target="_blank"
              rel="noopener noreferrer"
            >
              <h3 className="font-semibold mb-2">REST API Reference</h3>
              <p className="text-sm text-muted-foreground">
                Type-safe REST API client for teams, members, projects, API keys, and
                billing operations.
              </p>
            </a>

            <a
              href="https://github.com/your-repo/postrust-saas-starter/blob/main/docs/GRAPHQL.md"
              className="block p-6 border rounded-lg hover:border-primary transition-colors"
              target="_blank"
              rel="noopener noreferrer"
            >
              <h3 className="font-semibold mb-2">GraphQL API</h3>
              <p className="text-sm text-muted-foreground">
                Full GraphQL support with queries, mutations, and real-time
                WebSocket subscriptions.
              </p>
            </a>

            <a
              href="https://github.com/your-repo/postrust-saas-starter"
              className="block p-6 border rounded-lg hover:border-primary transition-colors"
              target="_blank"
              rel="noopener noreferrer"
            >
              <h3 className="font-semibold mb-2">GitHub Repository</h3>
              <p className="text-sm text-muted-foreground">
                View the source code, report issues, and contribute to the project.
              </p>
            </a>
          </div>

          <div className="prose prose-neutral dark:prose-invert max-w-none">
            <h2>Quick Start</h2>
            <ol>
              <li>Create an account or sign in with demo credentials</li>
              <li>Create your first team from the dashboard</li>
              <li>Invite team members via email</li>
              <li>Start creating projects and generating API keys</li>
            </ol>

            <h2>Demo Account</h2>
            <p>
              Try the app with our demo credentials:
            </p>
            <ul>
              <li><strong>Email:</strong> demo@example.com</li>
              <li><strong>Password:</strong> demo123456</li>
            </ul>

            <h2>Features</h2>

            <h3>Multi-tenant Teams</h3>
            <p>
              Users can create and belong to multiple teams. Each team has its own
              projects, API keys, and billing subscription.
            </p>

            <h3>Role-based Access</h3>
            <p>
              Three permission levels: Owner (full control), Admin (manage members
              and settings), and Member (view and edit projects).
            </p>

            <h3>Stripe Billing</h3>
            <p>
              Subscription management with Stripe. Supports monthly/yearly pricing,
              plan upgrades/downgrades, and metered usage billing.
            </p>

            <h3>API Keys</h3>
            <p>
              Generate team-scoped API keys with configurable scopes. Track usage
              and set expiration dates.
            </p>

            <h3>REST & GraphQL APIs</h3>
            <p>
              Choose between REST or GraphQL based on your needs. GraphQL provides
              queries, mutations, and real-time subscriptions via WebSocket.
            </p>

            <h2>Support</h2>
            <p>
              Need help? Check the documentation links above or open an issue on GitHub.
            </p>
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
