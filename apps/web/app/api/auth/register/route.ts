import { NextResponse } from 'next/server';
import { auth as postrustAuth, ApiError } from '@/lib/api';

export async function POST(request: Request) {
  try {
    const { email, password, name } = await request.json();

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email and password are required' },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: 'Password must be at least 6 characters' },
        { status: 400 }
      );
    }

    // Register via Postrust RPC
    const users = await postrustAuth.register(email, password, name);

    if (!users || users.length === 0) {
      return NextResponse.json(
        { error: 'Registration failed' },
        { status: 500 }
      );
    }

    const newUser = users[0];

    return NextResponse.json({
      id: newUser.id,
      email: newUser.email,
      name: newUser.name,
    });
  } catch (error) {
    console.error('Registration error:', error);

    if (error instanceof ApiError) {
      if (error.status === 409 || error.message.includes('already exists')) {
        return NextResponse.json(
          { error: 'User with this email already exists' },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }

    return NextResponse.json(
      { error: 'Registration failed' },
      { status: 500 }
    );
  }
}
