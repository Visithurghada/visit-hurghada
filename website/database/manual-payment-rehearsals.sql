CREATE TABLE IF NOT EXISTS booking_manual_payment_rehearsals (
  request_key VARBINARY(128) PRIMARY KEY,
  amount_minor BIGINT UNSIGNED NOT NULL CHECK (amount_minor > 0),
  currency CHAR(3) NOT NULL CHECK (currency = 'EUR'),
  evidence_ref VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE,
  recorded_by VARCHAR(100) NOT NULL,
  recorded_at DATETIME(3) NOT NULL,
  FOREIGN KEY (request_key) REFERENCES booking_requests(request_key)
);
