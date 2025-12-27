import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { users } from '@/lib/api';

export async function DELETE() {
  try {
    const session = await auth();

    if (!session?.postrustToken) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const result = await users.deleteAccount(session.postrustToken);

    return NextResponse.json(result);
  } catch (error) {
    console.error('Delete account error:', error);
    return NextResponse.json(
      { error: 'Failed to delete account' },
      { status: 500 }
    );
  }
}
