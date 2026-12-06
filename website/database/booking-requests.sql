CREATE TABLE IF NOT EXISTS booking_requests (
  request_key VARBINARY(128) PRIMARY KEY,
  reference CHAR(36) NOT NULL UNIQUE,
  intent_hash CHAR(64) NOT NULL,
  received_at DATETIME(3) NOT NULL,
  payload JSON NOT NULL,
  notification_sent_at DATETIME(3) NULL,
  INDEX pending_notifications (notification_sent_at, received_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
