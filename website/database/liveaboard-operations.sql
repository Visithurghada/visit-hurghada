CREATE TABLE IF NOT EXISTS liveaboard_sailing_amendments (
  amendment_id CHAR(36) PRIMARY KEY,
  departure_id VARCHAR(64) NOT NULL,
  before_details JSON NOT NULL,
  after_details JSON NOT NULL,
  impact JSON NOT NULL,
  impact_hash CHAR(64) NOT NULL,
  supplier_evidence VARCHAR(300) NOT NULL,
  proposed_by VARCHAR(64) NOT NULL,
  proposed_at DATETIME(3) NOT NULL,
  status ENUM('pending','approved','rejected') NOT NULL,
  decided_by VARCHAR(64) NULL,
  decided_at DATETIME(3) NULL,
  decision_evidence VARCHAR(300) NULL,
  FOREIGN KEY(departure_id) REFERENCES liveaboard_sailing_terms(departure_id),
  INDEX by_sailing(departure_id,proposed_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS liveaboard_booking_amendments (
  amendment_id CHAR(36) PRIMARY KEY,
  request_key VARBINARY(128) NOT NULL,
  customer_change_id CHAR(36) NULL UNIQUE,
  action ENUM('cabin','cancel') NOT NULL,
  before_details JSON NOT NULL,
  after_details JSON NOT NULL,
  supplier_evidence VARCHAR(300) NOT NULL,
  decided_by VARCHAR(64) NOT NULL,
  decided_at DATETIME(3) NOT NULL,
  FOREIGN KEY(request_key) REFERENCES liveaboard_reservation_links(request_key),
  INDEX by_booking(request_key,action,decided_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS liveaboard_booking_cancellations (
  request_key VARBINARY(128) PRIMARY KEY,
  amendment_id CHAR(36) NOT NULL UNIQUE,
  FOREIGN KEY(request_key) REFERENCES liveaboard_reservation_links(request_key),
  FOREIGN KEY(amendment_id) REFERENCES liveaboard_booking_amendments(amendment_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS liveaboard_charter_rules (
  rule_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  supplier_id CHAR(36) CHARACTER SET ascii NOT NULL,
  departure_id VARCHAR(64) NOT NULL,
  charter_type ENUM('half-charter','full-charter') NOT NULL,
  cabin_ids JSON NOT NULL CHECK (JSON_TYPE(cabin_ids)='ARRAY'),
  min_guests SMALLINT UNSIGNED NOT NULL CHECK (min_guests > 0),
  max_guests SMALLINT UNSIGNED NOT NULL CHECK (max_guests >= min_guests),
  hold_minutes SMALLINT UNSIGNED NOT NULL CHECK (hold_minutes > 0),
  supplier_evidence VARCHAR(300) NOT NULL,
  recorded_by VARCHAR(64) NOT NULL,
  recorded_at DATETIME(3) NOT NULL,
  FOREIGN KEY(supplier_id) REFERENCES admin_suppliers(supplier_id),
  FOREIGN KEY(departure_id) REFERENCES liveaboard_sailing_terms(departure_id),
  INDEX latest_rule(departure_id,charter_type,rule_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS liveaboard_charter_claims (
  claim_id CHAR(36) PRIMARY KEY,
  inquiry_id CHAR(36) NOT NULL,
  departure_id VARCHAR(64) NOT NULL,
  rule_id BIGINT UNSIGNED NOT NULL,
  guest_count SMALLINT UNSIGNED NOT NULL CHECK (guest_count > 0),
  expires_at DATETIME(3) NOT NULL,
  confirmed_at DATETIME(3) NULL,
  released_at DATETIME(3) NULL,
  FOREIGN KEY(inquiry_id) REFERENCES liveaboard_charter_inquiries(inquiry_id),
  FOREIGN KEY(rule_id) REFERENCES liveaboard_charter_rules(rule_id),
  FOREIGN KEY(departure_id) REFERENCES liveaboard_sailing_terms(departure_id),
  INDEX by_sailing(departure_id,expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS liveaboard_charter_cabins (
  claim_id CHAR(36) NOT NULL,
  departure_id VARCHAR(64) NOT NULL,
  cabin_id VARCHAR(64) NOT NULL,
  PRIMARY KEY(claim_id,cabin_id),
  FOREIGN KEY(claim_id) REFERENCES liveaboard_charter_claims(claim_id),
  FOREIGN KEY(departure_id,cabin_id) REFERENCES liveaboard_cabins(departure_id,cabin_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS liveaboard_charter_audit (
  audit_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  claim_id CHAR(36) NOT NULL,
  action ENUM('hold','confirm','release') NOT NULL,
  evidence VARCHAR(300) NOT NULL,
  recorded_by VARCHAR(64) NOT NULL,
  recorded_at DATETIME(3) NOT NULL,
  FOREIGN KEY(claim_id) REFERENCES liveaboard_charter_claims(claim_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
