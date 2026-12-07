CREATE TABLE IF NOT EXISTS admin_suppliers (
  supplier_id CHAR(36) CHARACTER SET ascii PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  contact_name VARCHAR(160) NOT NULL,
  contact_email VARCHAR(254) NOT NULL,
  contact_phone VARCHAR(40) NOT NULL,
  status ENUM('active','inactive') NOT NULL,
  procedure_text VARCHAR(2000) NOT NULL,
  notes VARCHAR(2000) NOT NULL,
  revision INT UNSIGNED NOT NULL,
  updated_at DATETIME(3) NOT NULL,
  INDEX supplier_lookup (name, supplier_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS admin_supplier_assignments (
  supplier_id CHAR(36) CHARACTER SET ascii NOT NULL,
  assignment_key VARCHAR(120) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  product_id VARCHAR(64) CHARACTER SET ascii NOT NULL,
  booking_mode ENUM('private','shared') NULL,
  travel_date DATE NULL,
  departure CHAR(5) NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  PRIMARY KEY (supplier_id, assignment_key),
  FOREIGN KEY (supplier_id) REFERENCES admin_suppliers (supplier_id),
  CHECK ((booking_mode IS NULL AND travel_date IS NULL AND departure IS NULL)
    OR (booking_mode IS NOT NULL AND travel_date IS NOT NULL AND departure IS NOT NULL))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS admin_supplier_costs (
  supplier_id CHAR(36) CHARACTER SET ascii NOT NULL,
  assignment_key VARCHAR(120) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  revision INT UNSIGNED NOT NULL,
  currency CHAR(3) CHARACTER SET ascii NOT NULL,
  minor_units BIGINT UNSIGNED NOT NULL,
  charging_basis VARCHAR(80) NOT NULL,
  evidence VARCHAR(300) NOT NULL,
  PRIMARY KEY (supplier_id, assignment_key, revision),
  FOREIGN KEY (supplier_id, assignment_key) REFERENCES admin_supplier_assignments (supplier_id, assignment_key),
  CHECK (minor_units <= 999999999999999)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS admin_supplier_audit (
  supplier_id CHAR(36) CHARACTER SET ascii NOT NULL,
  revision INT UNSIGNED NOT NULL,
  operator_id VARCHAR(64) NOT NULL,
  action ENUM('profile','assign','unassign','cost') NOT NULL,
  assignment_key VARCHAR(120) CHARACTER SET ascii NULL,
  occurred_at DATETIME(3) NOT NULL,
  PRIMARY KEY (supplier_id, revision),
  FOREIGN KEY (supplier_id) REFERENCES admin_suppliers (supplier_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
