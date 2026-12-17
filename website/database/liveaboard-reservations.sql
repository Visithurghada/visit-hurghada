CREATE TABLE IF NOT EXISTS liveaboard_vessel_profiles (
  vessel_id VARCHAR(64) PRIMARY KEY,
  specifications JSON NOT NULL CHECK (JSON_TYPE(specifications) = 'OBJECT'),
  FOREIGN KEY (vessel_id) REFERENCES liveaboard_vessels(vessel_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS liveaboard_sailing_terms (
  departure_id VARCHAR(64) PRIMARY KEY,
  supplier_id CHAR(36) CHARACTER SET ascii NOT NULL,
  boarding_time CHAR(5) NOT NULL,
  departure_port VARCHAR(120) NOT NULL,
  arrival_port VARCHAR(120) NOT NULL,
  minimum_guests SMALLINT UNSIGNED NOT NULL CHECK (minimum_guests > 0),
  hold_minutes SMALLINT UNSIGNED NOT NULL CHECK (hold_minutes > 0),
  status ENUM('open','confirmed') NOT NULL,
  confirmation_evidence VARCHAR(300) NULL,
  cancellation_terms VARCHAR(2000) NOT NULL,
  rate_terms JSON NOT NULL CHECK (JSON_TYPE(rate_terms) = 'OBJECT'),
  recorded_by VARCHAR(64) NOT NULL,
  FOREIGN KEY (departure_id) REFERENCES liveaboard_departures(departure_id),
  FOREIGN KEY (supplier_id) REFERENCES admin_suppliers(supplier_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS liveaboard_sales_state (
  departure_id VARCHAR(64) PRIMARY KEY,
  paused BOOLEAN NOT NULL DEFAULT FALSE,
  FOREIGN KEY (departure_id) REFERENCES liveaboard_sailing_terms(departure_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS liveaboard_operations_audit (
  audit_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  departure_id VARCHAR(64) NOT NULL,
  action ENUM('confirm','pause','resume') NOT NULL,
  evidence VARCHAR(300) NOT NULL,
  recorded_by VARCHAR(64) NOT NULL,
  recorded_at DATETIME(3) NOT NULL,
  FOREIGN KEY (departure_id) REFERENCES liveaboard_sailing_terms(departure_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS liveaboard_cabins (
  departure_id VARCHAR(64) NOT NULL,
  cabin_id VARCHAR(64) NOT NULL,
  category_id VARCHAR(64) NOT NULL,
  deck VARCHAR(100) NOT NULL,
  sharing ENUM('private','open','compatible') NOT NULL,
  PRIMARY KEY (departure_id,cabin_id),
  FOREIGN KEY (departure_id,category_id) REFERENCES liveaboard_departure_cabins(departure_id,category_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS liveaboard_hold_allocations (
  departure_id VARCHAR(64) NOT NULL,
  hold_id CHAR(36) NOT NULL,
  cabin_id VARCHAR(64) NOT NULL,
  guests SMALLINT UNSIGNED NOT NULL CHECK (guests > 0),
  berths SMALLINT UNSIGNED NOT NULL CHECK (berths >= guests),
  sharing_group ENUM('any','women','men','exclusive') NOT NULL,
  PRIMARY KEY (departure_id,hold_id,cabin_id),
  INDEX cabin_allocations (departure_id,cabin_id),
  FOREIGN KEY (departure_id,hold_id) REFERENCES liveaboard_inventory_holds(departure_id,hold_id),
  FOREIGN KEY (departure_id,cabin_id) REFERENCES liveaboard_cabins(departure_id,cabin_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS liveaboard_reservation_links (
  departure_id VARCHAR(64) NOT NULL,
  hold_id CHAR(36) NOT NULL,
  request_key VARBINARY(128) NOT NULL UNIQUE,
  confirmed_at DATETIME(3) NULL,
  PRIMARY KEY (departure_id,hold_id),
  FOREIGN KEY (departure_id,hold_id) REFERENCES liveaboard_inventory_holds(departure_id,hold_id),
  FOREIGN KEY (request_key) REFERENCES booking_requests(request_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS liveaboard_charter_inquiries (
  inquiry_id CHAR(36) PRIMARY KEY,
  departure_id VARCHAR(64) NOT NULL,
  charter_type ENUM('half-charter','full-charter') NOT NULL,
  guest_count SMALLINT UNSIGNED NOT NULL CHECK (guest_count > 0),
  contact_name VARCHAR(200) NOT NULL,
  contact_email VARCHAR(254) NOT NULL,
  recorded_by VARCHAR(64) NOT NULL,
  recorded_at DATETIME(3) NOT NULL,
  resolution ENUM('reviewed','declined') NULL,
  reviewed_by VARCHAR(64) NULL,
  reviewed_at DATETIME(3) NULL,
  FOREIGN KEY (departure_id) REFERENCES liveaboard_departures(departure_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS liveaboard_passenger_revisions (
  revision_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  request_key VARBINARY(128) NOT NULL,
  passengers JSON NOT NULL CHECK (JSON_TYPE(passengers) = 'ARRAY' AND JSON_LENGTH(passengers) > 0),
  evidence VARCHAR(300) NOT NULL,
  recorded_by VARCHAR(64) NOT NULL,
  recorded_at DATETIME(3) NOT NULL,
  FOREIGN KEY (request_key) REFERENCES liveaboard_reservation_links(request_key),
  INDEX latest_passengers (request_key,revision_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
