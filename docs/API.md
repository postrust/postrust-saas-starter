# API Reference

Postrust provides two API options:

- **REST API** - Traditional REST endpoints at `/api/*`
- **GraphQL API** - Full GraphQL support at `/api/graphql` (see [GraphQL Documentation](./GRAPHQL.md))

The API client (`lib/api.ts`) provides type-safe access to the REST backend.

## Authentication

All authenticated requests require a JWT token. The token is generated during sign-in and contains the user's ID and role.

```typescript
import { postrust } from '@/lib/api';

// Authenticated request
const data = await postrust('/teams', { token: session.postrustToken });

// Service role request (for webhooks/internal)
const data = await postrust('/rpc/some_function', { serviceRole: true });
```

## Users

### Get Current User

```typescript
import { users } from '@/lib/api';

const user = await users.getMe(token);
```

### Update User

```typescript
await users.update(token, userId, {
  name: 'New Name',
  image: 'https://example.com/avatar.jpg',
});
```

### Delete Account

```typescript
const result = await users.deleteAccount(token);
// { success: true, deleted_teams: 2, deleted_memberships: 5 }
```

## Teams

### List User's Teams

```typescript
import { teams, data } from '@/lib/api';

// Using data helper (recommended)
const myTeams = await data.getMyTeams(token);
// Returns: [{ id, name, slug, logo, role, created_at }]
```

### Get Team by Slug

```typescript
const team = await data.getTeamBySlug(token, 'my-team');
// Returns: [{ id, name, slug, logo, role }]
```

### Get Team Overview

```typescript
const overview = await data.getTeamOverview(token, 'my-team');
// Returns: [{
//   team_id, team_name, team_slug, team_logo,
//   user_role, project_count, member_count,
//   plan_name, plan_is_free
// }]
```

### Create Team

```typescript
const team = await teams.create(token, 'Team Name', 'team-slug');
```

### Update Team

```typescript
await teams.update(token, teamId, {
  name: 'New Name',
  logo: 'https://example.com/logo.png',
});
```

### Delete Team

```typescript
await teams.delete(token, teamId);
```

### Get Team Usage

```typescript
const usage = await teams.getUsage(token, teamId);
// Returns: {
//   team_members: { current: 3, limit: 10 },
//   projects: { current: 5, limit: 20 },
//   api_keys: { current: 2, limit: 5 },
//   plan: { id: 'pro', name: 'Pro', is_free: false }
// }
```

## Team Members

### List Members

```typescript
import { data } from '@/lib/api';

const members = await data.getTeamMembers(token, teamId);
// Returns: [{
//   id, team_id, user_id, role, created_at,
//   user_email, user_name, user_image
// }]
```

### Update Member Role

```typescript
import { members } from '@/lib/api';

await members.updateRole(token, memberId, 'admin');
// Roles: 'owner' | 'admin' | 'member'
```

### Remove Member

```typescript
await members.remove(token, memberId);
```

## Invitations

### List Invitations

```typescript
import { data } from '@/lib/api';

const invitations = await data.getTeamInvitations(token, teamId);
// Returns: [{
//   id, team_id, email, role, token,
//   invited_by, invited_by_name, invited_by_email,
//   expires_at, created_at
// }]
```

### Create Invitation

```typescript
const invitation = await data.createInvitation(
  token,
  teamId,
  'user@example.com',
  'member' // role
);
```

### Accept Invitation

```typescript
import { invitations } from '@/lib/api';

await invitations.accept(token, inviteToken);
```

### Delete Invitation

```typescript
await invitations.delete(token, invitationId);
```

## Projects

### List Projects

```typescript
import { projects } from '@/lib/api';

const projectList = await projects.list(token, teamId);
```

### Get Project

```typescript
const project = await projects.get(token, projectId);
```

### Create Project

```typescript
const project = await projects.create(
  token,
  teamId,
  'Project Name',
  'Optional description'
);
```

### Update Project

```typescript
await projects.update(token, projectId, {
  name: 'New Name',
  description: 'New description',
  status: 'archived',
});
```

### Delete Project

```typescript
await projects.delete(token, projectId);
// Sets status to 'deleted' (soft delete)
```

## API Keys

### List API Keys

```typescript
import { apiKeys } from '@/lib/api';

const keys = await apiKeys.list(token, teamId);
// Returns: [{ id, team_id, name, key_prefix, scopes, last_used_at, expires_at }]
```

### Create API Key

```typescript
const result = await apiKeys.create(
  token,
  teamId,
  'My API Key',
  ['read', 'write'] // scopes
);
// Returns: { key: 'sk_live_xxx...', key_id: 'uuid' }
// Note: Full key is only returned once!
```

### Delete API Key

```typescript
await apiKeys.delete(token, keyId);
```

## Audit Logs

### List Audit Logs

```typescript
import { auditLogs } from '@/lib/api';

const logs = await auditLogs.list(token, teamId, 50);
// Returns: [{
//   id, team_id, user_id, action, resource_type,
//   resource_id, metadata, ip_address, created_at
// }]
```

## Billing

See [Billing Documentation](./BILLING.md) for detailed billing API usage.

### Get Billing Info

```typescript
import { billing } from '@/lib/api';

const info = await billing.getTeamBillingInfo(token, teamId);
// Returns: [{
//   team_id, team_name, billing_customer_id,
//   plan_id, plan_name, plan_is_free, plan_features, plan_limits,
//   subscription_id, subscription_status, current_period_end,
//   member_count, project_count, api_key_count
// }]
```

### Get Dashboard Stats

```typescript
const stats = await billing.getDashboardStats(token);
// Returns: [{
//   total_teams, total_projects, total_api_keys,
//   teams: [{ id, name, slug, role, project_count, member_count, plan_name }]
// }]
```

### Get Plans

```typescript
const plans = await billing.getPlans();
// Returns: [{
//   id, name, description, features, limits,
//   price_monthly, price_yearly, is_free, sort_order
// }]
```

## Error Handling

All API functions throw `ApiError` on failure:

```typescript
import { ApiError, teams } from '@/lib/api';

try {
  await teams.create(token, name, slug);
} catch (error) {
  if (error instanceof ApiError) {
    console.log(error.status);  // HTTP status code
    console.log(error.code);    // Error code
    console.log(error.message); // Error message
    console.log(error.details); // Additional details
  }
}
```

## Type Definitions

All types are exported from `lib/api.ts`:

```typescript
import type {
  User,
  Team,
  TeamMember,
  Invitation,
  Plan,
  Subscription,
  Project,
  ApiKey,
  AuditLog,
  TeamUsage,
  BillingInfo,
  DashboardStats,
} from '@/lib/api';
```
