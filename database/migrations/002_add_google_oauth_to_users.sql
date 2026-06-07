USE feeflow;

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS google_id VARCHAR(120) NULL AFTER password_hash,
  ADD COLUMN IF NOT EXISTS auth_provider ENUM('local', 'google') NOT NULL DEFAULT 'local' AFTER google_id;

CREATE INDEX idx_users_google_id ON users (google_id);
