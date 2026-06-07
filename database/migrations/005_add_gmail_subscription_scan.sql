USE feeflow;

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS google_access_token TEXT NULL AFTER auth_provider,
  ADD COLUMN IF NOT EXISTS google_refresh_token TEXT NULL AFTER google_access_token;

CREATE TABLE IF NOT EXISTS subscription_import_suggestions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  provider_id BIGINT UNSIGNED NULL,
  detected_name VARCHAR(160) NOT NULL,
  detected_category VARCHAR(80) NULL,
  detected_price DECIMAL(10, 2) NULL,
  detected_currency CHAR(3) NOT NULL DEFAULT 'TRY',
  detected_billing_cycle ENUM('weekly', 'monthly', 'yearly') NOT NULL DEFAULT 'monthly',
  detected_start_date DATE NULL,
  detected_next_payment_date DATE NULL,
  source ENUM('gmail', 'manual') NOT NULL DEFAULT 'gmail',
  source_message_id VARCHAR(190) NULL,
  confidence_score DECIMAL(5, 2) NOT NULL DEFAULT 0.50,
  status ENUM('pending', 'accepted', 'dismissed') NOT NULL DEFAULT 'pending',
  raw_excerpt TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_import_suggestions_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_import_suggestions_provider
    FOREIGN KEY (provider_id) REFERENCES providers(id)
    ON DELETE SET NULL,
  UNIQUE KEY uq_gmail_suggestion_once (user_id, source, source_message_id),
  INDEX idx_import_suggestions_user_status (user_id, status)
);
