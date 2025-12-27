-- PostREST SaaS Starter Kit - Billing Functions
-- Run order: 008
-- Functions for Stripe integration and billing management

-- =============================================================================
-- Service Role Functions (for webhooks and checkout)
-- =============================================================================

-- Upsert Stripe customer ID for a team
CREATE OR REPLACE FUNCTION upsert_stripe_customer(
    p_team_id UUID,
    p_customer_id TEXT
) RETURNS TABLE (success BOOLEAN) AS $$
BEGIN
    UPDATE teams
    SET
        billing_customer_id = p_customer_id,
        billing_provider = 'stripe',
        updated_at = NOW()
    WHERE id = p_team_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Team not found';
    END IF;

    RETURN QUERY SELECT TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Upsert subscription from Stripe webhook
CREATE OR REPLACE FUNCTION upsert_subscription(
    p_team_id UUID,
    p_subscription_id TEXT,
    p_status TEXT,
    p_price_id TEXT,
    p_current_period_start TIMESTAMPTZ,
    p_current_period_end TIMESTAMPTZ,
    p_cancel_at TIMESTAMPTZ DEFAULT NULL
) RETURNS TABLE (success BOOLEAN) AS $$
DECLARE
    v_status subscription_status;
BEGIN
    -- Convert status string to enum
    v_status := p_status::subscription_status;

    -- Upsert subscription
    INSERT INTO subscriptions (
        id,
        team_id,
        status,
        price_id,
        billing_provider,
        current_period_start,
        current_period_end,
        cancel_at,
        updated_at
    ) VALUES (
        p_subscription_id,
        p_team_id,
        v_status,
        p_price_id,
        'stripe',
        p_current_period_start,
        p_current_period_end,
        p_cancel_at,
        NOW()
    )
    ON CONFLICT (id) DO UPDATE SET
        status = EXCLUDED.status,
        price_id = EXCLUDED.price_id,
        current_period_start = EXCLUDED.current_period_start,
        current_period_end = EXCLUDED.current_period_end,
        cancel_at = EXCLUDED.cancel_at,
        canceled_at = CASE
            WHEN EXCLUDED.status = 'canceled' AND subscriptions.canceled_at IS NULL THEN NOW()
            ELSE subscriptions.canceled_at
        END,
        updated_at = NOW();

    -- Log the action
    INSERT INTO audit_logs (team_id, action, resource_type, resource_id, metadata)
    VALUES (
        p_team_id,
        'subscription_updated',
        'subscription',
        p_subscription_id,
        jsonb_build_object(
            'status', p_status,
            'price_id', p_price_id,
            'period_end', p_current_period_end
        )
    );

    RETURN QUERY SELECT TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Delete/cancel subscription
CREATE OR REPLACE FUNCTION delete_subscription(
    p_subscription_id TEXT
) RETURNS TABLE (success BOOLEAN) AS $$
DECLARE
    v_team_id UUID;
BEGIN
    -- Get team_id before updating
    SELECT team_id INTO v_team_id FROM subscriptions WHERE id = p_subscription_id;

    IF v_team_id IS NULL THEN
        RAISE EXCEPTION 'Subscription not found';
    END IF;

    -- Mark as canceled
    UPDATE subscriptions
    SET
        status = 'canceled',
        canceled_at = NOW(),
        updated_at = NOW()
    WHERE id = p_subscription_id;

    -- Log the action
    INSERT INTO audit_logs (team_id, action, resource_type, resource_id)
    VALUES (
        v_team_id,
        'subscription_canceled',
        'subscription',
        p_subscription_id
    );

    RETURN QUERY SELECT TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Get team by Stripe customer ID (for webhook lookups)
CREATE OR REPLACE FUNCTION get_team_by_customer_id(
    p_customer_id TEXT
) RETURNS TABLE (
    team_id UUID,
    team_name TEXT,
    team_slug TEXT
) AS $$
BEGIN
    RETURN QUERY
    SELECT t.id, t.name::TEXT, t.slug::TEXT
    FROM teams t
    WHERE t.billing_customer_id = p_customer_id
    LIMIT 1;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- =============================================================================
-- Authenticated User Functions
-- =============================================================================

-- Get billing info for a team (user must be a member)
CREATE OR REPLACE FUNCTION get_team_billing_info(p_team_id UUID)
RETURNS TABLE (
    team_id UUID,
    team_name TEXT,
    billing_customer_id TEXT,
    plan_id TEXT,
    plan_name TEXT,
    plan_is_free BOOLEAN,
    plan_features JSONB,
    plan_limits JSONB,
    plan_price_monthly INT,
    plan_price_yearly INT,
    subscription_id TEXT,
    subscription_status TEXT,
    subscription_price_id TEXT,
    current_period_start TIMESTAMPTZ,
    current_period_end TIMESTAMPTZ,
    cancel_at TIMESTAMPTZ,
    member_count BIGINT,
    project_count BIGINT,
    api_key_count BIGINT
) AS $$
DECLARE
    v_plan plans;
    v_subscription subscriptions;
BEGIN
    -- Verify caller is a member of the team
    IF NOT EXISTS (
        SELECT 1 FROM team_members
        WHERE team_members.team_id = p_team_id AND team_members.user_id = auth.uid()
    ) THEN
        RAISE EXCEPTION 'Not a member of this team';
    END IF;

    -- Get active subscription if any
    SELECT * INTO v_subscription
    FROM subscriptions s
    WHERE s.team_id = p_team_id
      AND s.status IN ('active', 'trialing', 'past_due')
    ORDER BY s.created_at DESC
    LIMIT 1;

    -- Get plan based on subscription or default to free
    IF v_subscription IS NOT NULL THEN
        SELECT * INTO v_plan FROM plans WHERE plans.id = v_subscription.price_id;
    END IF;

    IF v_plan IS NULL THEN
        SELECT * INTO v_plan FROM plans WHERE plans.is_free = TRUE LIMIT 1;
    END IF;

    RETURN QUERY
    SELECT
        t.id,
        t.name::TEXT,
        t.billing_customer_id::TEXT,
        COALESCE(v_plan.id, 'free'),
        COALESCE(v_plan.name, 'Free')::TEXT,
        COALESCE(v_plan.is_free, TRUE),
        COALESCE(v_plan.features, '[]'::JSONB),
        COALESCE(v_plan.limits, '{}'::JSONB),
        v_plan.price_monthly,
        v_plan.price_yearly,
        v_subscription.id::TEXT,
        v_subscription.status::TEXT,
        v_subscription.price_id::TEXT,
        v_subscription.current_period_start,
        v_subscription.current_period_end,
        v_subscription.cancel_at,
        (SELECT COUNT(*) FROM team_members tm WHERE tm.team_id = p_team_id),
        (SELECT COUNT(*) FROM projects p WHERE p.team_id = p_team_id AND p.status != 'deleted'),
        (SELECT COUNT(*) FROM api_keys ak WHERE ak.team_id = p_team_id)
    FROM teams t
    WHERE t.id = p_team_id;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- Get dashboard stats for current user
CREATE OR REPLACE FUNCTION get_user_dashboard_stats()
RETURNS TABLE (
    total_teams BIGINT,
    total_projects BIGINT,
    total_api_keys BIGINT,
    teams JSONB
) AS $$
BEGIN
    RETURN QUERY
    WITH user_teams AS (
        SELECT t.id, t.name, t.slug, tm.role
        FROM teams t
        JOIN team_members tm ON t.id = tm.team_id
        WHERE tm.user_id = auth.uid()
    ),
    team_stats AS (
        SELECT
            ut.id,
            ut.name,
            ut.slug,
            ut.role::TEXT,
            (SELECT COUNT(*) FROM projects p WHERE p.team_id = ut.id AND p.status != 'deleted') as project_count,
            (SELECT COUNT(*) FROM team_members m WHERE m.team_id = ut.id) as member_count,
            COALESCE((SELECT pl.name FROM subscriptions s
                      JOIN plans pl ON s.price_id = pl.id
                      WHERE s.team_id = ut.id AND s.status IN ('active', 'trialing')
                      ORDER BY s.created_at DESC LIMIT 1),
                     (SELECT name FROM plans WHERE is_free = TRUE LIMIT 1),
                     'Free') as plan_name
        FROM user_teams ut
    )
    SELECT
        (SELECT COUNT(*) FROM user_teams),
        (SELECT COALESCE(SUM(project_count), 0) FROM team_stats),
        (SELECT COUNT(*) FROM api_keys ak
         JOIN user_teams ut ON ak.team_id = ut.id),
        (SELECT COALESCE(jsonb_agg(
            jsonb_build_object(
                'id', ts.id,
                'name', ts.name,
                'slug', ts.slug,
                'role', ts.role,
                'project_count', ts.project_count,
                'member_count', ts.member_count,
                'plan_name', ts.plan_name
            )
        ), '[]'::JSONB) FROM team_stats ts);
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- =============================================================================
-- Plan Sync Functions (for Stripe webhook)
-- =============================================================================

-- Sync a plan from Stripe (creates or updates)
CREATE OR REPLACE FUNCTION sync_plan(
    p_id TEXT,
    p_stripe_product_id TEXT,
    p_name TEXT,
    p_description TEXT,
    p_features JSONB,
    p_limits JSONB,
    p_price_monthly INT,
    p_price_yearly INT,
    p_is_metered BOOLEAN DEFAULT FALSE,
    p_meter_name TEXT DEFAULT NULL,
    p_meter_unit TEXT DEFAULT NULL,
    p_is_free BOOLEAN DEFAULT FALSE,
    p_sort_order INT DEFAULT 0
) RETURNS TABLE (success BOOLEAN) AS $$
BEGIN
    INSERT INTO plans (
        id,
        name,
        description,
        billing_provider,
        features,
        limits,
        price_monthly,
        price_yearly,
        is_free,
        sort_order
    ) VALUES (
        p_id,
        p_name,
        p_description,
        'stripe',
        p_features,
        COALESCE(p_limits, '{}'::JSONB) ||
        CASE WHEN p_is_metered THEN
            jsonb_build_object('is_metered', true, 'meter_name', p_meter_name, 'meter_unit', p_meter_unit)
        ELSE '{}'::JSONB END,
        p_price_monthly,
        p_price_yearly,
        p_is_free,
        p_sort_order
    )
    ON CONFLICT (id) DO UPDATE SET
        name = EXCLUDED.name,
        description = EXCLUDED.description,
        features = EXCLUDED.features,
        limits = EXCLUDED.limits,
        price_monthly = EXCLUDED.price_monthly,
        price_yearly = EXCLUDED.price_yearly,
        is_free = EXCLUDED.is_free,
        sort_order = EXCLUDED.sort_order;

    -- Log the sync
    INSERT INTO audit_logs (action, resource_type, resource_id, metadata)
    VALUES (
        'plan_synced',
        'plan',
        p_id,
        jsonb_build_object(
            'stripe_product_id', p_stripe_product_id,
            'name', p_name,
            'is_metered', p_is_metered
        )
    );

    RETURN QUERY SELECT TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================================================
-- Metered Billing Functions
-- =============================================================================

-- Create usage_records table if not exists
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_tables WHERE tablename = 'usage_records') THEN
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
            created_at TIMESTAMPTZ DEFAULT now() NOT NULL
        );

        CREATE INDEX idx_usage_records_team ON usage_records(team_id);
        CREATE INDEX idx_usage_records_subscription ON usage_records(subscription_id);
        CREATE INDEX idx_usage_records_timestamp ON usage_records(recorded_at DESC);
        CREATE INDEX idx_usage_records_unsynced ON usage_records(synced_at) WHERE synced_at IS NULL;
    END IF;
END $$;

-- Record usage for metered billing
CREATE OR REPLACE FUNCTION record_usage(
    p_team_id UUID,
    p_subscription_id TEXT,
    p_subscription_item_id TEXT,
    p_meter_name TEXT,
    p_quantity INT,
    p_recorded_at TIMESTAMPTZ DEFAULT NOW()
) RETURNS TABLE (usage_record_id UUID) AS $$
DECLARE
    v_record_id UUID;
BEGIN
    -- Verify team exists
    IF NOT EXISTS (SELECT 1 FROM teams WHERE id = p_team_id) THEN
        RAISE EXCEPTION 'Team not found';
    END IF;

    -- Insert usage record
    INSERT INTO usage_records (
        team_id,
        subscription_id,
        subscription_item_id,
        meter_name,
        quantity,
        recorded_at
    ) VALUES (
        p_team_id,
        p_subscription_id,
        p_subscription_item_id,
        p_meter_name,
        p_quantity,
        p_recorded_at
    ) RETURNING id INTO v_record_id;

    RETURN QUERY SELECT v_record_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Mark usage record as synced to Stripe
CREATE OR REPLACE FUNCTION mark_usage_synced(
    p_usage_record_id UUID,
    p_stripe_usage_record_id TEXT
) RETURNS TABLE (success BOOLEAN) AS $$
BEGIN
    UPDATE usage_records
    SET
        stripe_usage_record_id = p_stripe_usage_record_id,
        synced_at = NOW()
    WHERE id = p_usage_record_id;

    RETURN QUERY SELECT TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Get unsynced usage records (for batch sync to Stripe)
CREATE OR REPLACE FUNCTION get_unsynced_usage_records(
    p_limit INT DEFAULT 100
) RETURNS TABLE (
    id UUID,
    team_id UUID,
    subscription_id TEXT,
    subscription_item_id TEXT,
    meter_name TEXT,
    quantity INT,
    recorded_at TIMESTAMPTZ
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        ur.id,
        ur.team_id,
        ur.subscription_id,
        ur.subscription_item_id,
        ur.meter_name,
        ur.quantity,
        ur.recorded_at
    FROM usage_records ur
    WHERE ur.synced_at IS NULL
    ORDER BY ur.recorded_at ASC
    LIMIT p_limit;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- Get usage summary for a team (for dashboard display)
CREATE OR REPLACE FUNCTION get_team_usage_summary(
    p_team_id UUID,
    p_start_date TIMESTAMPTZ DEFAULT date_trunc('month', NOW()),
    p_end_date TIMESTAMPTZ DEFAULT NOW()
) RETURNS TABLE (
    meter_name TEXT,
    total_quantity BIGINT,
    record_count BIGINT
) AS $$
BEGIN
    -- Verify caller is a member of the team
    IF NOT EXISTS (
        SELECT 1 FROM team_members
        WHERE team_members.team_id = p_team_id AND team_members.user_id = auth.uid()
    ) THEN
        RAISE EXCEPTION 'Not a member of this team';
    END IF;

    RETURN QUERY
    SELECT
        ur.meter_name::TEXT,
        SUM(ur.quantity)::BIGINT as total_quantity,
        COUNT(*)::BIGINT as record_count
    FROM usage_records ur
    WHERE ur.team_id = p_team_id
      AND ur.recorded_at >= p_start_date
      AND ur.recorded_at <= p_end_date
    GROUP BY ur.meter_name
    ORDER BY ur.meter_name;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- =============================================================================
-- Grant permissions
-- =============================================================================

-- Service role functions (for webhooks)
GRANT EXECUTE ON FUNCTION sync_plan(TEXT, TEXT, TEXT, TEXT, JSONB, JSONB, INT, INT, BOOLEAN, TEXT, TEXT, BOOLEAN, INT) TO service_role;
GRANT EXECUTE ON FUNCTION record_usage(UUID, TEXT, TEXT, TEXT, INT, TIMESTAMPTZ) TO service_role;
GRANT EXECUTE ON FUNCTION mark_usage_synced(UUID, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION get_unsynced_usage_records(INT) TO service_role;
GRANT EXECUTE ON FUNCTION upsert_stripe_customer(UUID, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION upsert_subscription(UUID, TEXT, TEXT, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, TIMESTAMPTZ) TO service_role;
GRANT EXECUTE ON FUNCTION delete_subscription(TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION get_team_by_customer_id(TEXT) TO service_role;

-- Authenticated user functions
GRANT EXECUTE ON FUNCTION get_team_billing_info(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION get_user_dashboard_stats() TO authenticated;
