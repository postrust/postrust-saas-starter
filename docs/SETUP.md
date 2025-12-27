# Setup Guide

## Prerequisites

- Node.js 18+
- Docker and Docker Compose
- Stripe account (for billing features)

## Local Development Setup

### 1. Clone and Install

```bash
git clone <repository-url>
cd postrust-saas-starter
npm install
```

### 2. Environment Variables

Copy the example environment file:

```bash
cp apps/web/.env.example apps/web/.env.local
```

Configure the following variables:

```env
# PostgREST API
POSTRUST_URL=http://localhost:3001
POSTRUST_JWT_SECRET=your-jwt-secret-min-32-chars

# NextAuth.js
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=your-nextauth-secret

# OAuth Providers (optional)
GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=

# Stripe (optional - for billing)
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_PRICE_PRO_MONTHLY=price_...
STRIPE_PRICE_PRO_YEARLY=price_...
STRIPE_PRICE_ENTERPRISE_MONTHLY=price_...
STRIPE_PRICE_ENTERPRISE_YEARLY=price_...
```

### 3. Start Docker Services

```bash
docker-compose up -d
```

This starts:
- **PostgreSQL** on port 5432
- **PostgREST** on port 3001

### 4. Run Migrations

```bash
# Using docker
for f in packages/database/migrations/*.sql; do
  echo "Running $f"
  cat "$f" | docker exec -i saas-postgres psql -U postgres -d saas_starter
done
```

### 5. Start Development Server

```bash
npm run dev
```

Visit http://localhost:3000

## Demo Credentials

After running migrations, you can log in with:

- **Email:** demo@example.com
- **Password:** demo123456

## Docker Services

### PostgreSQL

```yaml
# Connection details
Host: localhost
Port: 5432
Database: saas_starter
Username: postgres
Password: postgres
```

### PostgREST

```yaml
# API endpoint
URL: http://localhost:3001
```

## Troubleshooting

### Connection Refused

If you get connection errors, ensure Docker services are running:

```bash
docker-compose ps
docker-compose logs postgres
docker-compose logs postrust
```

### Migration Errors

If migrations fail, check the database state:

```bash
docker exec -it saas-postgres psql -U postgres -d saas_starter -c "\dt"
```

### Reset Database

To start fresh:

```bash
docker-compose down -v
docker-compose up -d
# Re-run migrations
```

## Production Deployment

### Environment Variables

Set all environment variables in your deployment platform:

```env
# Required
POSTRUST_URL=https://your-postrust-api.com
POSTRUST_JWT_SECRET=<secure-secret>
NEXTAUTH_URL=https://your-app.com
NEXTAUTH_SECRET=<secure-secret>

# Stripe
STRIPE_SECRET_KEY=sk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...
```

### Database

Use a managed PostgreSQL service:
- Supabase
- Neon
- Railway
- AWS RDS

### PostgREST

Deploy PostgREST as a container or use:
- Supabase (includes PostgREST)
- Self-hosted on Railway/Render/Fly.io
