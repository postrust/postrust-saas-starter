-- PostREST SaaS Starter Kit - Seed Data
-- Run order: 004
--
-- Demo Accounts:
--   Email: demo@example.com | Password: demo123
--   Email: admin@example.com | Password: admin123
--   Email: user@example.com | Password: user123

-- =============================================================================
-- Default Plans
-- =============================================================================

INSERT INTO plans (id, name, description, billing_provider, features, limits, price_monthly, price_yearly, is_free, sort_order)
VALUES
    -- Free Plan
    (
        'free',
        'Free',
        'Perfect for getting started',
        'stripe',
        '["Up to 3 team members", "3 projects", "Basic support", "Community access"]'::jsonb,
        '{"team_members": 3, "projects": 3, "api_keys": 1}'::jsonb,
        0,
        0,
        true,
        0
    ),
    -- Pro Plan (Stripe)
    (
        'price_pro_monthly',
        'Pro',
        'For growing teams',
        'stripe',
        '["Up to 10 team members", "Unlimited projects", "Priority support", "API access", "Audit logs", "Custom webhooks"]'::jsonb,
        '{"team_members": 10, "projects": -1, "api_keys": 10}'::jsonb,
        2900,  -- $29/month
        29000, -- $290/year (2 months free)
        false,
        1
    ),
    -- Enterprise Plan (Stripe)
    (
        'price_enterprise_monthly',
        'Enterprise',
        'For large organizations',
        'stripe',
        '["Unlimited team members", "Unlimited projects", "24/7 support", "API access", "Audit logs", "Custom webhooks", "SSO/SAML", "Dedicated account manager", "SLA guarantee"]'::jsonb,
        '{"team_members": -1, "projects": -1, "api_keys": -1}'::jsonb,
        9900,  -- $99/month
        99000, -- $990/year (2 months free)
        false,
        2
    ),
    -- Pro Plan (LemonSqueezy)
    (
        'ls_pro_monthly',
        'Pro',
        'For growing teams',
        'lemonsqueezy',
        '["Up to 10 team members", "Unlimited projects", "Priority support", "API access", "Audit logs", "Custom webhooks"]'::jsonb,
        '{"team_members": 10, "projects": -1, "api_keys": 10}'::jsonb,
        2900,
        29000,
        false,
        1
    )
ON CONFLICT (id) DO UPDATE SET
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    features = EXCLUDED.features,
    limits = EXCLUDED.limits,
    price_monthly = EXCLUDED.price_monthly,
    price_yearly = EXCLUDED.price_yearly;

-- =============================================================================
-- Seed Demo Users
-- =============================================================================

INSERT INTO users (id, email, name, password_hash, email_verified, created_at)
VALUES
    (
        'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
        'demo@example.com',
        'Demo User',
        crypt('demo123', gen_salt('bf')),
        now(),
        now()
    ),
    (
        'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a22',
        'admin@example.com',
        'Admin User',
        crypt('admin123', gen_salt('bf')),
        now(),
        now()
    ),
    (
        'c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a33',
        'user@example.com',
        'Regular User',
        crypt('user123', gen_salt('bf')),
        now(),
        now()
    )
ON CONFLICT (email) DO UPDATE SET
    name = EXCLUDED.name,
    password_hash = EXCLUDED.password_hash,
    email_verified = EXCLUDED.email_verified;

-- =============================================================================
-- Seed Demo Teams
-- =============================================================================

INSERT INTO teams (id, name, slug, created_at)
VALUES
    (
        'd0eebc99-9c0b-4ef8-bb6d-6bb9bd380a44',
        'Demo Team',
        'demo-team',
        now()
    ),
    (
        'e0eebc99-9c0b-4ef8-bb6d-6bb9bd380a55',
        'Acme Corporation',
        'acme-corp',
        now()
    ),
    (
        'f0eebc99-9c0b-4ef8-bb6d-6bb9bd380a66',
        'Startup Inc',
        'startup-inc',
        now()
    )
ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name;

-- =============================================================================
-- Seed Team Memberships
-- =============================================================================

INSERT INTO team_members (team_id, user_id, role)
VALUES
    -- Demo User owns Demo Team
    ('d0eebc99-9c0b-4ef8-bb6d-6bb9bd380a44', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'owner'),
    -- Admin User owns Acme Corp, is admin of Demo Team
    ('e0eebc99-9c0b-4ef8-bb6d-6bb9bd380a55', 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a22', 'owner'),
    ('d0eebc99-9c0b-4ef8-bb6d-6bb9bd380a44', 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a22', 'admin'),
    -- Regular User owns Startup Inc, is member of Demo Team
    ('f0eebc99-9c0b-4ef8-bb6d-6bb9bd380a66', 'c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a33', 'owner'),
    ('d0eebc99-9c0b-4ef8-bb6d-6bb9bd380a44', 'c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a33', 'member')
ON CONFLICT (team_id, user_id) DO UPDATE SET
    role = EXCLUDED.role;

-- =============================================================================
-- Seed Demo Projects
-- =============================================================================

INSERT INTO projects (id, team_id, name, description, status, created_by)
VALUES
    (
        '10eebc99-9c0b-4ef8-bb6d-6bb9bd380a77',
        'd0eebc99-9c0b-4ef8-bb6d-6bb9bd380a44',
        'Website Redesign',
        'Complete overhaul of the company website with modern design',
        'active',
        'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'
    ),
    (
        '20eebc99-9c0b-4ef8-bb6d-6bb9bd380a88',
        'd0eebc99-9c0b-4ef8-bb6d-6bb9bd380a44',
        'Mobile App MVP',
        'First version of the mobile application',
        'active',
        'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'
    ),
    (
        '30eebc99-9c0b-4ef8-bb6d-6bb9bd380a99',
        'e0eebc99-9c0b-4ef8-bb6d-6bb9bd380a55',
        'Q4 Marketing Campaign',
        'End of year marketing push',
        'active',
        'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a22'
    ),
    (
        '40eebc99-9c0b-4ef8-bb6d-6bb9bd380aaa',
        'f0eebc99-9c0b-4ef8-bb6d-6bb9bd380a66',
        'Product Launch',
        'Launching the new product line',
        'active',
        'c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a33'
    ),
    (
        '50eebc99-9c0b-4ef8-bb6d-6bb9bd380abb',
        'd0eebc99-9c0b-4ef8-bb6d-6bb9bd380a44',
        'Legacy System Migration',
        'Migrating from old system - completed',
        'archived',
        'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a22'
    )
ON CONFLICT (id) DO UPDATE SET
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    status = EXCLUDED.status;

-- =============================================================================
-- Seed Demo Subscriptions (Free plan for all teams)
-- =============================================================================

INSERT INTO subscriptions (id, team_id, status, price_id, billing_provider, current_period_start, current_period_end)
VALUES
    (
        'sub_demo_team',
        'd0eebc99-9c0b-4ef8-bb6d-6bb9bd380a44',
        'active',
        'free',
        'stripe',
        now(),
        now() + interval '1 year'
    ),
    (
        'sub_acme_corp',
        'e0eebc99-9c0b-4ef8-bb6d-6bb9bd380a55',
        'active',
        'price_pro_monthly',
        'stripe',
        now(),
        now() + interval '1 month'
    ),
    (
        'sub_startup_inc',
        'f0eebc99-9c0b-4ef8-bb6d-6bb9bd380a66',
        'trialing',
        'price_pro_monthly',
        'stripe',
        now(),
        now() + interval '14 days'
    )
ON CONFLICT (id) DO UPDATE SET
    status = EXCLUDED.status,
    current_period_start = EXCLUDED.current_period_start,
    current_period_end = EXCLUDED.current_period_end;
