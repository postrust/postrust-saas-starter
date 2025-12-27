# Database Schema

The database uses PostgreSQL with PostgREST for the REST API layer. Row Level Security (RLS) ensures data isolation between teams.

## Schema Overview

```
┌─────────────┐     ┌─────────────────┐     ┌─────────────┐
│    users    │────▶│  team_members   │◀────│    teams    │
└─────────────┘     └─────────────────┘     └─────────────┘
                            │                      │
                            ▼                      ▼
                    ┌─────────────┐        ┌─────────────────┐
                    │ invitations │        │  subscriptions  │
                    └─────────────┘        └─────────────────┘
                                                   │
┌─────────────┐     ┌─────────────┐        ┌─────────────────┐
│  projects   │────▶│   api_keys  │        │      plans      │
└─────────────┘     └─────────────┘        └─────────────────┘
                           │
                    ┌─────────────┐
                    │ audit_logs  │
                    └─────────────┘
```

## Tables

### users

```sql
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT UNIQUE NOT NULL,
    name TEXT,
    image TEXT,
    password_hash TEXT,           -- For credentials auth
    email_verified TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);
```

### teams

```sql
CREATE TABLE teams (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    logo TEXT,
    billing_customer_id TEXT,     -- Stripe customer ID
    billing_provider billing_provider, -- 'stripe' or 'lemonsqueezy'
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);
```

### team_members

```sql
CREATE TABLE team_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role team_role NOT NULL DEFAULT 'member', -- 'owner', 'admin', 'member'
    created_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(team_id, user_id)
);
```

### invitations

```sql
CREATE TABLE invitations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    role team_role NOT NULL DEFAULT 'member',
    token TEXT UNIQUE NOT NULL,
    invited_by UUID NOT NULL REFERENCES users(id),
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(team_id, email)
);
```

### plans

```sql
CREATE TABLE plans (
    id TEXT PRIMARY KEY,           -- Stripe price ID
    name TEXT NOT NULL,
    description TEXT,
    billing_provider billing_provider NOT NULL,
    features JSONB DEFAULT '[]',   -- Array of feature strings
    limits JSONB DEFAULT '{}',     -- { members: 10, projects: 5 }
    price_monthly INT,             -- In cents
    price_yearly INT,              -- In cents
    is_free BOOLEAN DEFAULT false,
    sort_order INT DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT now()
);
```

### subscriptions

```sql
CREATE TABLE subscriptions (
    id TEXT PRIMARY KEY,           -- Stripe subscription ID
    team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
    status subscription_status NOT NULL,
    price_id TEXT REFERENCES plans(id),
    quantity INT DEFAULT 1,
    billing_provider billing_provider NOT NULL,
    current_period_start TIMESTAMPTZ,
    current_period_end TIMESTAMPTZ,
    cancel_at TIMESTAMPTZ,
    canceled_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);
```

### projects

```sql
CREATE TABLE projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    status project_status DEFAULT 'active', -- 'active', 'archived', 'deleted'
    settings JSONB DEFAULT '{}',
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);
```

### api_keys

```sql
CREATE TABLE api_keys (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    key_hash TEXT NOT NULL,        -- Hashed key
    key_prefix TEXT NOT NULL,      -- First 8 chars for display
    scopes TEXT[] DEFAULT ARRAY['read'],
    last_used_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT now()
);
```

### audit_logs

```sql
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    team_id UUID REFERENCES teams(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id),
    action TEXT NOT NULL,
    resource_type TEXT NOT NULL,
    resource_id TEXT,
    metadata JSONB DEFAULT '{}',
    ip_address INET,
    created_at TIMESTAMPTZ DEFAULT now()
);
```

### usage_records

```sql
CREATE TABLE usage_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
    subscription_id TEXT NOT NULL,
    subscription_item_id TEXT NOT NULL,
    meter_name TEXT NOT NULL,
    quantity INT NOT NULL,
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    stripe_usage_record_id TEXT,
    synced_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT now()
);
```

## Enums

```sql
CREATE TYPE team_role AS ENUM ('owner', 'admin', 'member');
CREATE TYPE subscription_status AS ENUM ('active', 'trialing', 'past_due', 'canceled', 'incomplete');
CREATE TYPE project_status AS ENUM ('active', 'archived', 'deleted');
CREATE TYPE billing_provider AS ENUM ('stripe', 'lemonsqueezy');
```

## Row Level Security (RLS)

RLS policies ensure users can only access data they're authorized to see.

### Team Access

```sql
-- Users can only see teams they're members of
CREATE POLICY "Users can view their teams"
ON teams FOR SELECT
USING (
    EXISTS (
        SELECT 1 FROM team_members
        WHERE team_members.team_id = teams.id
        AND team_members.user_id = auth.uid()
    )
);
```

### Role-Based Permissions

```sql
-- Only owners and admins can update team
CREATE POLICY "Owners and admins can update team"
ON teams FOR UPDATE
USING (
    EXISTS (
        SELECT 1 FROM team_members
        WHERE team_members.team_id = teams.id
        AND team_members.user_id = auth.uid()
        AND team_members.role IN ('owner', 'admin')
    )
);
```

### Service Role Bypass

The service role bypasses RLS for internal operations:

```sql
-- Service role can access all data
ALTER TABLE teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE teams FORCE ROW LEVEL SECURITY;

-- Grant service_role full access
GRANT ALL ON teams TO service_role;
```

## JWT Authentication

PostgREST uses JWT for authentication. The `auth.uid()` function extracts the user ID:

```sql
CREATE OR REPLACE FUNCTION auth.uid()
RETURNS UUID AS $$
BEGIN
    RETURN (current_setting('request.jwt.claims', true)::json->>'sub')::UUID;
EXCEPTION
    WHEN OTHERS THEN RETURN NULL;
END;
$$ LANGUAGE plpgsql STABLE;
```

## Migrations

Migrations are in `packages/database/migrations/`:

| File | Description |
|------|-------------|
| 001_initial_schema.sql | Tables and types |
| 002_rls_policies.sql | Row level security |
| 003_functions.sql | Core PostgreSQL functions |
| 004_seed_data.sql | Seed plans and demo users |
| 005_password_auth.sql | Password authentication |
| 006_api_functions.sql | API helper functions |
| 007_billing_functions.sql | Stripe billing functions |

### Running Migrations

```bash
# Run all migrations
for f in packages/database/migrations/*.sql; do
  echo "Running $f"
  cat "$f" | docker exec -i saas-postgres psql -U postgres -d saas_starter
done

# Run single migration
cat packages/database/migrations/007_billing_functions.sql | \
  docker exec -i saas-postgres psql -U postgres -d saas_starter
```

## Key Functions

### create_team

Creates a team and adds the creator as owner:

```sql
SELECT * FROM create_team('My Team', 'my-team');
```

### get_team_usage

Returns current usage vs plan limits:

```sql
SELECT * FROM get_team_usage('team-uuid');
```

### generate_api_key

Creates a new API key (returns full key only once):

```sql
SELECT * FROM generate_api_key('team-uuid', 'My Key', ARRAY['read', 'write']);
```

### delete_account

Deletes user account and associated data:

```sql
SELECT * FROM delete_account();
```

## PostgREST Configuration

PostgREST exposes the database as a REST API:

```yaml
# docker-compose.yml
postrust:
  environment:
    PGRST_DB_URI: postgres://postgres:postgres@postgres:5432/saas_starter
    PGRST_DB_SCHEMAS: public
    PGRST_DB_ANON_ROLE: anon
    PGRST_JWT_SECRET: ${POSTRUST_JWT_SECRET}
```

### API Endpoints

| Endpoint | Description |
|----------|-------------|
| GET /teams | List teams (filtered by RLS) |
| POST /rpc/create_team | Call create_team function |
| PATCH /teams?id=eq.uuid | Update team |
| DELETE /teams?id=eq.uuid | Delete team |

### Query Parameters

```
# Filtering
GET /teams?slug=eq.my-team

# Selecting columns
GET /teams?select=id,name,slug

# Joining
GET /team_members?select=*,user:users(*)

# Ordering
GET /projects?order=created_at.desc

# Limiting
GET /audit_logs?limit=50
```

## Backup & Restore

### Backup

```bash
docker exec saas-postgres pg_dump -U postgres saas_starter > backup.sql
```

### Restore

```bash
cat backup.sql | docker exec -i saas-postgres psql -U postgres -d saas_starter
```
