CREATE TABLE `credentials` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`identifier` varchar(255) NOT NULL,
	`kind` varchar(16) NOT NULL,
	`provider` varchar(64),
	`verifiedAt` timestamp,
	`createdAt` timestamp NOT NULL,
	CONSTRAINT `credentials_id` PRIMARY KEY(`id`),
	CONSTRAINT `credentials_identifier_unique` UNIQUE(`identifier`)
);
--> statement-breakpoint
CREATE TABLE `user_credentials` (
	`userId` int NOT NULL,
	`credentialId` int NOT NULL,
	`createdAt` timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`username` varchar(128) NOT NULL,
	`usernameKey` varchar(128) NOT NULL,
	`passwordHash` varchar(255),
	`status` varchar(16) NOT NULL DEFAULT 'active',
	`role` varchar(16) NOT NULL DEFAULT 'user',
	`extra` json,
	`createdAt` timestamp NOT NULL,
	`lastLoginAt` timestamp,
	CONSTRAINT `users_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `uk_identifier` ON `credentials` (`identifier`);--> statement-breakpoint
CREATE INDEX `uk_user_credential` ON `user_credentials` (`userId`,`credentialId`);--> statement-breakpoint
CREATE INDEX `idx_username` ON `users` (`username`);--> statement-breakpoint
CREATE INDEX `uk_username_key` ON `users` (`usernameKey`);