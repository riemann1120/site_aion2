CREATE TABLE `vblog_comment` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`post_id` int unsigned NOT NULL,
	`user_id` int unsigned NOT NULL,
	`content` varchar(1000) NOT NULL,
	`reply_to_id` int unsigned,
	`like_count` int unsigned NOT NULL DEFAULT 0,
	`deleted_at` datetime(3),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `vblog_comment_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `vblog_mention` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`post_id` int unsigned,
	`comment_id` int unsigned,
	`user_id` int unsigned NOT NULL,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `vblog_mention_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `vblog_post` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`user_id` int unsigned NOT NULL,
	`content` text NOT NULL,
	`visibility` varchar(16) NOT NULL DEFAULT 'public',
	`repost_of_id` int unsigned,
	`repost_count` int unsigned NOT NULL DEFAULT 0,
	`comment_count` int unsigned NOT NULL DEFAULT 0,
	`like_count` int unsigned NOT NULL DEFAULT 0,
	`image_count` tinyint unsigned NOT NULL DEFAULT 0,
	`deleted_at` datetime(3),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `vblog_post_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `vblog_post_image` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`post_id` int unsigned NOT NULL,
	`url` varchar(512) NOT NULL,
	`thumb_url` varchar(512),
	`sort_order` tinyint unsigned NOT NULL DEFAULT 0,
	`width` int unsigned,
	`height` int unsigned,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `vblog_post_image_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `vblog_post_like` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`post_id` int unsigned NOT NULL,
	`user_id` int unsigned NOT NULL,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `vblog_post_like_id` PRIMARY KEY(`id`),
	CONSTRAINT `uk_like` UNIQUE(`post_id`,`user_id`)
);
--> statement-breakpoint
CREATE TABLE `vblog_post_topic` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`post_id` int unsigned NOT NULL,
	`topic_id` int unsigned NOT NULL,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `vblog_post_topic_id` PRIMARY KEY(`id`),
	CONSTRAINT `uk_post_topic` UNIQUE(`post_id`,`topic_id`)
);
--> statement-breakpoint
CREATE TABLE `vblog_topic` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`name` varchar(64) NOT NULL,
	`slug` varchar(128) NOT NULL,
	`post_count` int unsigned NOT NULL DEFAULT 0,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `vblog_topic_id` PRIMARY KEY(`id`),
	CONSTRAINT `uk_topic_name` UNIQUE(`name`),
	CONSTRAINT `uk_topic_slug` UNIQUE(`slug`)
);
--> statement-breakpoint
CREATE TABLE `vblog_user_follow` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`follower_id` int unsigned NOT NULL,
	`followee_id` int unsigned NOT NULL,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `vblog_user_follow_id` PRIMARY KEY(`id`),
	CONSTRAINT `uk_follow` UNIQUE(`follower_id`,`followee_id`)
);
--> statement-breakpoint
CREATE TABLE `vblog_user_follow_stat` (
	`user_id` int unsigned NOT NULL,
	`follow_count` int unsigned NOT NULL DEFAULT 0,
	`follower_count` int unsigned NOT NULL DEFAULT 0,
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `vblog_user_follow_stat_user_id` PRIMARY KEY(`user_id`)
);
--> statement-breakpoint
ALTER TABLE `vblog_comment` ADD CONSTRAINT `fk_comment_post` FOREIGN KEY (`post_id`) REFERENCES `vblog_post`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `vblog_comment` ADD CONSTRAINT `fk_comment_user` FOREIGN KEY (`user_id`) REFERENCES `user_info`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `vblog_mention` ADD CONSTRAINT `fk_mention_post` FOREIGN KEY (`post_id`) REFERENCES `vblog_post`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `vblog_mention` ADD CONSTRAINT `fk_mention_comment` FOREIGN KEY (`comment_id`) REFERENCES `vblog_comment`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `vblog_mention` ADD CONSTRAINT `fk_mention_user` FOREIGN KEY (`user_id`) REFERENCES `user_info`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `vblog_post` ADD CONSTRAINT `fk_post_user` FOREIGN KEY (`user_id`) REFERENCES `user_info`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `vblog_post` ADD CONSTRAINT `fk_post_repost_of` FOREIGN KEY (`repost_of_id`) REFERENCES `vblog_post`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `vblog_post_image` ADD CONSTRAINT `fk_image_post` FOREIGN KEY (`post_id`) REFERENCES `vblog_post`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `vblog_post_like` ADD CONSTRAINT `fk_like_post` FOREIGN KEY (`post_id`) REFERENCES `vblog_post`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `vblog_post_like` ADD CONSTRAINT `fk_like_user` FOREIGN KEY (`user_id`) REFERENCES `user_info`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `vblog_post_topic` ADD CONSTRAINT `fk_post_topic_post` FOREIGN KEY (`post_id`) REFERENCES `vblog_post`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `vblog_post_topic` ADD CONSTRAINT `fk_post_topic_topic` FOREIGN KEY (`topic_id`) REFERENCES `vblog_topic`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `vblog_user_follow` ADD CONSTRAINT `fk_follow_follower` FOREIGN KEY (`follower_id`) REFERENCES `user_info`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `vblog_user_follow` ADD CONSTRAINT `fk_follow_followee` FOREIGN KEY (`followee_id`) REFERENCES `user_info`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `vblog_user_follow_stat` ADD CONSTRAINT `fk_follow_stat_user` FOREIGN KEY (`user_id`) REFERENCES `user_info`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_comment_post_created` ON `vblog_comment` (`post_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_comment_user` ON `vblog_comment` (`user_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_mention_user` ON `vblog_mention` (`user_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_mention_post` ON `vblog_mention` (`post_id`);--> statement-breakpoint
CREATE INDEX `idx_post_user_created` ON `vblog_post` (`user_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_post_created` ON `vblog_post` (`created_at`);--> statement-breakpoint
CREATE INDEX `idx_post_repost_of` ON `vblog_post` (`repost_of_id`);--> statement-breakpoint
CREATE INDEX `idx_image_post` ON `vblog_post_image` (`post_id`,`sort_order`);--> statement-breakpoint
CREATE INDEX `idx_like_user` ON `vblog_post_like` (`user_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_pt_topic` ON `vblog_post_topic` (`topic_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_follow_followee` ON `vblog_user_follow` (`followee_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_follow_follower` ON `vblog_user_follow` (`follower_id`,`created_at`);