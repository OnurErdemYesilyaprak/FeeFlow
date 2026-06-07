CREATE DATABASE IF NOT EXISTS feeflow
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE feeflow;

CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  google_id VARCHAR(120) NULL,
  auth_provider ENUM('local', 'google') NOT NULL DEFAULT 'local',
  google_access_token TEXT NULL,
  google_refresh_token TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS providers (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL UNIQUE,
  category VARCHAR(80) NOT NULL DEFAULT 'Entertainment',
  website_url VARCHAR(255),
  brand_color CHAR(7) NOT NULL DEFAULT '#1f2937',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS provider_plans (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  provider_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(120) NOT NULL,
  description VARCHAR(255),
  price DECIMAL(10, 2) NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'TRY',
  billing_cycle ENUM('weekly', 'monthly', 'yearly') NOT NULL DEFAULT 'monthly',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_provider_plans_provider
    FOREIGN KEY (provider_id) REFERENCES providers(id)
    ON DELETE CASCADE,
  UNIQUE KEY uq_provider_plan_name (provider_id, name)
);

CREATE TABLE IF NOT EXISTS subscriptions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  provider_id BIGINT UNSIGNED NULL,
  plan_id BIGINT UNSIGNED NULL,
  custom_name VARCHAR(120) NULL,
  start_date DATE NOT NULL,
  price DECIMAL(10, 2) NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'TRY',
  billing_cycle ENUM('weekly', 'monthly', 'yearly') NOT NULL DEFAULT 'monthly',
  next_payment_date DATE NOT NULL,
  reminder_days_before INT NOT NULL DEFAULT 3,
  category VARCHAR(80) NULL,
  status ENUM('active', 'paused', 'cancelled') NOT NULL DEFAULT 'active',
  notes TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_subscriptions_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_subscriptions_provider
    FOREIGN KEY (provider_id) REFERENCES providers(id)
    ON DELETE SET NULL,
  CONSTRAINT fk_subscriptions_plan
    FOREIGN KEY (plan_id) REFERENCES provider_plans(id)
    ON DELETE SET NULL,
  INDEX idx_subscriptions_user_status (user_id, status),
  INDEX idx_subscriptions_next_payment (next_payment_date)
);

CREATE TABLE IF NOT EXISTS payments (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  subscription_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  amount DECIMAL(10, 2) NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'TRY',
  paid_at DATE NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_payments_subscription
    FOREIGN KEY (subscription_id) REFERENCES subscriptions(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_payments_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE CASCADE,
  INDEX idx_payments_user_paid_at (user_id, paid_at)
);

CREATE TABLE IF NOT EXISTS reminders (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  subscription_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  channel ENUM('email', 'sms', 'push') NOT NULL DEFAULT 'email',
  reminder_date DATE NOT NULL,
  status ENUM('pending', 'sent', 'skipped', 'failed') NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_reminders_subscription
    FOREIGN KEY (subscription_id) REFERENCES subscriptions(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_reminders_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE CASCADE,
  UNIQUE KEY uq_reminder_once_per_day (subscription_id, channel, reminder_date)
);

CREATE TABLE IF NOT EXISTS notification_preferences (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL UNIQUE,
  email_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  sms_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  push_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_notification_preferences_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS user_settings (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL UNIQUE,
  preferred_currency CHAR(3) NOT NULL DEFAULT 'TRY',
  email_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  sms_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  push_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_user_settings_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE CASCADE
);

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

INSERT INTO providers (name, category, website_url, brand_color) VALUES
  ('Spotify', 'Music', 'https://spotify.com', '#1DB954'),
  ('Netflix', 'Streaming', 'https://netflix.com', '#E50914'),
  ('Amazon Prime', 'Shopping', 'https://amazon.com/prime', '#00A8E1'),
  ('Disney Plus', 'Streaming', 'https://disneyplus.com', '#113CCF'),
  ('YouTube Premium', 'Video', 'https://youtube.com/premium', '#FF0000')
ON DUPLICATE KEY UPDATE
  category = VALUES(category),
  website_url = VALUES(website_url),
  brand_color = VALUES(brand_color);

INSERT INTO provider_plans (provider_id, name, description, price, currency, billing_cycle)
SELECT p.id, 'Individual', 'Tek kullanici plani', 59.99, 'TRY', 'monthly'
FROM providers p WHERE p.name = 'Spotify'
ON DUPLICATE KEY UPDATE price = VALUES(price), currency = VALUES(currency);

INSERT INTO provider_plans (provider_id, name, description, price, currency, billing_cycle)
SELECT p.id, 'Student', 'Ogrenci indirimi', 32.99, 'TRY', 'monthly'
FROM providers p WHERE p.name = 'Spotify'
ON DUPLICATE KEY UPDATE price = VALUES(price), currency = VALUES(currency);

INSERT INTO provider_plans (provider_id, name, description, price, currency, billing_cycle)
SELECT p.id, 'Duo', 'Iki kisilik plan', 79.99, 'TRY', 'monthly'
FROM providers p WHERE p.name = 'Spotify'
ON DUPLICATE KEY UPDATE price = VALUES(price), currency = VALUES(currency);

INSERT INTO provider_plans (provider_id, name, description, price, currency, billing_cycle)
SELECT p.id, 'Family', 'Aile kullanimi', 99.99, 'TRY', 'monthly'
FROM providers p WHERE p.name = 'Spotify'
ON DUPLICATE KEY UPDATE price = VALUES(price), currency = VALUES(currency);

INSERT INTO provider_plans (provider_id, name, description, price, currency, billing_cycle)
SELECT p.id, 'Basic', 'Temel izleme plani', 119.99, 'TRY', 'monthly'
FROM providers p WHERE p.name = 'Netflix'
ON DUPLICATE KEY UPDATE price = VALUES(price), currency = VALUES(currency);

INSERT INTO provider_plans (provider_id, name, description, price, currency, billing_cycle)
SELECT p.id, 'Standard', 'Standart izleme plani', 176.99, 'TRY', 'monthly'
FROM providers p WHERE p.name = 'Netflix'
ON DUPLICATE KEY UPDATE price = VALUES(price), currency = VALUES(currency);

INSERT INTO provider_plans (provider_id, name, description, price, currency, billing_cycle)
SELECT p.id, 'Premium', 'Premium izleme plani', 229.99, 'TRY', 'monthly'
FROM providers p WHERE p.name = 'Netflix'
ON DUPLICATE KEY UPDATE price = VALUES(price), currency = VALUES(currency);

INSERT INTO provider_plans (provider_id, name, description, price, currency, billing_cycle)
SELECT p.id, 'Monthly', 'Aylik uyelik', 39.00, 'TRY', 'monthly'
FROM providers p WHERE p.name = 'Amazon Prime'
ON DUPLICATE KEY UPDATE price = VALUES(price), currency = VALUES(currency);

INSERT INTO provider_plans (provider_id, name, description, price, currency, billing_cycle)
SELECT p.id, 'Monthly', 'Aylik uyelik', 164.90, 'TRY', 'monthly'
FROM providers p WHERE p.name = 'Disney Plus'
ON DUPLICATE KEY UPDATE price = VALUES(price), currency = VALUES(currency);

INSERT INTO provider_plans (provider_id, name, description, price, currency, billing_cycle)
SELECT p.id, 'Individual', 'Tek kullanici plani', 79.99, 'TRY', 'monthly'
FROM providers p WHERE p.name = 'YouTube Premium'
ON DUPLICATE KEY UPDATE price = VALUES(price), currency = VALUES(currency);

INSERT INTO provider_plans (provider_id, name, description, price, currency, billing_cycle)
SELECT p.id, 'Family', 'Aile kullanimi', 159.99, 'TRY', 'monthly'
FROM providers p WHERE p.name = 'YouTube Premium'
ON DUPLICATE KEY UPDATE price = VALUES(price), currency = VALUES(currency);
