CREATE TABLE IF NOT EXISTS experience_booking_decisions (
  request_key VARBINARY(128) PRIMARY KEY,
  decision ENUM('approved', 'declined') NOT NULL,
  availability_confirmed BOOLEAN NOT NULL,
  decided_at DATETIME(3) NOT NULL,
  CHECK (availability_confirmed = (decision = 'approved')),
  FOREIGN KEY (request_key) REFERENCES booking_requests (request_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS booking_admin_audit (
  request_key VARBINARY(128) PRIMARY KEY,
  operator_id VARCHAR(64) NOT NULL,
  action ENUM('approved', 'declined') NOT NULL,
  occurred_at DATETIME(3) NOT NULL,
  FOREIGN KEY (request_key) REFERENCES booking_requests (request_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS booking_admin_sessions (
  token_hash BINARY(32) PRIMARY KEY,
  operator_id VARCHAR(64) NOT NULL,
  credential_hash BINARY(32) NOT NULL,
  expires_at DATETIME(3) NOT NULL,
  INDEX by_expiry (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
