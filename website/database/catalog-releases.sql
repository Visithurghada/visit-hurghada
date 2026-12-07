CREATE TABLE IF NOT EXISTS admin_catalog_releases (
  release_id CHAR(36) CHARACTER SET ascii PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  status ENUM('draft','editorial','commercial','scheduled','active','superseded') NOT NULL,
  artifact JSON NOT NULL,
  artifact_hash CHAR(64) CHARACTER SET ascii NOT NULL,
  base_release_id CHAR(36) CHARACTER SET ascii NULL,
  base_revision INT UNSIGNED NOT NULL,
  activates_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL,
  FOREIGN KEY (base_release_id) REFERENCES admin_catalog_releases (release_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS admin_catalog_release_pointer (
  channel TINYINT PRIMARY KEY,
  release_id CHAR(36) CHARACTER SET ascii NULL,
  revision INT UNSIGNED NOT NULL DEFAULT 0,
  CHECK (channel = 1),
  FOREIGN KEY (release_id) REFERENCES admin_catalog_releases (release_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT IGNORE INTO admin_catalog_release_pointer (channel) VALUES (1);

CREATE TABLE IF NOT EXISTS admin_catalog_release_audit (
  audit_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  release_id CHAR(36) CHARACTER SET ascii NOT NULL,
  operator_id VARCHAR(64) NOT NULL,
  action ENUM('draft','editorial','commercial','scheduled','activate','rollback','superseded') NOT NULL,
  occurred_at DATETIME(3) NOT NULL,
  FOREIGN KEY (release_id) REFERENCES admin_catalog_releases (release_id),
  INDEX release_history (release_id, audit_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
