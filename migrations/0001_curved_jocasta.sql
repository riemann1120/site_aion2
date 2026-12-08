ALTER TABLE `credentials` MODIFY COLUMN `createdAt` timestamp NOT NULL DEFAULT '2026-12-08 07:51:37.478';--> statement-breakpoint
ALTER TABLE `user_credentials` MODIFY COLUMN `createdAt` timestamp NOT NULL DEFAULT '2026-12-08 07:51:37.478';--> statement-breakpoint
ALTER TABLE `users` MODIFY COLUMN `createdAt` timestamp NOT NULL DEFAULT '2026-12-08 07:51:37.478';