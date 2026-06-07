USE feeflow;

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

ALTER TABLE subscriptions
  ADD COLUMN IF NOT EXISTS plan_id BIGINT UNSIGNED NULL AFTER provider_id,
  ADD COLUMN IF NOT EXISTS start_date DATE NULL AFTER custom_name,
  ADD COLUMN IF NOT EXISTS category VARCHAR(80) NULL AFTER reminder_days_before;

UPDATE subscriptions
SET start_date = next_payment_date
WHERE start_date IS NULL;

ALTER TABLE subscriptions
  MODIFY start_date DATE NOT NULL;

ALTER TABLE subscriptions
  ADD CONSTRAINT fk_subscriptions_plan
  FOREIGN KEY (plan_id) REFERENCES provider_plans(id)
  ON DELETE SET NULL;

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

INSERT INTO provider_plans (provider_id, name, description, price, currency, billing_cycle)
SELECT p.id, 'Individual', 'Tek kullanici plani', 59.99, 'TRY', 'monthly' FROM providers p WHERE p.name = 'Spotify'
ON DUPLICATE KEY UPDATE price = VALUES(price), currency = VALUES(currency);

INSERT INTO provider_plans (provider_id, name, description, price, currency, billing_cycle)
SELECT p.id, 'Student', 'Ogrenci indirimi', 32.99, 'TRY', 'monthly' FROM providers p WHERE p.name = 'Spotify'
ON DUPLICATE KEY UPDATE price = VALUES(price), currency = VALUES(currency);

INSERT INTO provider_plans (provider_id, name, description, price, currency, billing_cycle)
SELECT p.id, 'Duo', 'Iki kisilik plan', 79.99, 'TRY', 'monthly' FROM providers p WHERE p.name = 'Spotify'
ON DUPLICATE KEY UPDATE price = VALUES(price), currency = VALUES(currency);

INSERT INTO provider_plans (provider_id, name, description, price, currency, billing_cycle)
SELECT p.id, 'Family', 'Aile kullanimi', 99.99, 'TRY', 'monthly' FROM providers p WHERE p.name = 'Spotify'
ON DUPLICATE KEY UPDATE price = VALUES(price), currency = VALUES(currency);

INSERT INTO provider_plans (provider_id, name, description, price, currency, billing_cycle)
SELECT p.id, 'Basic', 'Temel izleme plani', 119.99, 'TRY', 'monthly' FROM providers p WHERE p.name = 'Netflix'
ON DUPLICATE KEY UPDATE price = VALUES(price), currency = VALUES(currency);

INSERT INTO provider_plans (provider_id, name, description, price, currency, billing_cycle)
SELECT p.id, 'Standard', 'Standart izleme plani', 176.99, 'TRY', 'monthly' FROM providers p WHERE p.name = 'Netflix'
ON DUPLICATE KEY UPDATE price = VALUES(price), currency = VALUES(currency);

INSERT INTO provider_plans (provider_id, name, description, price, currency, billing_cycle)
SELECT p.id, 'Premium', 'Premium izleme plani', 229.99, 'TRY', 'monthly' FROM providers p WHERE p.name = 'Netflix'
ON DUPLICATE KEY UPDATE price = VALUES(price), currency = VALUES(currency);

INSERT INTO provider_plans (provider_id, name, description, price, currency, billing_cycle)
SELECT p.id, 'Monthly', 'Aylik uyelik', 39.00, 'TRY', 'monthly' FROM providers p WHERE p.name = 'Amazon Prime'
ON DUPLICATE KEY UPDATE price = VALUES(price), currency = VALUES(currency);

INSERT INTO provider_plans (provider_id, name, description, price, currency, billing_cycle)
SELECT p.id, 'Monthly', 'Aylik uyelik', 164.90, 'TRY', 'monthly' FROM providers p WHERE p.name = 'Disney Plus'
ON DUPLICATE KEY UPDATE price = VALUES(price), currency = VALUES(currency);

INSERT INTO provider_plans (provider_id, name, description, price, currency, billing_cycle)
SELECT p.id, 'Individual', 'Tek kullanici plani', 79.99, 'TRY', 'monthly' FROM providers p WHERE p.name = 'YouTube Premium'
ON DUPLICATE KEY UPDATE price = VALUES(price), currency = VALUES(currency);

INSERT INTO provider_plans (provider_id, name, description, price, currency, billing_cycle)
SELECT p.id, 'Family', 'Aile kullanimi', 159.99, 'TRY', 'monthly' FROM providers p WHERE p.name = 'YouTube Premium'
ON DUPLICATE KEY UPDATE price = VALUES(price), currency = VALUES(currency);
