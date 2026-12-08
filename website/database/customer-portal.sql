CREATE TABLE IF NOT EXISTS customer_booking_access (
  request_key VARBINARY(128) PRIMARY KEY,
  access_hash BINARY(32) NULL,
  access_expires_at DATETIME(3) NULL,
  session_hash BINARY(32) NULL UNIQUE,
  session_expires_at DATETIME(3) NULL,
  issued_by VARCHAR(100) NOT NULL,
  issued_at DATETIME(3) NOT NULL,
  FOREIGN KEY (request_key) REFERENCES booking_requests(request_key)
);
CREATE TABLE IF NOT EXISTS customer_booking_changes (
  change_id CHAR(36) PRIMARY KEY,
  request_key VARBINARY(128) NOT NULL,
  kind ENUM('modify','cancel') NOT NULL,
  customer_note VARCHAR(1000) NOT NULL,
  requested_at DATETIME(3) NOT NULL,
  reviewed_at DATETIME(3) NULL,
  reviewed_by VARCHAR(100) NULL,
  open_kind ENUM('modify','cancel') GENERATED ALWAYS AS (IF(reviewed_at IS NULL, kind, NULL)) STORED,
  UNIQUE (request_key, open_kind),
  FOREIGN KEY (request_key) REFERENCES booking_requests(request_key)
);
CREATE TABLE IF NOT EXISTS customer_login_limits (
  scope VARBINARY(32) PRIMARY KEY,
  window_minute BIGINT UNSIGNED NOT NULL,
  attempts TINYINT UNSIGNED NOT NULL
);
