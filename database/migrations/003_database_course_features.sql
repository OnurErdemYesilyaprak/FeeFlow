USE feeflow;


CREATE OR REPLACE VIEW v_subscription_overview AS
SELECT
  s.id,
  s.user_id,
  COALESCE(p.name, s.custom_name) AS subscription_name,
  COALESCE(s.category, p.category, 'Diger') AS category,
  s.price,
  s.currency,
  s.billing_cycle,
  s.start_date,
  s.next_payment_date,
  s.status,
  pp.name AS plan_name,
  p.brand_color
FROM subscriptions s
LEFT JOIN providers p ON p.id = s.provider_id
LEFT JOIN provider_plans pp ON pp.id = s.plan_id;

CREATE OR REPLACE VIEW v_user_spending_summary AS
SELECT
  user_id,
  COUNT(*) AS active_subscription_count,
  SUM(
    CASE
      WHEN billing_cycle = 'weekly' THEN price * 4
      WHEN billing_cycle = 'yearly' THEN price / 12
      ELSE price
    END
  ) AS estimated_monthly_total,
  SUM(
    CASE
      WHEN billing_cycle = 'weekly' THEN price * 52
      WHEN billing_cycle = 'yearly' THEN price
      ELSE price * 12
    END
  ) AS estimated_yearly_total,
  MIN(next_payment_date) AS nearest_payment_date,
  MAX(next_payment_date) AS latest_payment_date
FROM subscriptions
WHERE status = 'active'
GROUP BY user_id;

CREATE OR REPLACE VIEW v_category_spending AS
SELECT
  s.user_id,
  COALESCE(s.category, p.category, 'Diger') AS category,
  COUNT(*) AS subscription_count,
  SUM(
    CASE
      WHEN s.billing_cycle = 'weekly' THEN s.price * 4
      WHEN s.billing_cycle = 'yearly' THEN s.price / 12
      ELSE s.price
    END
  ) AS estimated_monthly_total
FROM subscriptions s
LEFT JOIN providers p ON p.id = s.provider_id
WHERE s.status = 'active'
GROUP BY s.user_id, COALESCE(s.category, p.category, 'Diger');

CREATE OR REPLACE VIEW v_payment_history_stats AS
SELECT
  user_id,
  COUNT(*) AS payment_count,
  SUM(amount) AS total_paid,
  AVG(amount) AS average_payment,
  MIN(paid_at) AS first_payment_date,
  MAX(paid_at) AS last_payment_date
FROM payments
GROUP BY user_id;

------- TRIGGERS --------


DROP TRIGGER IF EXISTS trg_users_after_insert_create_settings;
DROP TRIGGER IF EXISTS trg_subscriptions_before_insert_defaults;
DROP TRIGGER IF EXISTS trg_subscriptions_before_update_validate_price;
DROP TRIGGER IF EXISTS trg_payments_after_insert_create_reminder_log;

DELIMITER $$

CREATE TRIGGER trg_users_after_insert_create_settings
AFTER INSERT ON users
FOR EACH ROW
BEGIN
  INSERT INTO user_settings (user_id, preferred_currency, email_enabled, sms_enabled, push_enabled)
  VALUES (NEW.id, 'TRY', TRUE, FALSE, FALSE)
  ON DUPLICATE KEY UPDATE user_id = NEW.id;
END$$

CREATE TRIGGER trg_subscriptions_before_insert_defaults
BEFORE INSERT ON subscriptions
FOR EACH ROW
BEGIN
  IF NEW.price < 0 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Abonelik fiyati negatif olamaz.';
  END IF;

  IF NEW.start_date IS NULL THEN
    SET NEW.start_date = NEW.next_payment_date;
  END IF;

  IF NEW.category IS NULL AND NEW.provider_id IS NOT NULL THEN
    SET NEW.category = (
      SELECT category
      FROM providers
      WHERE id = NEW.provider_id
      LIMIT 1
    );
  END IF;
END$$

CREATE TRIGGER trg_subscriptions_before_update_validate_price
BEFORE UPDATE ON subscriptions
FOR EACH ROW
BEGIN
  IF NEW.price < 0 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Abonelik fiyati negatif olamaz.';
  END IF;
END$$

CREATE TRIGGER trg_payments_after_insert_create_reminder_log
AFTER INSERT ON payments
FOR EACH ROW
BEGIN
  INSERT INTO reminders (subscription_id, user_id, channel, reminder_date, status)
  VALUES (NEW.subscription_id, NEW.user_id, 'email', NEW.paid_at, 'sent')
  ON DUPLICATE KEY UPDATE status = 'sent';
END$$

DELIMITER ;


-- STORED PROCEDURES + TCL


DROP PROCEDURE IF EXISTS sp_get_user_dashboard_summary;
DROP PROCEDURE IF EXISTS sp_mark_subscription_paid;

DELIMITER $$

CREATE PROCEDURE sp_get_user_dashboard_summary(IN p_user_id BIGINT UNSIGNED)
BEGIN
  SELECT
    u.id AS user_id,
    u.name,
    u.email,
    COALESCE(us.preferred_currency, 'TRY') AS preferred_currency,
    COALESCE(vs.active_subscription_count, 0) AS active_subscription_count,
    COALESCE(vs.estimated_monthly_total, 0) AS estimated_monthly_total,
    COALESCE(vs.estimated_yearly_total, 0) AS estimated_yearly_total,
    vs.nearest_payment_date
  FROM users u
  LEFT JOIN user_settings us ON us.user_id = u.id
  LEFT JOIN v_user_spending_summary vs ON vs.user_id = u.id
  WHERE u.id = p_user_id;

  SELECT
    category,
    subscription_count,
    estimated_monthly_total
  FROM v_category_spending
  WHERE user_id = p_user_id
  ORDER BY estimated_monthly_total DESC;

  SELECT
    id,
    subscription_name,
    price,
    currency,
    next_payment_date
  FROM v_subscription_overview
  WHERE user_id = p_user_id
    AND status = 'active'
    AND next_payment_date BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 7 DAY)
  ORDER BY next_payment_date ASC;
END$$

CREATE PROCEDURE sp_mark_subscription_paid(
  IN p_subscription_id BIGINT UNSIGNED,
  IN p_user_id BIGINT UNSIGNED
)
BEGIN
  DECLARE v_price DECIMAL(10, 2);
  DECLARE v_currency CHAR(3);
  DECLARE v_billing_cycle VARCHAR(20);
  DECLARE v_next_payment_date DATE;
  DECLARE v_new_next_payment_date DATE;

  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  START TRANSACTION;

  SELECT price, currency, billing_cycle, next_payment_date
  INTO v_price, v_currency, v_billing_cycle, v_next_payment_date
  FROM subscriptions
  WHERE id = p_subscription_id
    AND user_id = p_user_id
  FOR UPDATE;

  IF v_price IS NULL THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Abonelik bulunamadi.';
  END IF;

  IF v_billing_cycle = 'weekly' THEN
    SET v_new_next_payment_date = DATE_ADD(v_next_payment_date, INTERVAL 7 DAY);
  ELSEIF v_billing_cycle = 'yearly' THEN
    SET v_new_next_payment_date = DATE_ADD(v_next_payment_date, INTERVAL 1 YEAR);
  ELSE
    SET v_new_next_payment_date = DATE_ADD(v_next_payment_date, INTERVAL 1 MONTH);
  END IF;

  INSERT INTO payments (subscription_id, user_id, amount, currency, paid_at)
  VALUES (p_subscription_id, p_user_id, v_price, v_currency, CURDATE());

  UPDATE subscriptions
  SET next_payment_date = v_new_next_payment_date
  WHERE id = p_subscription_id
    AND user_id = p_user_id;

  COMMIT;

  SELECT v_new_next_payment_date AS next_payment_date;
END$$

DELIMITER ;


-- DCL: ROLES, USERS AND GRANTS


CREATE ROLE IF NOT EXISTS feeflow_readonly;
CREATE ROLE IF NOT EXISTS feeflow_app_role;
CREATE ROLE IF NOT EXISTS feeflow_admin_role;
GRANT SELECT ON feeflow.* TO feeflow_readonly;

GRANT SELECT, INSERT, UPDATE, DELETE, EXECUTE ON feeflow.* TO feeflow_app_role;

GRANT ALL PRIVILEGES ON feeflow.* TO feeflow_admin_role;

CREATE USER IF NOT EXISTS 'feeflow_reader'@'localhost' IDENTIFIED BY 'ReaderPass123!';
CREATE USER IF NOT EXISTS 'feeflow_app'@'localhost' IDENTIFIED BY 'AppPass123!';
CREATE USER IF NOT EXISTS 'feeflow_admin'@'localhost' IDENTIFIED BY 'AdminPass123!';

GRANT feeflow_readonly TO 'feeflow_reader'@'localhost';
GRANT feeflow_app_role TO 'feeflow_app'@'localhost';
GRANT feeflow_admin_role TO 'feeflow_admin'@'localhost';

SET DEFAULT ROLE feeflow_readonly FOR 'feeflow_reader'@'localhost';
SET DEFAULT ROLE feeflow_app_role FOR 'feeflow_app'@'localhost';
SET DEFAULT ROLE feeflow_admin_role FOR 'feeflow_admin'@'localhost';

FLUSH PRIVILEGES;
