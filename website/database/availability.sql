CREATE TABLE IF NOT EXISTS admin_availability_days (
  product_id VARCHAR(32) NOT NULL,
  booking_mode ENUM('private','shared') NOT NULL,
  travel_date DATE NOT NULL,
  blocked BOOLEAN NOT NULL DEFAULT FALSE,
  revision INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (product_id, booking_mode, travel_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS admin_availability_departures (
  product_id VARCHAR(32) NOT NULL,
  booking_mode ENUM('private','shared') NOT NULL,
  travel_date DATE NOT NULL,
  departure CHAR(5) NOT NULL,
  capacity SMALLINT UNSIGNED NULL,
  minimum_party SMALLINT UNSIGNED NULL,
  cutoff_hours SMALLINT UNSIGNED NULL,
  return_date DATE NULL,
  PRIMARY KEY (product_id, booking_mode, travel_date, departure),
  FOREIGN KEY (product_id, booking_mode, travel_date)
    REFERENCES admin_availability_days (product_id, booking_mode, travel_date),
  CHECK ((capacity IS NULL AND minimum_party IS NULL AND cutoff_hours IS NULL)
    OR (capacity > 0 AND minimum_party IS NOT NULL AND minimum_party BETWEEN 1 AND capacity
      AND cutoff_hours IS NOT NULL)),
  CHECK (return_date IS NULL OR return_date >= travel_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS admin_availability_audit (
  product_id VARCHAR(32) NOT NULL,
  booking_mode ENUM('private','shared') NOT NULL,
  travel_date DATE NOT NULL,
  revision INT UNSIGNED NOT NULL,
  operator_id VARCHAR(64) NOT NULL,
  occurred_at DATETIME(3) NOT NULL,
  change_data JSON NOT NULL,
  PRIMARY KEY (product_id, booking_mode, travel_date, revision),
  FOREIGN KEY (product_id, booking_mode, travel_date)
    REFERENCES admin_availability_days (product_id, booking_mode, travel_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
