CREATE TABLE IF NOT EXISTS admin_payment_policy_revisions (
  policy_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  scope ENUM('supplier','product') NOT NULL,
  subject_id VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  kind ENUM('full','percentage','fixed') NOT NULL,
  deposit_value BIGINT UNSIGNED NOT NULL,
  deposit_after_days SMALLINT UNSIGNED NULL,
  balance_before_days SMALLINT UNSIGNED NOT NULL,
  approval_evidence VARCHAR(300) NOT NULL,
  approved_by VARCHAR(64) NOT NULL,
  approved_at DATETIME(3) NOT NULL,
  INDEX current_policy (scope, subject_id, policy_id),
  CHECK ((kind = 'full' AND deposit_value = 0 AND deposit_after_days IS NULL)
    OR (kind IN ('percentage','fixed') AND deposit_value > 0 AND deposit_after_days IS NOT NULL))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS booking_payment_terms (
  request_key VARBINARY(128) PRIMARY KEY,
  policy_id BIGINT UNSIGNED NOT NULL,
  currency CHAR(3) NOT NULL CHECK (currency = 'EUR'),
  total_minor BIGINT UNSIGNED NOT NULL CHECK (total_minor > 0),
  deposit_minor BIGINT UNSIGNED NOT NULL CHECK (deposit_minor < total_minor),
  deposit_due DATETIME(3) NULL,
  balance_due DATETIME(3) NOT NULL,
  confirmed_at DATETIME(3) NOT NULL,
  FOREIGN KEY (request_key) REFERENCES booking_requests(request_key),
  FOREIGN KEY (policy_id) REFERENCES admin_payment_policy_revisions(policy_id),
  CHECK ((deposit_minor = 0 AND deposit_due IS NULL) OR
    (deposit_minor > 0 AND deposit_due BETWEEN confirmed_at AND balance_due)),
  CHECK (balance_due >= confirmed_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS booking_manual_evidence (
  evidence_ref VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  request_key VARBINARY(128) NOT NULL,
  FOREIGN KEY (request_key) REFERENCES booking_requests(request_key)
) ENGINE=InnoDB;

INSERT INTO booking_manual_evidence (evidence_ref, request_key)
SELECT evidence_ref, request_key FROM booking_manual_payments
ON DUPLICATE KEY UPDATE evidence_ref = VALUES(evidence_ref);

CREATE TABLE IF NOT EXISTS booking_manual_payment_events (
  event_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  request_key VARBINARY(128) NOT NULL,
  kind ENUM('payment','refund','correction') NOT NULL,
  delta_minor BIGINT NOT NULL CHECK (delta_minor <> 0),
  related_event BIGINT UNSIGNED NULL,
  evidence_ref VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE,
  reason VARCHAR(300) NOT NULL,
  recorded_by VARCHAR(64) NOT NULL,
  recorded_at DATETIME(3) NOT NULL,
  FOREIGN KEY (request_key) REFERENCES booking_payment_terms(request_key),
  FOREIGN KEY (related_event) REFERENCES booking_manual_payment_events(event_id),
  FOREIGN KEY (evidence_ref) REFERENCES booking_manual_evidence(evidence_ref),
  INDEX by_booking (request_key, event_id),
  CHECK ((kind = 'payment' AND delta_minor > 0 AND related_event IS NULL) OR
    (kind = 'refund' AND delta_minor < 0 AND related_event IS NOT NULL) OR
    (kind = 'correction' AND related_event IS NOT NULL))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE OR REPLACE VIEW booking_flexible_payment_summary AS
SELECT t.*, COALESCE(e.net, 0) AS net_minor,
  CASE WHEN e.net = 0 AND e.refunded > 0 THEN 0
    ELSE t.total_minor - COALESCE(e.net, 0) END AS outstanding_minor,
  CASE
    WHEN e.net = 0 AND e.refunded > 0 THEN 'refunded'
    WHEN e.net = t.total_minor THEN 'fully-paid'
    WHEN UTC_TIMESTAMP(3) > t.balance_due
      OR (UTC_TIMESTAMP(3) > t.deposit_due AND COALESCE(e.net, 0) < t.deposit_minor) THEN 'overdue'
    WHEN e.net > 0 THEN 'partially-paid'
    ELSE 'unpaid'
  END AS payment_status
FROM booking_payment_terms t
LEFT JOIN (SELECT o.request_key, SUM(o.delta_minor) AS net,
    SUM(CASE WHEN o.kind = 'refund' AND c.event_id IS NULL THEN -o.delta_minor ELSE 0 END) AS refunded
  FROM booking_manual_payment_events o
  LEFT JOIN booking_manual_payment_events c ON c.related_event = o.event_id AND c.kind = 'correction'
  GROUP BY o.request_key) e USING (request_key);
