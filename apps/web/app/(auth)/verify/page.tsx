import Link from 'next/link';

export default function VerifyPage() {
  return (
    <div className="rounded-lg border bg-card p-8 shadow-sm text-center">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
        <svg
          className="h-6 w-6 text-primary"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
          />
        </svg>
      </div>
      <h1 className="text-2xl font-bold">Check your email</h1>
      <p className="mt-2 text-muted-foreground">
        We&apos;ve sent you a magic link to sign in. Click the link in your email to continue.
      </p>
      <p className="mt-6 text-sm text-muted-foreground">
        Didn&apos;t receive the email?{' '}
        <Link href="/login" className="font-medium text-primary hover:underline">
          Try again
        </Link>
      </p>
    </div>
  );
}
