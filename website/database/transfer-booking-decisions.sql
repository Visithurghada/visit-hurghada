CREATE TABLE IF NOT EXISTS transfer_booking_decisions (
  request_key VARBINARY(128) PRIMARY KEY,
  decision ENUM('approved', 'declined') NOT NULL,
  availability_confirmed BOOLEAN NOT NULL,
  decided_at DATETIME(3) NOT NULL,
  CHECK (availability_confirmed = (decision = 'approved')),
  CONSTRAINT transfer_decision_request
    FOREIGN KEY (request_key) REFERENCES booking_requests (request_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
