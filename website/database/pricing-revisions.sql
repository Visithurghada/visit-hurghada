CREATE TABLE IF NOT EXISTS admin_pricing_heads (
  rate_id VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  revision INT UNSIGNED NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS admin_pricing_revisions (
  rate_id VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  revision INT UNSIGNED NOT NULL,
  status ENUM('draft', 'approved') NOT NULL,
  currency CHAR(3) CHARACTER SET ascii NOT NULL,
  minor_units BIGINT UNSIGNED NOT NULL,
  effective_from DATE NOT NULL,
  effective_through DATE NULL,
  departure_time CHAR(5) NULL,
  catalog_snapshot JSON NOT NULL,
  catalog_fingerprint CHAR(64) CHARACTER SET ascii NOT NULL,
  operator_id VARCHAR(64) NOT NULL,
  recorded_at DATETIME(3) NOT NULL,
  PRIMARY KEY (rate_id, revision),
  FOREIGN KEY (rate_id) REFERENCES admin_pricing_heads (rate_id),
  CHECK (currency = 'EUR'),
  CHECK (minor_units <= 999999999999999),
  CHECK (effective_through IS NULL OR effective_through >= effective_from)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
