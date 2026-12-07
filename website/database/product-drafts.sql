CREATE TABLE IF NOT EXISTS admin_product_drafts (
  product_id VARCHAR(64) CHARACTER SET ascii PRIMARY KEY,
  revision INT UNSIGNED NOT NULL,
  category ENUM('activities', 'tours', 'diving') NOT NULL,
  status ENUM('draft', 'review') NOT NULL,
  title_en VARCHAR(160) NOT NULL,
  title_de VARCHAR(160) NOT NULL,
  payload JSON NOT NULL,
  updated_at DATETIME(3) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS admin_product_revisions (
  product_id VARCHAR(64) CHARACTER SET ascii NOT NULL,
  revision INT UNSIGNED NOT NULL,
  operator_id VARCHAR(64) NOT NULL,
  recorded_at DATETIME(3) NOT NULL,
  payload JSON NOT NULL,
  PRIMARY KEY (product_id, revision),
  FOREIGN KEY (product_id) REFERENCES admin_product_drafts (product_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
