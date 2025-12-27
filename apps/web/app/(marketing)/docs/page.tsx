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

          <div className="prose prose-neutral dark:prose-invert max-w-none">
            <h2>Getting Started</h2>
            <p>
              Welcome to SaaS Starter! This guide will help you get up and running quickly.
            </p>

            <h3>Quick Start</h3>
            <ol>
              <li>Create an account or sign in</li>
              <li>Create your first team</li>
              <li>Invite team members</li>
              <li>Start collaborating on projects</li>
            </ol>

            <h2>Features</h2>

            <h3>Authentication</h3>
            <p>
              SaaS Starter supports multiple authentication methods including email/password,
              magic links, and OAuth with Google and GitHub.
            </p>

            <h3>Team Management</h3>
            <p>
              Create teams, invite members, and manage roles. Each team can have owners,
              admins, and members with different permission levels.
            </p>

            <h3>Billing</h3>
            <p>
              Integrated billing with Stripe for subscription management. Supports
              multiple pricing tiers and usage-based billing.
            </p>

            <h3>API Access</h3>
            <p>
              Generate API keys for programmatic access to your data. Full REST API
              with comprehensive documentation.
            </p>

            <h2>Support</h2>
            <p>
              Need help? Contact our support team or check out our community forums.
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
