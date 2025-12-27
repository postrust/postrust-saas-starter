import Link from 'next/link';

export default function TermsPage() {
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
          <h1 className="text-4xl font-bold tracking-tight mb-8">Terms of Service</h1>

          <div className="prose prose-neutral dark:prose-invert max-w-none">
            <p className="text-muted-foreground">Last updated: {new Date().toLocaleDateString()}</p>

            <h2>1. Acceptance of Terms</h2>
            <p>
              By accessing and using SaaS Starter, you accept and agree to be bound by the
              terms and provisions of this agreement.
            </p>

            <h2>2. Description of Service</h2>
            <p>
              SaaS Starter provides a software-as-a-service platform for team collaboration
              and project management. We reserve the right to modify or discontinue the
              service at any time.
            </p>

            <h2>3. User Accounts</h2>
            <p>
              You are responsible for maintaining the confidentiality of your account
              credentials and for all activities that occur under your account.
            </p>

            <h2>4. Acceptable Use</h2>
            <p>You agree not to:</p>
            <ul>
              <li>Use the service for any unlawful purpose</li>
              <li>Attempt to gain unauthorized access to any part of the service</li>
              <li>Interfere with or disrupt the service</li>
              <li>Upload malicious code or content</li>
            </ul>

            <h2>5. Payment Terms</h2>
            <p>
              Paid subscriptions are billed in advance on a monthly or annual basis.
              Refunds are handled on a case-by-case basis.
            </p>

            <h2>6. Intellectual Property</h2>
            <p>
              The service and its original content, features, and functionality are
              owned by SaaS Starter and are protected by international copyright,
              trademark, and other intellectual property laws.
            </p>

            <h2>7. Limitation of Liability</h2>
            <p>
              In no event shall SaaS Starter be liable for any indirect, incidental,
              special, consequential, or punitive damages.
            </p>

            <h2>8. Changes to Terms</h2>
            <p>
              We reserve the right to modify these terms at any time. We will notify
              users of any material changes via email or through the service.
            </p>

            <h2>9. Contact</h2>
            <p>
              If you have any questions about these Terms, please contact us.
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
