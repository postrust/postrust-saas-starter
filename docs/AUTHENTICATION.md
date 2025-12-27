# Authentication

The starter kit uses NextAuth.js v5 for authentication, supporting both credentials (email/password) and OAuth providers.

## Supported Providers

- Email/Password (credentials)
- GitHub OAuth
- Google OAuth

## Configuration

### Environment Variables

```env
# NextAuth.js
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=your-secret-key

# GitHub OAuth (optional)
GITHUB_CLIENT_ID=your-client-id
GITHUB_CLIENT_SECRET=your-client-secret

# Google OAuth (optional)
GOOGLE_CLIENT_ID=your-client-id
GOOGLE_CLIENT_SECRET=your-client-secret
```

### Setting Up OAuth Providers

#### GitHub

1. Go to GitHub Settings > Developer Settings > OAuth Apps
2. Create a new OAuth App
3. Set Homepage URL: `http://localhost:3000`
4. Set Callback URL: `http://localhost:3000/api/auth/callback/github`
5. Copy Client ID and Client Secret to environment variables

#### Google

1. Go to Google Cloud Console > APIs & Services > Credentials
2. Create OAuth 2.0 Client ID
3. Set Authorized JavaScript origins: `http://localhost:3000`
4. Set Authorized redirect URIs: `http://localhost:3000/api/auth/callback/google`
5. Copy Client ID and Client Secret to environment variables

## How It Works

### JWT Token Flow

1. User signs in via credentials or OAuth
2. NextAuth.js authenticates and calls `jwt` callback
3. A PostgREST JWT is generated with the user's ID
4. The JWT is stored in the session and used for API calls

```typescript
// lib/auth.ts
callbacks: {
  async jwt({ token, user }) {
    if (user) {
      // Generate PostgREST JWT
      token.postrustToken = await generatePostrustToken(user.id);
    }
    return token;
  },
  async session({ session, token }) {
    session.postrustToken = token.postrustToken;
    return session;
  },
}
```

### User Sync

OAuth users are synced to the database on first sign-in:

```typescript
// On OAuth sign-in
const result = await auth.syncOAuthUser(
  profile.email,
  profile.name,
  profile.image,
  true // email verified
);
```

Credentials users are created via registration:

```typescript
// On registration
await auth.register(email, password, name);
```

## Session Usage

### Server Components

```typescript
import { auth } from '@/lib/auth';

export default async function Page() {
  const session = await auth();

  if (!session) {
    redirect('/login');
  }

  // Use session.postrustToken for API calls
  const teams = await data.getMyTeams(session.postrustToken);
}
```

### Client Components

```typescript
'use client';

import { useSession } from 'next-auth/react';

export function MyComponent() {
  const { data: session, status } = useSession();

  if (status === 'loading') return <div>Loading...</div>;
  if (!session) return <div>Not authenticated</div>;

  return <div>Hello, {session.user.name}</div>;
}
```

### API Routes

```typescript
import { auth } from '@/lib/auth';

export async function GET() {
  const session = await auth();

  if (!session) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Use session.postrustToken
}
```

## Sign In/Out

### Sign In

```typescript
import { signIn } from 'next-auth/react';

// Credentials
await signIn('credentials', {
  email: 'user@example.com',
  password: 'password',
  redirectTo: '/dashboard',
});

// OAuth
await signIn('github', { redirectTo: '/dashboard' });
await signIn('google', { redirectTo: '/dashboard' });
```

### Sign Out

```typescript
import { signOut } from 'next-auth/react';

await signOut({ callbackUrl: '/' });
```

## Password Authentication

### Registration

The registration flow:

1. User submits email, password, name
2. API calls `register_user` PostgreSQL function
3. Password is hashed with bcrypt
4. User record created in database
5. User is signed in automatically

```typescript
// pages/register - form submission
const response = await fetch('/api/auth/register', {
  method: 'POST',
  body: JSON.stringify({ email, password, name }),
});
```

### Login

```typescript
// pages/login - form submission
await signIn('credentials', {
  email,
  password,
  redirectTo: '/dashboard',
});
```

### Password Hashing

Passwords are hashed using bcrypt via pgcrypto:

```sql
-- Registration
INSERT INTO users (email, password_hash, ...)
VALUES (email, crypt(password, gen_salt('bf')), ...);

-- Authentication
SELECT * FROM users
WHERE email = p_email
  AND password_hash = crypt(p_password, password_hash);
```

## Protecting Routes

### Middleware

The middleware protects dashboard routes:

```typescript
// middleware.ts
export { auth as middleware } from '@/lib/auth';

export const config = {
  matcher: ['/dashboard/:path*', '/teams/:path*', '/account/:path*'],
};
```

### Route Groups

```
app/
├── (auth)/           # Public auth pages
│   ├── login/
│   └── register/
├── (dashboard)/      # Protected pages
│   ├── dashboard/
│   ├── teams/
│   └── account/
└── (marketing)/      # Public pages
    ├── pricing/
    └── docs/
```

## Session Types

Extended session types in `types/next-auth.d.ts`:

```typescript
declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
      email: string;
      name?: string | null;
      image?: string | null;
    };
    postrustToken: string;
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    postrustToken?: string;
  }
}
```

## Security Considerations

1. **JWT Secret**: Use a strong, random secret for `POSTRUST_JWT_SECRET`
2. **HTTPS**: Always use HTTPS in production
3. **CSRF**: NextAuth.js handles CSRF protection automatically
4. **Rate Limiting**: Consider adding rate limiting to auth endpoints
5. **Password Requirements**: Implement password strength validation
