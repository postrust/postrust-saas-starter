-- PostREST SaaS Starter Kit - Password Authentication
-- Run order: 005

-- =============================================================================
-- Add password_hash column to users table
-- =============================================================================

ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash TEXT;

-- Create index for password-based auth lookups
CREATE INDEX IF NOT EXISTS idx_users_email_password ON users(email) WHERE password_hash IS NOT NULL;
