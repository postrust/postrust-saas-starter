import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';

const POSTRUST_URL = process.env.POSTRUST_URL || 'http://localhost:3001';

/**
 * Proxy API route that forwards requests to Postrust with authentication
 * This allows client components to call Postrust without needing to manage tokens
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { path: string[] } }
) {
  return proxyToPostrust(request, params.path);
}

export async function POST(
  request: NextRequest,
  { params }: { params: { path: string[] } }
) {
  return proxyToPostrust(request, params.path);
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: { path: string[] } }
) {
  return proxyToPostrust(request, params.path);
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { path: string[] } }
) {
  return proxyToPostrust(request, params.path);
}

async function proxyToPostrust(request: NextRequest, pathSegments: string[]) {
  const session = await auth();

  if (!session?.postrustToken) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const path = '/' + pathSegments.join('/');
  const url = new URL(request.url);
  const targetUrl = `${POSTRUST_URL}${path}${url.search}`;

  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    Authorization: `Bearer ${session.postrustToken}`,
  };

  // Copy prefer header if present
  const prefer = request.headers.get('Prefer');
  if (prefer) {
    headers['Prefer'] = prefer;
  }

  const fetchOptions: RequestInit = {
    method: request.method,
    headers,
  };

  // Include body for non-GET requests
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    try {
      const body = await request.text();
      if (body) {
        fetchOptions.body = body;
      }
    } catch {
      // No body
    }
  }

  try {
    const res = await fetch(targetUrl, fetchOptions);
    const text = await res.text();

    return new NextResponse(text || null, {
      status: res.status,
      headers: {
        'Content-Type': res.headers.get('Content-Type') || 'application/json',
      },
    });
  } catch (error) {
    console.error('Postrust proxy error:', error);
    return NextResponse.json(
      { error: 'Failed to connect to API' },
      { status: 502 }
    );
  }
}
