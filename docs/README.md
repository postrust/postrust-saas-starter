# PostREST SaaS Starter Kit Documentation

A modern SaaS starter kit built with Next.js 14, PostgREST, and PostgreSQL.

## Documentation Index

- [Setup Guide](./SETUP.md) - Getting started and local development
- [Authentication](./AUTHENTICATION.md) - NextAuth.js configuration
- [Database](./DATABASE.md) - Schema, migrations, and PostgREST
- [Billing](./BILLING.md) - Stripe integration and webhooks
- [API Reference](./API.md) - PostgREST API client usage

## Architecture Overview

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│   Next.js App   │────▶│    PostgREST    │────▶│   PostgreSQL    │
│  (apps/web)     │     │  (REST API)     │     │   Database      │
└─────────────────┘     └─────────────────┘     └─────────────────┘
        │
        ▼
┌─────────────────┐
│     Stripe      │
│   (Billing)     │
└─────────────────┘
```

## Key Features

- **Multi-tenant Teams** - Users can create and belong to multiple teams
- **Role-based Access** - Owner, Admin, and Member roles
- **Stripe Billing** - Subscriptions, metered billing, and plan sync
- **Row Level Security** - PostgreSQL RLS for data isolation
- **API Keys** - Team-scoped API key generation

## Project Structure

```
postrust-saas-starter/
├── apps/
│   └── web/                 # Next.js 14 application
│       ├── app/             # App router pages
│       ├── components/      # React components
│       └── lib/             # Utilities and API client
├── packages/
│   └── database/
│       └── migrations/      # SQL migration files
├── docs/                    # Documentation
└── docker-compose.yml       # Local development services
```

## Quick Start

```bash
# Install dependencies
npm install

# Start database and PostgREST
docker-compose up -d

# Run migrations
./scripts/run-migrations.sh

# Start development server
npm run dev
```

See [Setup Guide](./SETUP.md) for detailed instructions.
