-- PostREST SaaS Starter Kit - Dummy Seed Data
-- Run order: 006
--
-- Demo Accounts:
--   Email: demo@example.com | Password: demo123
--   Email: admin@example.com | Password: admin123
--   Email: user@example.com | Password: user123

-- =============================================================================
-- Seed Dummy Users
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
-- Seed Dummy Teams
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
-- Seed Dummy Projects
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
