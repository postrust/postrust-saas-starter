# GraphQL API

Postrust provides a full-featured GraphQL API with queries, mutations, and real-time subscriptions.

## Endpoints

- **GraphQL**: `POST /api/graphql`
- **GraphQL Playground**: `GET /api/graphql`
- **WebSocket Subscriptions**: `ws://localhost:3001/api/graphql/ws`

## Authentication

Pass the JWT token in the Authorization header:

```bash
curl -X POST http://localhost:3001/api/graphql \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{"query":"{ users { id email name } }"}'
```

Without authentication, requests use the anonymous role with limited permissions.

## Queries

### List All Records

```graphql
query {
  users {
    id
    email
    name
    created_at
  }
}
```

### Query with Filters

```graphql
query {
  users(filter: { email: { ilike: "%@example.com" } }) {
    id
    email
    name
  }
}
```

### Query with Pagination

```graphql
query {
  teams(limit: 10, offset: 0) {
    id
    name
    slug
  }
}
```

### Query by Primary Key

```graphql
query {
  userByPk(id: 1) {
    id
    email
    name
  }
}
```

## Mutations

### Insert Single Record

```graphql
mutation {
  insertUserOne(objects: { email: "new@example.com", name: "New User" }) {
    id
    email
    name
  }
}
```

### Insert Multiple Records

```graphql
mutation {
  insertUsers(objects: [
    { email: "user1@example.com", name: "User 1" },
    { email: "user2@example.com", name: "User 2" }
  ]) {
    id
    email
    name
  }
}
```

### Update Records

```graphql
mutation {
  updateUsers(
    where: { email: { eq: "old@example.com" } }
    set: { name: "Updated Name" }
  ) {
    id
    email
    name
  }
}
```

### Delete Records

```graphql
mutation {
  deleteUsers(where: { email: { eq: "delete@example.com" } }) {
    id
    email
  }
}
```

## Subscriptions

Real-time subscriptions use WebSocket connections with the `graphql-transport-ws` protocol.

### Subscribe to Table Changes

```graphql
subscription {
  users {
    id
    email
    name
  }
}
```

### Available Subscriptions

Each table has a subscription field:

- `users` - User changes
- `teams` - Team changes
- `teamMembers` - Team membership changes
- `projects` - Project changes
- `apiKeys` - API key changes
- `invitations` - Invitation changes
- `subscriptions` - Billing subscription changes
- `plans` - Plan changes
- `auditLogs` - Audit log entries
- `usageRecords` - Usage record changes
- `webhooks` - Webhook changes

### WebSocket Connection Example

Using JavaScript:

```javascript
import { createClient } from 'graphql-ws';

const client = createClient({
  url: 'ws://localhost:3001/api/graphql/ws',
  connectionParams: {
    authorization: `Bearer ${token}`,
  },
});

// Subscribe to user changes
const unsubscribe = client.subscribe(
  {
    query: `subscription { users { id email name } }`,
  },
  {
    next: (data) => console.log('Received:', data),
    error: (err) => console.error('Error:', err),
    complete: () => console.log('Subscription complete'),
  }
);

// Cleanup
unsubscribe();
```

Using websocat:

```bash
echo '{"type":"connection_init","payload":{}}
{"id":"1","type":"subscribe","payload":{"query":"subscription { users { id email name } }"}}' \
  | websocat -t --protocol graphql-transport-ws ws://localhost:3001/api/graphql/ws
```

## Filter Operators

The following operators are available in filter conditions:

| Operator | Description | Example |
|----------|-------------|---------|
| `eq` | Equals | `{ email: { eq: "test@example.com" } }` |
| `neq` | Not equals | `{ status: { neq: "deleted" } }` |
| `gt` | Greater than | `{ created_at: { gt: "2024-01-01" } }` |
| `gte` | Greater than or equal | `{ count: { gte: 10 } }` |
| `lt` | Less than | `{ price: { lt: 100 } }` |
| `lte` | Less than or equal | `{ age: { lte: 30 } }` |
| `like` | SQL LIKE (case-sensitive) | `{ name: { like: "John%" } }` |
| `ilike` | SQL ILIKE (case-insensitive) | `{ email: { ilike: "%@gmail.com" } }` |
| `is_null` | Is NULL / Is NOT NULL | `{ deleted_at: { is_null: true } }` |

## GraphQL Playground

Access the interactive GraphQL Playground at `http://localhost:3001/api/graphql` to explore the schema and test queries.

Features:
- Schema documentation
- Query autocomplete
- Query history
- Variable support

## Type System

### Scalar Types

- `String` - Text values
- `Int` - 32-bit integers
- `BigInt` - 64-bit integers
- `Float` - Floating point numbers
- `BigDecimal` - Arbitrary precision decimals
- `Boolean` - True/false values
- `UUID` - UUID strings
- `Date` - ISO 8601 date (YYYY-MM-DD)
- `DateTime` - ISO 8601 datetime
- `Time` - ISO 8601 time (HH:MM:SS)
- `JSON` - Arbitrary JSON values

### Generated Types

For each database table, Postrust generates:

- Object type (e.g., `User`, `Team`)
- Query fields (e.g., `users`, `userByPk`)
- Mutation fields (e.g., `insertUsers`, `updateUsers`, `deleteUsers`)
- Subscription fields (e.g., `users` subscription)

## Integration with Next.js

### Using the GraphQL Client

Create a GraphQL client helper:

```typescript
// lib/graphql.ts
const GRAPHQL_URL = process.env.NEXT_PUBLIC_POSTRUST_URL + '/api/graphql';

export async function graphql<T>(
  query: string,
  variables?: Record<string, unknown>,
  token?: string
): Promise<T> {
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(GRAPHQL_URL, {
    method: 'POST',
    headers,
    body: JSON.stringify({ query, variables }),
  });

  const json = await response.json();

  if (json.errors) {
    throw new Error(json.errors[0].message);
  }

  return json.data;
}
```

### Example Usage

```typescript
// Fetch users
const data = await graphql<{ users: User[] }>(
  `query { users { id email name } }`,
  undefined,
  session.postrustToken
);

// Create a team
const result = await graphql<{ insertTeamOne: Team }>(
  `mutation CreateTeam($name: String!, $slug: String!) {
    insertTeamOne(objects: { name: $name, slug: $slug }) {
      id
      name
      slug
    }
  }`,
  { name: 'My Team', slug: 'my-team' },
  session.postrustToken
);
```

## Error Handling

GraphQL errors are returned in the `errors` array:

```json
{
  "data": null,
  "errors": [
    {
      "message": "Permission denied",
      "locations": [{ "line": 1, "column": 3 }],
      "path": ["users"]
    }
  ]
}
```

Common error scenarios:
- **Permission denied** - User doesn't have access to the resource
- **Non-null field returned null** - A required field is missing
- **Unknown field** - Field doesn't exist in the schema

## Comparison: REST vs GraphQL

| Feature | REST API | GraphQL API |
|---------|----------|-------------|
| Endpoint | Multiple (`/api/users`, `/api/teams`) | Single (`/api/graphql`) |
| Data shape | Fixed response | Client-specified fields |
| Multiple resources | Multiple requests | Single request |
| Real-time | Not supported | Subscriptions |
| Caching | HTTP caching | Client-side |
| Type safety | Via TypeScript | Schema introspection |

Use **REST** when:
- Simple CRUD operations
- HTTP caching is important
- Simpler debugging needed

Use **GraphQL** when:
- Need real-time updates (subscriptions)
- Fetching related data in one request
- Client needs flexible data shapes
