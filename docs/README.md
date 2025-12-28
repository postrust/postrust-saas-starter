# Postrust SaaS Starter Kit Documentation

A modern SaaS starter kit built with Next.js 14, Postrust, and PostgreSQL. Postrust provides both REST and GraphQL APIs with real-time subscriptions.

## Documentation Index

- [Setup Guide](./SETUP.md) - Getting started and local development
- [Authentication](./AUTHENTICATION.md) - NextAuth.js configuration
- [Database](./DATABASE.md) - Schema, migrations, and Postrust
- [Billing](./BILLING.md) - Stripe integration and webhooks
- [REST API Reference](./API.md) - Postrust REST API client usage
- [GraphQL API](./GRAPHQL.md) - GraphQL queries, mutations, and subscriptions

## Architecture Overview

```
                              ┌─────────────────┐
                         ┌───▶│   REST API      │
                         │    │  /api/*         │
┌─────────────────┐      │    └─────────────────┘
│   Next.js App   │──────┤                           ┌─────────────────┐
│  (apps/web)     │      │    ┌─────────────────┐    │   PostgreSQL    │
└─────────────────┘      ├───▶│  GraphQL API    │───▶│   Database      │
        │                │    │  /api/graphql   │    └─────────────────┘
        │                │    └─────────────────┘          │
        │                │                                 │
        │                │    ┌─────────────────┐          │
        │                └───▶│  Subscriptions  │◀─────────┘
        │                     │  (WebSocket)    │    LISTEN/NOTIFY
        ▼                     └─────────────────┘
┌─────────────────┐
│     Stripe      │                    ▲
│   (Billing)     │                    │
└─────────────────┘           ┌────────┴────────┐
                              │    Postrust     │
                              │   (Rust API)    │
                              └─────────────────┘
```

## Key Features

- **Multi-tenant Teams** - Users can create and belong to multiple teams
- **Role-based Access** - Owner, Admin, and Member roles
- **Stripe Billing** - Subscriptions, metered billing, and plan sync
- **Row Level Security** - PostgreSQL RLS for data isolation
- **API Keys** - Team-scoped API key generation
- **REST & GraphQL APIs** - Choose REST or GraphQL based on your needs
- **Real-time Subscriptions** - WebSocket-based GraphQL subscriptions for live updates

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
