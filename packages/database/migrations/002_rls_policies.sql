-- PostREST SaaS Starter Kit - Row Level Security Policies
-- Run order: 002

-- =============================================================================
-- Helper function to get current user ID from JWT
-- =============================================================================

CREATE OR REPLACE FUNCTION auth.uid() RETURNS UUID AS $$
BEGIN
    RETURN NULLIF(current_setting('request.jwt.claims', true)::json->>'sub', '')::UUID;
EXCEPTION
    WHEN OTHERS THEN RETURN NULL;
END;
$$ LANGUAGE plpgsql STABLE;

CREATE OR REPLACE FUNCTION auth.role() RETURNS TEXT AS $$
BEGIN
    RETURN NULLIF(current_setting('request.jwt.claims', true)::json->>'role', '');
EXCEPTION
    WHEN OTHERS THEN RETURN 'anon';
END;
$$ LANGUAGE plpgsql STABLE;

-- Helper function to check if user is team member
CREATE OR REPLACE FUNCTION is_team_member(p_team_id UUID) RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM team_members
        WHERE team_id = p_team_id AND user_id = auth.uid()
    );
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- Helper function to check if user is team admin/owner
CREATE OR REPLACE FUNCTION is_team_admin(p_team_id UUID) RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM team_members
        WHERE team_id = p_team_id
          AND user_id = auth.uid()
          AND role IN ('owner', 'admin')
    );
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- Helper function to check if user is team owner
CREATE OR REPLACE FUNCTION is_team_owner(p_team_id UUID) RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM team_members
        WHERE team_id = p_team_id
          AND user_id = auth.uid()
          AND role = 'owner'
    );
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- =============================================================================
-- Enable RLS on all tables
-- =============================================================================

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE api_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE webhooks ENABLE ROW LEVEL SECURITY;
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;

-- =============================================================================
-- Users Policies
-- =============================================================================

-- Users can read their own profile
CREATE POLICY users_select_own ON users
    FOR SELECT USING (id = auth.uid());

-- Users can update their own profile
CREATE POLICY users_update_own ON users
    FOR UPDATE USING (id = auth.uid());

-- Users can see other users in their teams
CREATE POLICY users_select_teammates ON users
    FOR SELECT USING (
        id IN (
            SELECT tm.user_id FROM team_members tm
            WHERE tm.team_id IN (
                SELECT team_id FROM team_members WHERE user_id = auth.uid()
            )
        )
    );

-- Service role can do anything
CREATE POLICY users_service ON users
    FOR ALL USING (auth.role() = 'service_role');

-- =============================================================================
-- Teams Policies
-- =============================================================================

-- Members can view their teams
CREATE POLICY teams_select_member ON teams
    FOR SELECT USING (is_team_member(id));

-- Anyone can create a team (they become owner)
CREATE POLICY teams_insert ON teams
    FOR INSERT WITH CHECK (true);

-- Only owners can update team
CREATE POLICY teams_update_owner ON teams
    FOR UPDATE USING (is_team_owner(id));

-- Only owners can delete team
CREATE POLICY teams_delete_owner ON teams
    FOR DELETE USING (is_team_owner(id));

-- Service role can do anything
CREATE POLICY teams_service ON teams
    FOR ALL USING (auth.role() = 'service_role');

-- =============================================================================
-- Team Members Policies
-- =============================================================================

-- Members can view all members of their teams
CREATE POLICY team_members_select ON team_members
    FOR SELECT USING (is_team_member(team_id));

-- Only admins/owners can add members
CREATE POLICY team_members_insert ON team_members
    FOR INSERT WITH CHECK (is_team_admin(team_id));

-- Only admins/owners can update roles (but can't modify owner)
CREATE POLICY team_members_update ON team_members
    FOR UPDATE USING (
        is_team_admin(team_id)
        AND role != 'owner'  -- Can't modify owner's role
    );

-- Owners can remove members, admins can remove non-admins
CREATE POLICY team_members_delete ON team_members
    FOR DELETE USING (
        is_team_owner(team_id)
        OR (is_team_admin(team_id) AND role = 'member')
    );

-- Service role can do anything
CREATE POLICY team_members_service ON team_members
    FOR ALL USING (auth.role() = 'service_role');

-- =============================================================================
-- Invitations Policies
-- =============================================================================

-- Members can view invitations for their teams
CREATE POLICY invitations_select ON invitations
    FOR SELECT USING (is_team_member(team_id));

-- Only admins/owners can create invitations
CREATE POLICY invitations_insert ON invitations
    FOR INSERT WITH CHECK (is_team_admin(team_id));

-- Only admins/owners can delete invitations
CREATE POLICY invitations_delete ON invitations
    FOR DELETE USING (is_team_admin(team_id));

-- Anonymous users can read invitations by token (for accepting)
CREATE POLICY invitations_select_token ON invitations
    FOR SELECT USING (true);  -- Token lookup handled in application

-- Service role can do anything
CREATE POLICY invitations_service ON invitations
    FOR ALL USING (auth.role() = 'service_role');

-- =============================================================================
-- Plans Policies
-- =============================================================================

-- Anyone can read plans (public pricing page)
CREATE POLICY plans_select ON plans
    FOR SELECT USING (true);

-- Only service role can modify plans
CREATE POLICY plans_service ON plans
    FOR ALL USING (auth.role() = 'service_role');

-- =============================================================================
-- Subscriptions Policies
-- =============================================================================

-- Members can view their team's subscription
CREATE POLICY subscriptions_select ON subscriptions
    FOR SELECT USING (is_team_member(team_id));

-- Only service role can modify subscriptions (webhook handlers)
CREATE POLICY subscriptions_service ON subscriptions
    FOR ALL USING (auth.role() = 'service_role');

-- =============================================================================
-- API Keys Policies
-- =============================================================================

-- Members can view API keys (but hash is never exposed in select)
CREATE POLICY api_keys_select ON api_keys
    FOR SELECT USING (is_team_member(team_id));

-- Only admins can create API keys
CREATE POLICY api_keys_insert ON api_keys
    FOR INSERT WITH CHECK (is_team_admin(team_id));

-- Only admins can delete API keys
CREATE POLICY api_keys_delete ON api_keys
    FOR DELETE USING (is_team_admin(team_id));

-- Service role can do anything
CREATE POLICY api_keys_service ON api_keys
    FOR ALL USING (auth.role() = 'service_role');

-- =============================================================================
-- Audit Logs Policies
-- =============================================================================

-- Members can read audit logs for their teams
CREATE POLICY audit_logs_select ON audit_logs
    FOR SELECT USING (is_team_member(team_id));

-- Only service role can insert audit logs
CREATE POLICY audit_logs_service ON audit_logs
    FOR ALL USING (auth.role() = 'service_role');

-- =============================================================================
-- Webhooks Policies
-- =============================================================================

-- Members can view webhooks
CREATE POLICY webhooks_select ON webhooks
    FOR SELECT USING (is_team_member(team_id));

-- Only admins can manage webhooks
CREATE POLICY webhooks_insert ON webhooks
    FOR INSERT WITH CHECK (is_team_admin(team_id));

CREATE POLICY webhooks_update ON webhooks
    FOR UPDATE USING (is_team_admin(team_id));

CREATE POLICY webhooks_delete ON webhooks
    FOR DELETE USING (is_team_admin(team_id));

-- Service role can do anything
CREATE POLICY webhooks_service ON webhooks
    FOR ALL USING (auth.role() = 'service_role');

-- =============================================================================
-- Projects Policies (Demo Feature)
-- =============================================================================

-- Members can view projects in their teams
CREATE POLICY projects_select ON projects
    FOR SELECT USING (is_team_member(team_id));

-- Members can create projects
CREATE POLICY projects_insert ON projects
    FOR INSERT WITH CHECK (is_team_member(team_id));

-- Members can update projects
CREATE POLICY projects_update ON projects
    FOR UPDATE USING (is_team_member(team_id));

-- Only admins can delete projects
CREATE POLICY projects_delete ON projects
    FOR DELETE USING (is_team_admin(team_id));

-- Service role can do anything
CREATE POLICY projects_service ON projects
    FOR ALL USING (auth.role() = 'service_role');
