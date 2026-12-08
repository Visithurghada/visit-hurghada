CREATE TABLE IF NOT EXISTS booking_payment_requests (
  payment_id CHAR(36) PRIMARY KEY,
  request_key VARBINARY(128) NOT NULL UNIQUE,
  currency CHAR(3) NOT NULL,
  amount_minor BIGINT UNSIGNED NOT NULL,
  expires_at DATETIME(3) NOT NULL,
  created_at DATETIME(3) NOT NULL,
  created_by VARCHAR(100) NOT NULL,
  status ENUM('pending','failed','paid','partially_refunded','refunded') NOT NULL DEFAULT 'pending',
  captured_minor BIGINT UNSIGNED NOT NULL DEFAULT 0,
  refunded_minor BIGINT UNSIGNED NOT NULL DEFAULT 0,
  transaction_reference VARCHAR(100) NULL UNIQUE,
  CHECK (amount_minor > 0 AND captured_minor <= amount_minor AND refunded_minor <= captured_minor),
  FOREIGN KEY (request_key) REFERENCES booking_requests(request_key)
);
CREATE TABLE IF NOT EXISTS booking_payment_events (
  event_id CHAR(36) PRIMARY KEY,
  payment_id CHAR(36) NOT NULL,
  body_hash BINARY(32) NOT NULL,
  transaction_reference VARCHAR(100) NOT NULL,
  kind ENUM('succeeded','failed','refunded') NOT NULL,
  amount_minor BIGINT UNSIGNED NOT NULL,
  outcome ENUM('applied','ignored') NOT NULL,
  received_at DATETIME(3) NOT NULL,
  FOREIGN KEY (payment_id) REFERENCES booking_payment_requests(payment_id)
);
