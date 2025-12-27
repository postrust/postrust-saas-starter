-- PostREST SaaS Starter Kit - API Functions for Next.js
-- Run order: 007
-- These functions replace direct database connections from Next.js

-- =============================================================================
-- Authentication Functions (Service Role - called before user has JWT)
-- =============================================================================

-- Authenticate user with email and password
-- Returns user data if credentials are valid, null otherwise
CREATE OR REPLACE FUNCTION authenticate_user(
    p_email TEXT,
    p_password TEXT
) RETURNS TABLE (
    id UUID,
    email TEXT,
    name TEXT,
    image TEXT
) AS $$
BEGIN
    RETURN QUERY
    SELECT u.id, u.email::TEXT, u.name::TEXT, u.image::TEXT
    FROM users u
    WHERE u.email = p_email
      AND u.password_hash IS NOT NULL
      AND u.password_hash = crypt(p_password, u.password_hash);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Register a new user with email and password
CREATE OR REPLACE FUNCTION register_user(
    p_email TEXT,
    p_password TEXT,
    p_name TEXT DEFAULT NULL
) RETURNS TABLE (
    id UUID,
    email TEXT,
    name TEXT
) AS $$
DECLARE
    v_user_id UUID;
    v_name TEXT;
BEGIN
    -- Check if user already exists
    IF EXISTS (SELECT 1 FROM users WHERE users.email = p_email) THEN
        RAISE EXCEPTION 'User with this email already exists' USING ERRCODE = '23505';
    END IF;

    -- Validate password length
    IF length(p_password) < 6 THEN
        RAISE EXCEPTION 'Password must be at least 6 characters';
    END IF;

    -- Use email prefix as name if not provided
    v_name := COALESCE(p_name, split_part(p_email, '@', 1));

    -- Create user with bcrypt-hashed password
    INSERT INTO users (email, name, password_hash, email_verified)
    VALUES (p_email, v_name, crypt(p_password, gen_salt('bf')), NOW())
    RETURNING users.id INTO v_user_id;

    RETURN QUERY
    SELECT u.id, u.email::TEXT, u.name::TEXT
    FROM users u
    WHERE u.id = v_user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Get user by email (for JWT generation after OAuth)
CREATE OR REPLACE FUNCTION get_user_by_email(p_email TEXT)
RETURNS TABLE (
    id UUID,
    email TEXT,
    name TEXT,
    image TEXT
) AS $$
BEGIN
    RETURN QUERY
    SELECT u.id, u.email::TEXT, u.name::TEXT, u.image::TEXT
    FROM users u
    WHERE u.email = p_email
    LIMIT 1;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Sync OAuth user (upsert)
CREATE OR REPLACE FUNCTION sync_oauth_user(
    p_email TEXT,
    p_name TEXT,
    p_image TEXT,
    p_verified BOOLEAN DEFAULT TRUE
) RETURNS TABLE (
    id UUID,
    email TEXT,
    name TEXT,
    image TEXT,
    created BOOLEAN
) AS $$
DECLARE
    v_user_id UUID;
    v_existing users;
    v_created BOOLEAN := FALSE;
BEGIN
    -- Check if user exists
    SELECT * INTO v_existing FROM users WHERE users.email = p_email;

    IF v_existing IS NULL THEN
        -- Create new user
        INSERT INTO users (email, name, image, email_verified)
        VALUES (p_email, p_name, p_image, CASE WHEN p_verified THEN NOW() ELSE NULL END)
        RETURNING users.id INTO v_user_id;
        v_created := TRUE;
    ELSE
        -- Update existing user
        UPDATE users SET
            name = COALESCE(p_name, v_existing.name),
            image = COALESCE(p_image, v_existing.image),
            email_verified = CASE
                WHEN p_verified AND v_existing.email_verified IS NULL THEN NOW()
                ELSE v_existing.email_verified
            END,
            updated_at = NOW()
        WHERE users.email = p_email
        RETURNING users.id INTO v_user_id;
    END IF;

    RETURN QUERY
    SELECT u.id, u.email::TEXT, u.name::TEXT, u.image::TEXT, v_created
    FROM users u
    WHERE u.id = v_user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================================================
-- Data Access Functions (Authenticated - uses auth.uid() from JWT)
-- =============================================================================

-- Get current user's teams with their role
CREATE OR REPLACE FUNCTION get_my_teams()
RETURNS TABLE (
    id UUID,
    name TEXT,
    slug TEXT,
    logo TEXT,
    role user_role,
    created_at TIMESTAMPTZ
) AS $$
BEGIN
    RETURN QUERY
    SELECT t.id, t.name::TEXT, t.slug::TEXT, t.logo::TEXT, tm.role, t.created_at
    FROM teams t
    JOIN team_members tm ON t.id = tm.team_id
    WHERE tm.user_id = auth.uid()
    ORDER BY t.created_at DESC;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- Get team by slug (verifies membership)
CREATE OR REPLACE FUNCTION get_team_by_slug(p_slug TEXT)
RETURNS TABLE (
    id UUID,
    name TEXT,
    slug TEXT,
    logo TEXT,
    billing_customer_id TEXT,
    billing_provider TEXT,
    created_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ,
    user_role user_role
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        t.id,
        t.name::TEXT,
        t.slug::TEXT,
        t.logo::TEXT,
        t.billing_customer_id::TEXT,
        t.billing_provider::TEXT,
        t.created_at,
        t.updated_at,
        tm.role
    FROM teams t
    JOIN team_members tm ON t.id = tm.team_id
    WHERE t.slug = p_slug AND tm.user_id = auth.uid();
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- Get team overview with counts (for dashboard)
CREATE OR REPLACE FUNCTION get_team_overview(p_slug TEXT)
RETURNS TABLE (
    team_id UUID,
    team_name TEXT,
    team_slug TEXT,
    team_logo TEXT,
    user_role user_role,
    project_count BIGINT,
    member_count BIGINT,
    plan_name TEXT,
    plan_is_free BOOLEAN
) AS $$
DECLARE
    v_team_id UUID;
    v_plan plans;
BEGIN
    -- Get team id and verify membership
    SELECT t.id INTO v_team_id
    FROM teams t
    JOIN team_members tm ON t.id = tm.team_id
    WHERE t.slug = p_slug AND tm.user_id = auth.uid();

    IF v_team_id IS NULL THEN
        RETURN; -- Return empty if not a member
    END IF;

    -- Get plan info
    v_plan := get_team_plan(v_team_id);

    RETURN QUERY
    SELECT
        t.id,
        t.name::TEXT,
        t.slug::TEXT,
        t.logo::TEXT,
        tm.role,
        (SELECT COUNT(*) FROM projects p WHERE p.team_id = t.id AND p.status != 'deleted'),
        (SELECT COUNT(*) FROM team_members m WHERE m.team_id = t.id),
        COALESCE(v_plan.name, 'Free')::TEXT,
        COALESCE(v_plan.is_free, TRUE)
    FROM teams t
    JOIN team_members tm ON t.id = tm.team_id
    WHERE t.id = v_team_id AND tm.user_id = auth.uid();
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- Create invitation (with authorization check)
CREATE OR REPLACE FUNCTION create_invitation(
    p_team_id UUID,
    p_email TEXT,
    p_role user_role DEFAULT 'member'
) RETURNS invitations AS $$
DECLARE
    v_invitation invitations;
    v_user_id UUID := auth.uid();
    v_user_role user_role;
BEGIN
    -- Check if user is admin or owner of the team
    SELECT role INTO v_user_role
    FROM team_members
    WHERE team_id = p_team_id AND user_id = v_user_id;

    IF v_user_role IS NULL THEN
        RAISE EXCEPTION 'Not a member of this team';
    END IF;

    IF v_user_role NOT IN ('owner', 'admin') THEN
        RAISE EXCEPTION 'Not authorized to invite members';
    END IF;

    -- Check if user is already a member
    IF EXISTS (
        SELECT 1 FROM team_members tm
        JOIN users u ON tm.user_id = u.id
        WHERE tm.team_id = p_team_id AND u.email = p_email
    ) THEN
        RAISE EXCEPTION 'User is already a team member' USING ERRCODE = '23505';
    END IF;

    -- Check plan limits
    IF NOT check_plan_limit(p_team_id, 'team_members') THEN
        RAISE EXCEPTION 'Team member limit reached for current plan. Please upgrade.';
    END IF;

    -- Create or update invitation
    INSERT INTO invitations (team_id, email, role, invited_by)
    VALUES (p_team_id, p_email, p_role, v_user_id)
    ON CONFLICT (team_id, email) DO UPDATE SET
        role = EXCLUDED.role,
        invited_by = EXCLUDED.invited_by,
        expires_at = NOW() + interval '7 days',
        token = encode(gen_random_bytes(32), 'hex')
    RETURNING * INTO v_invitation;

    -- Log the action
    INSERT INTO audit_logs (team_id, user_id, action, resource_type, resource_id, metadata)
    VALUES (
        p_team_id,
        v_user_id,
        'invite',
        'invitation',
        v_invitation.id::TEXT,
        jsonb_build_object('email', p_email, 'role', p_role)
    );

    RETURN v_invitation;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Get team members with user info
CREATE OR REPLACE FUNCTION get_team_members(p_team_id UUID)
RETURNS TABLE (
    id UUID,
    team_id UUID,
    user_id UUID,
    role user_role,
    created_at TIMESTAMPTZ,
    user_email TEXT,
    user_name TEXT,
    user_image TEXT
) AS $$
BEGIN
    -- Verify caller is a member
    IF NOT EXISTS (
        SELECT 1 FROM team_members WHERE team_members.team_id = p_team_id AND team_members.user_id = auth.uid()
    ) THEN
        RAISE EXCEPTION 'Not a member of this team';
    END IF;

    RETURN QUERY
    SELECT
        tm.id,
        tm.team_id,
        tm.user_id,
        tm.role,
        tm.created_at,
        u.email::TEXT,
        u.name::TEXT,
        u.image::TEXT
    FROM team_members tm
    JOIN users u ON tm.user_id = u.id
    WHERE tm.team_id = p_team_id
    ORDER BY tm.created_at ASC;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- Get team invitations
CREATE OR REPLACE FUNCTION get_team_invitations(p_team_id UUID)
RETURNS TABLE (
    id UUID,
    team_id UUID,
    email TEXT,
    role user_role,
    token TEXT,
    invited_by UUID,
    invited_by_name TEXT,
    invited_by_email TEXT,
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ
) AS $$
BEGIN
    -- Verify caller is a member
    IF NOT EXISTS (
        SELECT 1 FROM team_members WHERE team_members.team_id = p_team_id AND team_members.user_id = auth.uid()
    ) THEN
        RAISE EXCEPTION 'Not a member of this team';
    END IF;

    RETURN QUERY
    SELECT
        i.id,
        i.team_id,
        i.email::TEXT,
        i.role,
        i.token::TEXT,
        i.invited_by,
        u.name::TEXT,
        u.email::TEXT,
        i.expires_at,
        i.created_at
    FROM invitations i
    LEFT JOIN users u ON i.invited_by = u.id
    WHERE i.team_id = p_team_id AND i.expires_at > NOW()
    ORDER BY i.created_at DESC;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- =============================================================================
-- Account Management Functions
-- =============================================================================

-- Delete user account and all associated data
-- This is a destructive operation that:
-- 1. Removes user from all teams they are a member of
-- 2. For teams where user is the only owner, deletes the team and all its data
-- 3. Deletes the user account
CREATE OR REPLACE FUNCTION delete_account()
RETURNS jsonb AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_owned_teams UUID[];
    v_team_id UUID;
    v_deleted_teams INT := 0;
    v_deleted_memberships INT := 0;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Not authenticated';
    END IF;

    -- Find teams where user is the sole owner
    SELECT ARRAY_AGG(team_id) INTO v_owned_teams
    FROM (
        SELECT tm.team_id
        FROM team_members tm
        WHERE tm.user_id = v_user_id AND tm.role = 'owner'
        AND NOT EXISTS (
            SELECT 1 FROM team_members tm2
            WHERE tm2.team_id = tm.team_id
            AND tm2.user_id != v_user_id
            AND tm2.role = 'owner'
        )
    ) AS sole_owned_teams;

    -- Delete teams where user is sole owner (cascade will handle related data)
    IF v_owned_teams IS NOT NULL THEN
        FOREACH v_team_id IN ARRAY v_owned_teams LOOP
            -- Delete subscriptions
            DELETE FROM subscriptions WHERE team_id = v_team_id;
            -- Delete API keys
            DELETE FROM api_keys WHERE team_id = v_team_id;
            -- Delete projects
            DELETE FROM projects WHERE team_id = v_team_id;
            -- Delete invitations
            DELETE FROM invitations WHERE team_id = v_team_id;
            -- Delete audit logs
            DELETE FROM audit_logs WHERE team_id = v_team_id;
            -- Delete team members
            DELETE FROM team_members WHERE team_id = v_team_id;
            -- Delete team
            DELETE FROM teams WHERE id = v_team_id;
            v_deleted_teams := v_deleted_teams + 1;
        END LOOP;
    END IF;

    -- Remove user from remaining teams
    DELETE FROM team_members WHERE user_id = v_user_id;
    GET DIAGNOSTICS v_deleted_memberships = ROW_COUNT;

    -- Delete user's audit logs (where they performed actions on other teams)
    DELETE FROM audit_logs WHERE user_id = v_user_id;

    -- Delete the user account
    DELETE FROM users WHERE id = v_user_id;

    RETURN jsonb_build_object(
        'success', true,
        'deleted_teams', v_deleted_teams,
        'deleted_memberships', v_deleted_memberships
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================================================
-- Grant execute permissions on functions
-- =============================================================================

-- Auth functions - service_role only (called before user has JWT)
GRANT EXECUTE ON FUNCTION authenticate_user(TEXT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION register_user(TEXT, TEXT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION get_user_by_email(TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION sync_oauth_user(TEXT, TEXT, TEXT, BOOLEAN) TO service_role;

-- Data functions - authenticated users
GRANT EXECUTE ON FUNCTION get_my_teams() TO authenticated;
GRANT EXECUTE ON FUNCTION get_team_by_slug(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION get_team_overview(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION create_invitation(UUID, TEXT, user_role) TO authenticated;
GRANT EXECUTE ON FUNCTION get_team_members(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION get_team_invitations(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION delete_account() TO authenticated;
