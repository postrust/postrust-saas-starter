/**
 * GraphQL Client with WebSocket Subscriptions
 *
 * This module provides a GraphQL client that supports:
 * - Queries and mutations via HTTP
 * - Real-time subscriptions via WebSocket
 */

import { createClient, Client } from 'graphql-ws';

// Configuration
const GRAPHQL_HTTP_URL = process.env.NEXT_PUBLIC_GRAPHQL_URL || 'http://localhost:3001/api/graphql';
const GRAPHQL_WS_URL = process.env.NEXT_PUBLIC_GRAPHQL_WS_URL || 'ws://localhost:3001/api/graphql/ws';

// =============================================================================
// Types
// =============================================================================

export interface GraphQLResponse<T = unknown> {
  data?: T;
  errors?: GraphQLError[];
}

export interface GraphQLError {
  message: string;
  locations?: { line: number; column: number }[];
  path?: (string | number)[];
  extensions?: Record<string, unknown>;
}

export interface SubscriptionOptions<T = unknown> {
  query: string;
  variables?: Record<string, unknown>;
  onData: (data: T) => void;
  onError?: (error: Error) => void;
  onComplete?: () => void;
  token?: string;
}

// =============================================================================
// HTTP Client (Queries & Mutations)
// =============================================================================

/**
 * Execute a GraphQL query or mutation via HTTP
 */
export async function graphqlRequest<T = unknown>(
  query: string,
  variables?: Record<string, unknown>,
  token?: string
): Promise<GraphQLResponse<T>> {
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(GRAPHQL_HTTP_URL, {
    method: 'POST',
    headers,
    body: JSON.stringify({ query, variables }),
  });

  return response.json();
}

// =============================================================================
// WebSocket Client (Subscriptions)
// =============================================================================

let wsClient: Client | null = null;

/**
 * Get or create the WebSocket client
 */
function getWsClient(token?: string): Client {
  if (wsClient) {
    return wsClient;
  }

  wsClient = createClient({
    url: GRAPHQL_WS_URL,
    connectionParams: token ? { authorization: `Bearer ${token}` } : undefined,
    retryAttempts: 5,
    shouldRetry: () => true,
    on: {
      connected: () => console.log('[GraphQL] WebSocket connected'),
      closed: () => console.log('[GraphQL] WebSocket closed'),
      error: (error) => console.error('[GraphQL] WebSocket error:', error),
    },
  });

  return wsClient;
}

/**
 * Subscribe to a GraphQL subscription
 * Returns an unsubscribe function
 */
export function subscribe<T = unknown>(options: SubscriptionOptions<T>): () => void {
  const { query, variables, onData, onError, onComplete, token } = options;

  const client = getWsClient(token);

  const unsubscribe = client.subscribe(
    { query, variables },
    {
      next: (result) => {
        if (result.data) {
          onData(result.data as T);
        }
        if (result.errors) {
          onError?.(new Error(result.errors.map((e) => e.message).join(', ')));
        }
      },
      error: (error) => {
        onError?.(error instanceof Error ? error : new Error(String(error)));
      },
      complete: () => {
        onComplete?.();
      },
    }
  );

  return unsubscribe;
}

/**
 * Close the WebSocket connection
 */
export function closeConnection(): void {
  if (wsClient) {
    wsClient.dispose();
    wsClient = null;
  }
}

// =============================================================================
// Subscription Queries
// =============================================================================

export const SUBSCRIPTIONS = {
  // Subscribe to team changes
  teams: `
    subscription Teams {
      teams {
        id
        name
        slug
        logo
        created_at
        updated_at
      }
    }
  `,

  // Subscribe to team member changes
  teamMembers: `
    subscription TeamMembers {
      teamMembers {
        id
        team_id
        user_id
        role
        created_at
      }
    }
  `,

  // Subscribe to project changes
  projects: `
    subscription Projects {
      projects {
        id
        team_id
        name
        description
        status
        created_at
        updated_at
      }
    }
  `,

  // Subscribe to invitation changes
  invitations: `
    subscription Invitations {
      invitations {
        id
        team_id
        email
        role
        expires_at
        created_at
      }
    }
  `,

  // Subscribe to audit log changes
  auditLogs: `
    subscription AuditLogs {
      auditLogs {
        id
        team_id
        user_id
        action
        resource_type
        resource_id
        created_at
      }
    }
  `,

  // Subscribe to subscription changes
  subscriptions: `
    subscription Subscriptions {
      subscriptions {
        id
        team_id
        status
        price_id
        current_period_start
        current_period_end
        cancel_at
        created_at
        updated_at
      }
    }
  `,
};
