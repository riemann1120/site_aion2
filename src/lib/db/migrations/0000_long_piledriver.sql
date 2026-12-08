CREATE TABLE `auth_credentials` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`user_key` varchar(255) NOT NULL,
	`user_type` varchar(16) NOT NULL,
	`provider` varchar(64),
	`password_hash` varchar(255),
	`login_count` int unsigned NOT NULL DEFAULT 0,
	`last_login_at` timestamp,
	`status` varchar(16) NOT NULL DEFAULT 'active',
	`created_at` timestamp NOT NULL DEFAULT '2026-12-08 14:13:15.967',
	CONSTRAINT `auth_credentials_id` PRIMARY KEY(`id`),
	CONSTRAINT `auth_credentials_user_key_unique` UNIQUE(`user_key`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`auth_id` int unsigned NOT NULL,
	`username` varchar(128) NOT NULL,
	`status` varchar(16) NOT NULL DEFAULT 'active',
	`role` varchar(16) NOT NULL DEFAULT 'user',
	`extra` json,
	`created_at` timestamp NOT NULL DEFAULT '2026-12-08 14:13:15.967',
	CONSTRAINT `users_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `users` ADD CONSTRAINT `fk_users_auth` FOREIGN KEY (`auth_id`) REFERENCES `auth_credentials`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `uk_user_key` ON `auth_credentials` (`user_key`);--> statement-breakpoint
CREATE INDEX `uk_auth_id` ON `users` (`auth_id`);