import NextAuth from 'next-auth';
import type { Provider } from 'next-auth/providers';
import Google from 'next-auth/providers/google';
import GitHub from 'next-auth/providers/github';
import Credentials from 'next-auth/providers/credentials';
import { SignJWT } from 'jose';
import { auth as postrustAuth } from './api';

const POSTRUST_JWT_SECRET = process.env.POSTRUST_JWT_SECRET || '';

async function generatePostrustToken(userId: string): Promise<string> {
  const secret = new TextEncoder().encode(POSTRUST_JWT_SECRET);

  const token = await new SignJWT({
    sub: userId,
    role: 'authenticated',
  })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setIssuedAt()
    .setExpirationTime('24h')
    .sign(secret);

  return token;
}

// Build providers list dynamically
const providers: Provider[] = [
  Google({
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  }),
  GitHub({
    clientId: process.env.GITHUB_CLIENT_ID,
    clientSecret: process.env.GITHUB_CLIENT_SECRET,
  }),
  // Username/Password credentials provider
  Credentials({
    name: 'Credentials',
    credentials: {
      email: { label: 'Email', type: 'email' },
      password: { label: 'Password', type: 'password' },
    },
    async authorize(credentials) {
      const email = credentials?.email as string;
      const password = credentials?.password as string;

      if (!email || !password) return null;

      try {
        // Authenticate via Postrust RPC
        const users = await postrustAuth.authenticate(email, password);

        if (!users || users.length === 0) return null;

        const user = users[0];
        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
        };
      } catch (error) {
        console.error('Authentication error:', error);
        return null;
      }
    },
  }),
];

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers,
  pages: {
    signIn: '/login',
    verifyRequest: '/verify',
    error: '/login',
  },
  callbacks: {
    async signIn({ user, account }) {
      if (!user.email) return false;

      // Skip DB sync for credentials provider (user already exists)
      if (account?.provider === 'credentials') {
        return true;
      }

      try {
        // Sync OAuth user via Postrust RPC
        await postrustAuth.syncOAuthUser(
          user.email,
          user.name || null,
          user.image || null,
          account?.provider !== 'resend'
        );
        return true;
      } catch (error) {
        console.error('Error syncing user to database:', error);
        return true; // Still allow sign in
      }
    },

    async jwt({ token, user, trigger }) {
      if (user?.email) {
        // Fetch user from database to get the UUID
        try {
          const users = await postrustAuth.getUserByEmail(user.email);

          if (users && users.length > 0) {
            token.userId = users[0].id;
            token.postrustToken = await generatePostrustToken(users[0].id);
          }
        } catch (error) {
          console.error('Error fetching user:', error);
        }
      }

      // Refresh Postrust token if needed
      if (trigger === 'update' && token.userId) {
        token.postrustToken = await generatePostrustToken(token.userId as string);
      }

      return token;
    },

    async session({ session, token }) {
      if (token.userId) {
        session.user.id = token.userId as string;
      }
      if (token.postrustToken) {
        session.postrustToken = token.postrustToken as string;
      }
      return session;
    },
  },
  session: {
    strategy: 'jwt',
    maxAge: 24 * 60 * 60, // 24 hours
  },
});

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
