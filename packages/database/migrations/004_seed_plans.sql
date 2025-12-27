-- PostREST SaaS Starter Kit - Seed Data
-- Run order: 004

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
