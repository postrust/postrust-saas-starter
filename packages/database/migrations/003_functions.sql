-- PostREST SaaS Starter Kit - Helper Functions
-- Run order: 003

-- =============================================================================
-- Team Management Functions
-- =============================================================================

-- Create a new team and add the creator as owner
CREATE OR REPLACE FUNCTION create_team(
    p_name TEXT,
    p_slug TEXT
) RETURNS teams AS $$
DECLARE
    v_team teams;
    v_user_id UUID := auth.uid();
BEGIN
    -- Create the team
    INSERT INTO teams (name, slug)
    VALUES (p_name, p_slug)
    RETURNING * INTO v_team;

    -- Add creator as owner
    INSERT INTO team_members (team_id, user_id, role)
    VALUES (v_team.id, v_user_id, 'owner');

    -- Log the action
    INSERT INTO audit_logs (team_id, user_id, action, resource_type, resource_id)
    VALUES (v_team.id, v_user_id, 'create', 'team', v_team.id::TEXT);

    RETURN v_team;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Generate a unique slug from name
CREATE OR REPLACE FUNCTION generate_slug(p_name TEXT) RETURNS TEXT AS $$
DECLARE
    v_slug TEXT;
    v_count INT := 0;
BEGIN
    -- Basic slugify: lowercase, replace spaces with dashes, remove special chars
    v_slug := lower(regexp_replace(p_name, '[^a-zA-Z0-9\s-]', '', 'g'));
    v_slug := regexp_replace(v_slug, '\s+', '-', 'g');
    v_slug := regexp_replace(v_slug, '-+', '-', 'g');
    v_slug := trim(both '-' from v_slug);

    -- Check for uniqueness, append number if needed
    WHILE EXISTS (SELECT 1 FROM teams WHERE slug = v_slug || CASE WHEN v_count > 0 THEN '-' || v_count ELSE '' END) LOOP
        v_count := v_count + 1;
    END LOOP;

    IF v_count > 0 THEN
        v_slug := v_slug || '-' || v_count;
    END IF;

    RETURN v_slug;
END;
$$ LANGUAGE plpgsql;

-- =============================================================================
-- Invitation Functions
-- =============================================================================

-- Accept an invitation
CREATE OR REPLACE FUNCTION accept_invitation(p_token TEXT) RETURNS team_members AS $$
DECLARE
    v_invitation invitations;
    v_member team_members;
    v_user_id UUID := auth.uid();
BEGIN
    -- Get and validate invitation
    SELECT * INTO v_invitation
    FROM invitations
    WHERE token = p_token
      AND expires_at > now();

    IF v_invitation IS NULL THEN
        RAISE EXCEPTION 'Invalid or expired invitation';
    END IF;

    -- Check if user email matches (if invitation has specific email)
    IF v_invitation.email IS NOT NULL THEN
        IF NOT EXISTS (SELECT 1 FROM users WHERE id = v_user_id AND email = v_invitation.email) THEN
            RAISE EXCEPTION 'Invitation is for a different email address';
        END IF;
    END IF;

    -- Check if already a member
    IF EXISTS (SELECT 1 FROM team_members WHERE team_id = v_invitation.team_id AND user_id = v_user_id) THEN
        RAISE EXCEPTION 'Already a member of this team';
    END IF;

    -- Add user as member
    INSERT INTO team_members (team_id, user_id, role)
    VALUES (v_invitation.team_id, v_user_id, v_invitation.role)
    RETURNING * INTO v_member;

    -- Delete the invitation
    DELETE FROM invitations WHERE id = v_invitation.id;

    -- Log the action
    INSERT INTO audit_logs (team_id, user_id, action, resource_type, resource_id, metadata)
    VALUES (
        v_invitation.team_id,
        v_user_id,
        'accept_invitation',
        'team_member',
        v_member.id::TEXT,
        jsonb_build_object('invited_by', v_invitation.invited_by)
    );

    RETURN v_member;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================================================
-- Subscription & Plan Limit Functions
-- =============================================================================

-- Get team's current plan
CREATE OR REPLACE FUNCTION get_team_plan(p_team_id UUID) RETURNS plans AS $$
DECLARE
    v_plan plans;
BEGIN
    SELECT p.* INTO v_plan
    FROM subscriptions s
    JOIN plans p ON s.price_id = p.id
    WHERE s.team_id = p_team_id
      AND s.status IN ('active', 'trialing')
    ORDER BY s.created_at DESC
    LIMIT 1;

    -- Return free plan if no active subscription
    IF v_plan IS NULL THEN
        SELECT * INTO v_plan FROM plans WHERE is_free = true LIMIT 1;
    END IF;

    RETURN v_plan;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- Check if team is within plan limits
CREATE OR REPLACE FUNCTION check_plan_limit(
    p_team_id UUID,
    p_limit_key TEXT,
    p_current_count INT DEFAULT NULL
) RETURNS BOOLEAN AS $$
DECLARE
    v_plan plans;
    v_limit INT;
    v_count INT;
BEGIN
    v_plan := get_team_plan(p_team_id);

    IF v_plan IS NULL THEN
        RETURN true;  -- No plan found, allow action
    END IF;

    v_limit := (v_plan.limits->>p_limit_key)::INT;

    IF v_limit IS NULL THEN
        RETURN true;  -- No limit defined
    END IF;

    -- Get current count if not provided
    IF p_current_count IS NULL THEN
        CASE p_limit_key
            WHEN 'team_members' THEN
                SELECT COUNT(*) INTO v_count FROM team_members WHERE team_id = p_team_id;
            WHEN 'projects' THEN
                SELECT COUNT(*) INTO v_count FROM projects WHERE team_id = p_team_id AND status != 'deleted';
            WHEN 'api_keys' THEN
                SELECT COUNT(*) INTO v_count FROM api_keys WHERE team_id = p_team_id;
            ELSE
                RETURN true;
        END CASE;
    ELSE
        v_count := p_current_count;
    END IF;

    RETURN v_count < v_limit;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- Get team's usage stats
CREATE OR REPLACE FUNCTION get_team_usage(p_team_id UUID)
RETURNS JSONB AS $$
DECLARE
    v_plan plans;
    v_usage JSONB;
BEGIN
    v_plan := get_team_plan(p_team_id);

    SELECT jsonb_build_object(
        'team_members', jsonb_build_object(
            'current', (SELECT COUNT(*) FROM team_members WHERE team_id = p_team_id),
            'limit', COALESCE((v_plan.limits->>'team_members')::INT, -1)
        ),
        'projects', jsonb_build_object(
            'current', (SELECT COUNT(*) FROM projects WHERE team_id = p_team_id AND status != 'deleted'),
            'limit', COALESCE((v_plan.limits->>'projects')::INT, -1)
        ),
        'api_keys', jsonb_build_object(
            'current', (SELECT COUNT(*) FROM api_keys WHERE team_id = p_team_id),
            'limit', COALESCE((v_plan.limits->>'api_keys')::INT, -1)
        ),
        'plan', jsonb_build_object(
            'id', v_plan.id,
            'name', v_plan.name,
            'is_free', v_plan.is_free
        )
    ) INTO v_usage;

    RETURN v_usage;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- =============================================================================
-- API Key Functions
-- =============================================================================

-- Validate API key and return team_id
CREATE OR REPLACE FUNCTION validate_api_key(p_key TEXT)
RETURNS TABLE (team_id UUID, scopes TEXT[]) AS $$
DECLARE
    v_key_hash TEXT;
BEGIN
    v_key_hash := encode(digest(p_key, 'sha256'), 'hex');

    RETURN QUERY
    SELECT ak.team_id, ak.scopes
    FROM api_keys ak
    WHERE ak.key_hash = v_key_hash
      AND (ak.expires_at IS NULL OR ak.expires_at > now());

    -- Update last_used_at
    UPDATE api_keys
    SET last_used_at = now()
    WHERE key_hash = v_key_hash;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Generate API key
CREATE OR REPLACE FUNCTION generate_api_key(
    p_team_id UUID,
    p_name TEXT,
    p_scopes TEXT[] DEFAULT ARRAY['read'],
    p_expires_at TIMESTAMPTZ DEFAULT NULL
) RETURNS TABLE (key TEXT, key_id UUID) AS $$
DECLARE
    v_key TEXT;
    v_key_hash TEXT;
    v_key_id UUID;
    v_prefix TEXT;
BEGIN
    -- Check plan limits
    IF NOT check_plan_limit(p_team_id, 'api_keys') THEN
        RAISE EXCEPTION 'API key limit reached for current plan';
    END IF;

    -- Generate key: prefix_random
    v_prefix := 'sk_' || CASE
        WHEN current_setting('app.environment', true) = 'production' THEN 'live_'
        ELSE 'test_'
    END;
    v_key := v_prefix || encode(gen_random_bytes(24), 'base64');
    v_key := replace(replace(v_key, '+', ''), '/', '');
    v_key_hash := encode(digest(v_key, 'sha256'), 'hex');

    -- Insert key
    INSERT INTO api_keys (team_id, name, key_prefix, key_hash, scopes, expires_at, created_by)
    VALUES (p_team_id, p_name, left(v_key, 12), v_key_hash, p_scopes, p_expires_at, auth.uid())
    RETURNING id INTO v_key_id;

    -- Log the action
    INSERT INTO audit_logs (team_id, user_id, action, resource_type, resource_id)
    VALUES (p_team_id, auth.uid(), 'create', 'api_key', v_key_id::TEXT);

    RETURN QUERY SELECT v_key, v_key_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================================================
-- Audit Log Functions
-- =============================================================================

-- Log an action
CREATE OR REPLACE FUNCTION log_action(
    p_team_id UUID,
    p_action TEXT,
    p_resource_type TEXT,
    p_resource_id TEXT DEFAULT NULL,
    p_metadata JSONB DEFAULT '{}'::jsonb
) RETURNS UUID AS $$
DECLARE
    v_log_id UUID;
BEGIN
    INSERT INTO audit_logs (team_id, user_id, action, resource_type, resource_id, metadata)
    VALUES (p_team_id, auth.uid(), p_action, p_resource_type, p_resource_id, p_metadata)
    RETURNING id INTO v_log_id;

    RETURN v_log_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================================================
-- Project Functions (Demo Feature)
-- =============================================================================

-- Create project with limit check
CREATE OR REPLACE FUNCTION create_project(
    p_team_id UUID,
    p_name TEXT,
    p_description TEXT DEFAULT NULL
) RETURNS projects AS $$
DECLARE
    v_project projects;
BEGIN
    -- Check plan limits
    IF NOT check_plan_limit(p_team_id, 'projects') THEN
        RAISE EXCEPTION 'Project limit reached for current plan. Please upgrade.';
    END IF;

    -- Create project
    INSERT INTO projects (team_id, name, description, created_by)
    VALUES (p_team_id, p_name, p_description, auth.uid())
    RETURNING * INTO v_project;

    -- Log the action
    INSERT INTO audit_logs (team_id, user_id, action, resource_type, resource_id)
    VALUES (p_team_id, auth.uid(), 'create', 'project', v_project.id::TEXT);

    RETURN v_project;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================================================
-- Grant execute permissions on functions
-- =============================================================================

GRANT EXECUTE ON FUNCTION create_team(TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION generate_slug(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION accept_invitation(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION get_team_plan(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION check_plan_limit(UUID, TEXT, INT) TO authenticated;
GRANT EXECUTE ON FUNCTION get_team_usage(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION generate_api_key(UUID, TEXT, TEXT[], TIMESTAMPTZ) TO authenticated;
GRANT EXECUTE ON FUNCTION log_action(UUID, TEXT, TEXT, TEXT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION create_project(UUID, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION validate_api_key(TEXT) TO anon, authenticated;
