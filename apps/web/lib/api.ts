/**
 * Postrust API Client
 *
 * This module provides a type-safe client for interacting with the Postrust API.
 * All database operations go through this client, which handles authentication
 * and error handling.
 */

import { SignJWT } from 'jose';

const POSTRUST_URL = process.env.POSTRUST_URL || 'http://localhost:3001';
const POSTRUST_JWT_SECRET = process.env.POSTRUST_JWT_SECRET || '';

// Cache the service role token
let serviceRoleToken: string | null = null;
let serviceRoleTokenExpiry = 0;

async function getServiceRoleToken(): Promise<string> {
  const now = Math.floor(Date.now() / 1000);

  // Return cached token if still valid (with 5 min buffer)
  if (serviceRoleToken && serviceRoleTokenExpiry > now + 300) {
    return serviceRoleToken;
  }

  // Generate new service role token (valid for 1 hour)
  const secret = new TextEncoder().encode(POSTRUST_JWT_SECRET);
  serviceRoleToken = await new SignJWT({
    role: 'service_role',
  })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setIssuedAt()
    .setExpirationTime('1h')
    .sign(secret);

  serviceRoleTokenExpiry = now + 3600;
  return serviceRoleToken;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: string
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

interface PostrustOptions extends RequestInit {
  token?: string;
  serviceRole?: boolean;
}

/**
 * Make a request to the Postrust API
 */
export async function postrust<T>(
  path: string,
  options: PostrustOptions = {}
): Promise<T> {
  const { token, serviceRole, ...fetchOptions } = options;

  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    ...fetchOptions.headers,
  };

  if (serviceRole) {
    const srToken = await getServiceRoleToken();
    headers['Authorization'] = `Bearer ${srToken}`;
  } else if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  // Postrust uses /api prefix for all REST endpoints
  const apiPath = path.startsWith('/api') ? path : `/api${path}`;
  const res = await fetch(`${POSTRUST_URL}${apiPath}`, {
    ...fetchOptions,
    headers,
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    throw new ApiError(
      res.status,
      error.code || 'UNKNOWN',
      error.message || 'An error occurred',
      error.details
    );
  }

  // Handle empty responses
  const text = await res.text();
  if (!text) return {} as T;

  return JSON.parse(text);
}

// =============================================================================
// Type Definitions
// =============================================================================

export interface User {
  id: string;
  email: string;
  name: string | null;
  image: string | null;
  email_verified: string | null;
  created_at: string;
  updated_at: string;
}

export interface Team {
  id: string;
  name: string;
  slug: string;
  logo: string | null;
  billing_customer_id: string | null;
  billing_provider: 'stripe' | 'lemonsqueezy' | null;
  created_at: string;
  updated_at: string;
}

export interface TeamMember {
  id: string;
  team_id: string;
  user_id: string;
  role: 'owner' | 'admin' | 'member';
  created_at: string;
  user?: User;
  team?: Team;
}

export interface Invitation {
  id: string;
  team_id: string;
  email: string;
  role: 'owner' | 'admin' | 'member';
  token: string;
  invited_by: string;
  expires_at: string;
  created_at: string;
}

export interface Plan {
  id: string;
  name: string;
  description: string | null;
  billing_provider: 'stripe' | 'lemonsqueezy';
  features: string[];
  limits: Record<string, number>;
  price_monthly: number | null;
  price_yearly: number | null;
  is_free: boolean;
  sort_order: number;
  created_at: string;
}

export interface Subscription {
  id: string;
  team_id: string;
  status: 'active' | 'trialing' | 'past_due' | 'canceled' | 'incomplete';
  price_id: string;
  quantity: number;
  billing_provider: 'stripe' | 'lemonsqueezy';
  current_period_start: string | null;
  current_period_end: string | null;
  cancel_at: string | null;
  canceled_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Project {
  id: string;
  team_id: string;
  name: string;
  description: string | null;
  status: 'active' | 'archived' | 'deleted';
  settings: Record<string, unknown>;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface ApiKey {
  id: string;
  team_id: string;
  name: string;
  key_prefix: string;
  scopes: string[];
  last_used_at: string | null;
  expires_at: string | null;
  created_at: string;
}

export interface AuditLog {
  id: string;
  team_id: string | null;
  user_id: string | null;
  action: string;
  resource_type: string;
  resource_id: string | null;
  metadata: Record<string, unknown>;
  ip_address: string | null;
  created_at: string;
}

export interface TeamUsage {
  team_members: { current: number; limit: number };
  projects: { current: number; limit: number };
  api_keys: { current: number; limit: number };
  plan: { id: string; name: string; is_free: boolean };
}

export interface BillingInfo {
  team_id: string;
  team_name: string;
  billing_customer_id: string | null;
  plan_id: string;
  plan_name: string;
  plan_is_free: boolean;
  plan_features: string[];
  plan_limits: Record<string, number>;
  plan_price_monthly: number | null;
  plan_price_yearly: number | null;
  subscription_id: string | null;
  subscription_status: string | null;
  subscription_price_id: string | null;
  current_period_start: string | null;
  current_period_end: string | null;
  cancel_at: string | null;
  member_count: number;
  project_count: number;
  api_key_count: number;
}

export interface DashboardStats {
  total_teams: number;
  total_projects: number;
  total_api_keys: number;
  teams: {
    id: string;
    name: string;
    slug: string;
    role: string;
    project_count: number;
    member_count: number;
    plan_name: string;
  }[];
}

export interface TeamByCustomer {
  team_id: string;
  team_name: string;
  team_slug: string;
}

// =============================================================================
// API Functions
// =============================================================================

// Users
export const users = {
  getMe: (token: string) =>
    postrust<User[]>('/users?id=eq.{user_id}&select=*', { token }),

  update: (token: string, id: string, data: Partial<User>) =>
    postrust<User>(`/users?id=eq.${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
      token,
      headers: { Prefer: 'return=representation' },
    }),

  deleteAccount: (token: string) =>
    postrust<{ success: boolean; deleted_teams: number; deleted_memberships: number }>('/rpc/delete_account', {
      method: 'POST',
      body: JSON.stringify({}),
      token,
    }),
};

// Teams
export const teams = {
  list: (token: string) =>
    postrust<(TeamMember & { team: Team })[]>(
      '/team_members?select=*,team:teams(*)&user_id=eq.{user_id}',
      { token }
    ),

  getBySlug: (token: string, slug: string) =>
    postrust<Team[]>(`/teams?slug=eq.${slug}`, { token }),

  create: (token: string, name: string, slug: string) =>
    postrust<Team>('/rpc/create_team', {
      method: 'POST',
      body: JSON.stringify({ p_name: name, p_slug: slug }),
      token,
    }),

  update: (token: string, id: string, data: Partial<Team>) =>
    postrust<Team>(`/teams?id=eq.${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
      token,
      headers: { Prefer: 'return=representation' },
    }),

  delete: (token: string, id: string) =>
    postrust(`/teams?id=eq.${id}`, { method: 'DELETE', token }),

  getUsage: (token: string, teamId: string) =>
    postrust<TeamUsage>('/rpc/get_team_usage', {
      method: 'POST',
      body: JSON.stringify({ p_team_id: teamId }),
      token,
    }),
};

// Team Members
export const members = {
  list: (token: string, teamId: string) =>
    postrust<(TeamMember & { user: User })[]>(
      `/team_members?team_id=eq.${teamId}&select=*,user:users(*)`,
      { token }
    ),

  updateRole: (token: string, memberId: string, role: TeamMember['role']) =>
    postrust<TeamMember>(`/team_members?id=eq.${memberId}`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
      token,
      headers: { Prefer: 'return=representation' },
    }),

  remove: (token: string, memberId: string) =>
    postrust(`/team_members?id=eq.${memberId}`, { method: 'DELETE', token }),
};

// Invitations
export const invitations = {
  list: (token: string, teamId: string) =>
    postrust<Invitation[]>(`/invitations?team_id=eq.${teamId}`, { token }),

  create: (token: string, teamId: string, email: string, role: TeamMember['role'] = 'member') =>
    postrust<Invitation>('/invitations', {
      method: 'POST',
      body: JSON.stringify({ team_id: teamId, email, role }),
      token,
      headers: { Prefer: 'return=representation' },
    }),

  accept: (token: string, inviteToken: string) =>
    postrust<TeamMember>('/rpc/accept_invitation', {
      method: 'POST',
      body: JSON.stringify({ p_token: inviteToken }),
      token,
    }),

  delete: (token: string, id: string) =>
    postrust(`/invitations?id=eq.${id}`, { method: 'DELETE', token }),
};

// Plans
export const plans = {
  list: () => postrust<Plan[]>('/plans?order=sort_order'),
};

// Subscriptions
export const subscriptions = {
  get: (token: string, teamId: string) =>
    postrust<Subscription[]>(
      `/subscriptions?team_id=eq.${teamId}&status=in.(active,trialing)&order=created_at.desc&limit=1`,
      { token }
    ),
};

// Projects
export const projects = {
  list: (token: string, teamId: string) =>
    postrust<Project[]>(
      `/projects?team_id=eq.${teamId}&status=neq.deleted&order=created_at.desc`,
      { token }
    ),

  get: (token: string, id: string) =>
    postrust<Project[]>(`/projects?id=eq.${id}`, { token }),

  create: (token: string, teamId: string, name: string, description?: string) =>
    postrust<Project>('/rpc/create_project', {
      method: 'POST',
      body: JSON.stringify({ p_team_id: teamId, p_name: name, p_description: description }),
      token,
    }),

  update: (token: string, id: string, data: Partial<Project>) =>
    postrust<Project>(`/projects?id=eq.${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
      token,
      headers: { Prefer: 'return=representation' },
    }),

  delete: (token: string, id: string) =>
    postrust<Project>(`/projects?id=eq.${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'deleted' }),
      token,
      headers: { Prefer: 'return=representation' },
    }),
};

// API Keys
export const apiKeys = {
  list: (token: string, teamId: string) =>
    postrust<ApiKey[]>(`/api_keys?team_id=eq.${teamId}&order=created_at.desc`, { token }),

  create: (token: string, teamId: string, name: string, scopes: string[] = ['read']) =>
    postrust<{ key: string; key_id: string }>('/rpc/generate_api_key', {
      method: 'POST',
      body: JSON.stringify({ p_team_id: teamId, p_name: name, p_scopes: scopes }),
      token,
    }),

  delete: (token: string, id: string) =>
    postrust(`/api_keys?id=eq.${id}`, { method: 'DELETE', token }),
};

// Audit Logs
export const auditLogs = {
  list: (token: string, teamId: string, limit = 50) =>
    postrust<AuditLog[]>(
      `/audit_logs?team_id=eq.${teamId}&order=created_at.desc&limit=${limit}`,
      { token }
    ),
};

// =============================================================================
// Auth Functions (Service Role - called before user has JWT)
// =============================================================================

export interface AuthUser {
  id: string;
  email: string;
  name: string | null;
  image: string | null;
}

export interface RegisteredUser {
  id: string;
  email: string;
  name: string;
}

export interface SyncedUser extends AuthUser {
  created: boolean;
}

export const auth = {
  // Authenticate user with email/password
  authenticate: (email: string, password: string) =>
    postrust<AuthUser[]>('/rpc/authenticate_user', {
      method: 'POST',
      body: JSON.stringify({ p_email: email, p_password: password }),
      serviceRole: true,
    }),

  // Register new user
  register: (email: string, password: string, name?: string) =>
    postrust<RegisteredUser[]>('/rpc/register_user', {
      method: 'POST',
      body: JSON.stringify({ p_email: email, p_password: password, p_name: name }),
      serviceRole: true,
    }),

  // Get user by email (for JWT generation)
  getUserByEmail: (email: string) =>
    postrust<AuthUser[]>('/rpc/get_user_by_email', {
      method: 'POST',
      body: JSON.stringify({ p_email: email }),
      serviceRole: true,
    }),

  // Sync OAuth user
  syncOAuthUser: (email: string, name: string | null, image: string | null, verified = true) =>
    postrust<SyncedUser[]>('/rpc/sync_oauth_user', {
      method: 'POST',
      body: JSON.stringify({
        p_email: email,
        p_name: name,
        p_image: image,
        p_verified: verified,
      }),
      serviceRole: true,
    }),
};

// =============================================================================
// Data Functions (Authenticated - uses JWT token)
// =============================================================================

export interface TeamWithRole {
  id: string;
  name: string;
  slug: string;
  logo: string | null;
  role: 'owner' | 'admin' | 'member';
  created_at: string;
}

export interface TeamOverview {
  team_id: string;
  team_name: string;
  team_slug: string;
  team_logo: string | null;
  user_role: 'owner' | 'admin' | 'member';
  project_count: number;
  member_count: number;
  plan_name: string;
  plan_is_free: boolean;
}

export interface TeamMemberWithUser {
  id: string;
  team_id: string;
  user_id: string;
  role: 'owner' | 'admin' | 'member';
  created_at: string;
  user_email: string;
  user_name: string | null;
  user_image: string | null;
}

export interface InvitationWithInviter {
  id: string;
  team_id: string;
  email: string;
  role: 'owner' | 'admin' | 'member';
  token: string;
  invited_by: string;
  invited_by_name: string | null;
  invited_by_email: string;
  expires_at: string;
  created_at: string;
}

export const data = {
  // Get current user's teams
  getMyTeams: (token: string) =>
    postrust<TeamWithRole[]>('/rpc/get_my_teams', {
      method: 'POST',
      body: JSON.stringify({}),
      token,
    }),

  // Get team by slug (with membership verification)
  getTeamBySlug: (token: string, slug: string) =>
    postrust<TeamWithRole[]>('/rpc/get_team_by_slug', {
      method: 'POST',
      body: JSON.stringify({ p_slug: slug }),
      token,
    }),

  // Get team overview with counts
  getTeamOverview: (token: string, slug: string) =>
    postrust<TeamOverview[]>('/rpc/get_team_overview', {
      method: 'POST',
      body: JSON.stringify({ p_slug: slug }),
      token,
    }),

  // Get team members with user info
  getTeamMembers: (token: string, teamId: string) =>
    postrust<TeamMemberWithUser[]>('/rpc/get_team_members', {
      method: 'POST',
      body: JSON.stringify({ p_team_id: teamId }),
      token,
    }),

  // Get team invitations
  getTeamInvitations: (token: string, teamId: string) =>
    postrust<InvitationWithInviter[]>('/rpc/get_team_invitations', {
      method: 'POST',
      body: JSON.stringify({ p_team_id: teamId }),
      token,
    }),

  // Create invitation
  createInvitation: (token: string, teamId: string, email: string, role: 'owner' | 'admin' | 'member' = 'member') =>
    postrust<Invitation>('/rpc/create_invitation', {
      method: 'POST',
      body: JSON.stringify({ p_team_id: teamId, p_email: email, p_role: role }),
      token,
    }),
};

// =============================================================================
// Billing Functions
// =============================================================================

export const billing = {
  // Get billing info for a team (user must be a member)
  getTeamBillingInfo: (token: string, teamId: string) =>
    postrust<BillingInfo[]>('/rpc/get_team_billing_info', {
      method: 'POST',
      body: JSON.stringify({ p_team_id: teamId }),
      token,
    }),

  // Get dashboard stats for current user
  getDashboardStats: (token: string) =>
    postrust<DashboardStats[]>('/rpc/get_user_dashboard_stats', {
      method: 'POST',
      body: JSON.stringify({}),
      token,
    }),

  // Upsert Stripe customer ID (service role - for checkout)
  upsertStripeCustomer: (teamId: string, customerId: string) =>
    postrust<{ success: boolean }>('/rpc/upsert_stripe_customer', {
      method: 'POST',
      body: JSON.stringify({ p_team_id: teamId, p_customer_id: customerId }),
      serviceRole: true,
    }),

  // Upsert subscription (service role - for webhooks)
  upsertSubscription: (data: {
    teamId: string;
    subscriptionId: string;
    status: string;
    priceId: string;
    currentPeriodStart: string;
    currentPeriodEnd: string;
    cancelAt?: string | null;
  }) =>
    postrust<{ success: boolean }>('/rpc/upsert_subscription', {
      method: 'POST',
      body: JSON.stringify({
        p_team_id: data.teamId,
        p_subscription_id: data.subscriptionId,
        p_status: data.status,
        p_price_id: data.priceId,
        p_current_period_start: data.currentPeriodStart,
        p_current_period_end: data.currentPeriodEnd,
        p_cancel_at: data.cancelAt,
      }),
      serviceRole: true,
    }),

  // Delete/cancel subscription (service role - for webhooks)
  deleteSubscription: (subscriptionId: string) =>
    postrust<{ success: boolean }>('/rpc/delete_subscription', {
      method: 'POST',
      body: JSON.stringify({ p_subscription_id: subscriptionId }),
      serviceRole: true,
    }),

  // Get team by Stripe customer ID (service role - for webhooks)
  getTeamByCustomerId: (customerId: string) =>
    postrust<TeamByCustomer[]>('/rpc/get_team_by_customer_id', {
      method: 'POST',
      body: JSON.stringify({ p_customer_id: customerId }),
      serviceRole: true,
    }),

  // Get available plans
  getPlans: () =>
    postrust<Plan[]>('/plans?order=sort_order', {}),

  // =============================================================================
  // Plan Sync Functions (service role - for webhooks)
  // =============================================================================

  // Sync a plan from Stripe
  syncPlan: (data: {
    id: string;
    stripeProductId: string;
    name: string;
    description: string | null;
    features: string[];
    limits: Record<string, unknown>;
    priceMonthly: number | null;
    priceYearly: number | null;
    isMetered?: boolean;
    meterName?: string | null;
    meterUnit?: string | null;
    isFree?: boolean;
    sortOrder?: number;
  }) =>
    postrust<{ success: boolean }>('/rpc/sync_plan', {
      method: 'POST',
      body: JSON.stringify({
        p_id: data.id,
        p_stripe_product_id: data.stripeProductId,
        p_name: data.name,
        p_description: data.description,
        p_features: data.features,
        p_limits: data.limits,
        p_price_monthly: data.priceMonthly,
        p_price_yearly: data.priceYearly,
        p_is_metered: data.isMetered ?? false,
        p_meter_name: data.meterName ?? null,
        p_meter_unit: data.meterUnit ?? null,
        p_is_free: data.isFree ?? false,
        p_sort_order: data.sortOrder ?? 0,
      }),
      serviceRole: true,
    }),

  // =============================================================================
  // Metered Billing Functions (service role)
  // =============================================================================

  // Record usage for metered billing
  recordUsage: (data: {
    teamId: string;
    subscriptionId: string;
    subscriptionItemId: string;
    meterName: string;
    quantity: number;
    recordedAt?: string;
  }) =>
    postrust<{ usage_record_id: string }[]>('/rpc/record_usage', {
      method: 'POST',
      body: JSON.stringify({
        p_team_id: data.teamId,
        p_subscription_id: data.subscriptionId,
        p_subscription_item_id: data.subscriptionItemId,
        p_meter_name: data.meterName,
        p_quantity: data.quantity,
        p_recorded_at: data.recordedAt ?? new Date().toISOString(),
      }),
      serviceRole: true,
    }),

  // Mark usage record as synced to Stripe
  markUsageSynced: (usageRecordId: string, stripeUsageRecordId: string) =>
    postrust<{ success: boolean }>('/rpc/mark_usage_synced', {
      method: 'POST',
      body: JSON.stringify({
        p_usage_record_id: usageRecordId,
        p_stripe_usage_record_id: stripeUsageRecordId,
      }),
      serviceRole: true,
    }),

  // Get unsynced usage records (for batch sync to Stripe)
  getUnsyncedUsageRecords: (limit = 100) =>
    postrust<{
      id: string;
      team_id: string;
      subscription_id: string;
      subscription_item_id: string;
      meter_name: string;
      quantity: number;
      recorded_at: string;
    }[]>('/rpc/get_unsynced_usage_records', {
      method: 'POST',
      body: JSON.stringify({ p_limit: limit }),
      serviceRole: true,
    }),

  // Get usage summary for a team (authenticated)
  getTeamUsageSummary: (token: string, teamId: string, startDate?: string, endDate?: string) =>
    postrust<{
      meter_name: string;
      total_quantity: number;
      record_count: number;
    }[]>('/rpc/get_team_usage_summary', {
      method: 'POST',
      body: JSON.stringify({
        p_team_id: teamId,
        p_start_date: startDate,
        p_end_date: endDate,
      }),
      token,
    }),
};
