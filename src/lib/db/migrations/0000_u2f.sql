CREATE TABLE `auth_credential` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`user_key` varchar(255) NOT NULL,
	`user_type` varchar(16) NOT NULL,
	`provider` varchar(64),
	`password_hash` varchar(255),
	`login_count` int unsigned NOT NULL DEFAULT 0,
	`last_login_at` datetime(3),
	`status` varchar(16) NOT NULL DEFAULT 'active',
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `auth_credential_id` PRIMARY KEY(`id`),
	CONSTRAINT `auth_credential_user_key_unique` UNIQUE(`user_key`)
);
--> statement-breakpoint
CREATE TABLE `user_info` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`auth_id` int unsigned NOT NULL,
	`username` varchar(128) NOT NULL,
	`status` varchar(16) NOT NULL DEFAULT 'active',
	`role` varchar(16) NOT NULL DEFAULT 'user',
	`client_info` varchar(512),
	`register_ip` varchar(45),
	`extra` json,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `user_info_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `user_login_log` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`user_id` int unsigned NOT NULL,
	`session_key` varchar(64) NOT NULL,
	`ip` varchar(45),
	`user_agent` varchar(512),
	`source` varchar(16) NOT NULL DEFAULT 'web',
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `user_login_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `user_logout_log` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`user_id` int unsigned NOT NULL,
	`session_key` varchar(64),
	`ip` varchar(45),
	`user_agent` varchar(512),
	`source` varchar(16) NOT NULL DEFAULT 'web',
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `user_logout_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `user_info` ADD CONSTRAINT `fk_user_info_auth` FOREIGN KEY (`auth_id`) REFERENCES `auth_credential`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `user_login_log` ADD CONSTRAINT `fk_login_log_user` FOREIGN KEY (`user_id`) REFERENCES `user_info`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `user_logout_log` ADD CONSTRAINT `fk_logout_log_user` FOREIGN KEY (`user_id`) REFERENCES `user_info`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `uk_user_key` ON `auth_credential` (`user_key`);--> statement-breakpoint
CREATE INDEX `uk_auth_id` ON `user_info` (`auth_id`);--> statement-breakpoint
CREATE INDEX `idx_login_log_user_created` ON `user_login_log` (`user_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_login_log_created` ON `user_login_log` (`created_at`);--> statement-breakpoint
CREATE INDEX `idx_logout_log_user_created` ON `user_logout_log` (`user_id`,`created_at`);