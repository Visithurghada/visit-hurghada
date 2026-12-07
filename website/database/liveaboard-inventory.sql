CREATE TABLE IF NOT EXISTS liveaboard_vessels (
  vessel_id VARCHAR(64) PRIMARY KEY,
  vessel_name VARCHAR(160) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS liveaboard_departures (
  departure_id VARCHAR(64) PRIMARY KEY,
  vessel_id VARCHAR(64) NOT NULL,
  product_id VARCHAR(64) NOT NULL,
  starts_on DATE NOT NULL,
  returns_on DATE NOT NULL,
  route JSON NOT NULL,
  guest_capacity SMALLINT UNSIGNED NOT NULL,
  source_reference VARCHAR(300) NOT NULL,
  FOREIGN KEY (vessel_id) REFERENCES liveaboard_vessels (vessel_id),
  CHECK (starts_on < returns_on AND guest_capacity > 0),
  CHECK (JSON_TYPE(route) = 'ARRAY' AND JSON_LENGTH(route) > 0),
  INDEX vessel_departure_dates (vessel_id, starts_on, returns_on)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS liveaboard_departure_cabins (
  departure_id VARCHAR(64) NOT NULL,
  category_id VARCHAR(64) NOT NULL,
  cabin_count SMALLINT UNSIGNED NOT NULL,
  berths_per_cabin SMALLINT UNSIGNED NOT NULL,
  PRIMARY KEY (departure_id, category_id),
  FOREIGN KEY (departure_id) REFERENCES liveaboard_departures (departure_id),
  CHECK (cabin_count > 0 AND berths_per_cabin > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS liveaboard_inventory_holds (
  departure_id VARCHAR(64) NOT NULL,
  hold_id CHAR(36) NOT NULL,
  reservation_type ENUM('individual','group','half-charter','full-charter') NOT NULL,
  guest_count SMALLINT UNSIGNED NOT NULL,
  created_at DATETIME(3) NOT NULL,
  expires_at DATETIME(3) NOT NULL,
  released_at DATETIME(3) NULL,
  PRIMARY KEY (departure_id, hold_id),
  FOREIGN KEY (departure_id) REFERENCES liveaboard_departures (departure_id),
  CHECK (guest_count > 0 AND expires_at > created_at),
  CHECK (released_at IS NULL OR released_at >= created_at),
  INDEX expiry_lookup (departure_id, expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS liveaboard_hold_cabins (
  departure_id VARCHAR(64) NOT NULL,
  hold_id CHAR(36) NOT NULL,
  category_id VARCHAR(64) NOT NULL,
  cabins_held SMALLINT UNSIGNED NOT NULL,
  berths_held SMALLINT UNSIGNED NOT NULL,
  PRIMARY KEY (departure_id, hold_id, category_id),
  FOREIGN KEY (departure_id, hold_id) REFERENCES liveaboard_inventory_holds (departure_id, hold_id),
  FOREIGN KEY (departure_id, category_id) REFERENCES liveaboard_departure_cabins (departure_id, category_id),
  CHECK (cabins_held > 0 AND berths_held > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
