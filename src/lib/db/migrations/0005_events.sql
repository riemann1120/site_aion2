-- 0005：活动系统（活动 + 新闻两表）
--
-- event_activity  站内运营活动（捏脸大赛 / 升级攻略赛 / 时装秀 …）
--   status        varchar(16)  NOT NULL  内容生命周期：draft / published / archived
--   is_featured   tinyint(1)   NOT NULL  主推大卡（1 = 是）
--   sort_order    int          NOT NULL  排序权重（小的在前）
--   start_at/end_at datetime(3) NOT NULL 时间窗口（展示状态由时间派生）
--   submission_count int unsigned NOT NULL 投稿数（冗余计数，未来投稿功能维护）
--
-- event_news      官方新闻（公告 / 版本更新 / 赛事活动 / 社区动态）
--   is_pinned     tinyint(1)   NOT NULL  置顶
--   published_at  datetime(3)  NOT NULL  对外发布时间（列表倒序 + 日期展示口径）
--
-- 约定：时间列 = datetime(3) 北京墙钟（U2f）；分类枚举单源 = lib/events/constants.ts。
-- 字符集显式钉住 DEFAULT CHARACTER SET utf8mb4（与 scripts/deploy/2026-12-28/migrate.ts 及 vblog_* 建表口径一致，
-- 不随库默认排序规则漂移；MySQL 8 下排序规则为 utf8mb4_0900_ai_ci）。
-- 一次性迁移（表已存在会报错）；本地 / 线上各执行一次（线上请用幂等脚本 npm run migrate:events）。

CREATE TABLE `event_activity` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`slug` varchar(80) NOT NULL,
	`title` varchar(120) NOT NULL,
	`kicker` varchar(80) NOT NULL DEFAULT '',
	`category` varchar(24) NOT NULL DEFAULT 'creative',
	`summary` varchar(500) NOT NULL DEFAULT '',
	`description` text,
	`reward` varchar(255) NOT NULL DEFAULT '',
	`status` varchar(16) NOT NULL DEFAULT 'draft',
	`is_featured` tinyint unsigned NOT NULL DEFAULT 0,
	`sort_order` int NOT NULL DEFAULT 0,
	`start_at` datetime(3) NOT NULL,
	`end_at` datetime(3) NOT NULL,
	`cover_image` varchar(512) NOT NULL DEFAULT '',
	`cover_alt` varchar(160) NOT NULL DEFAULT '',
	`cta_label` varchar(32) NOT NULL DEFAULT '',
	`cta_href` varchar(512) NOT NULL DEFAULT '',
	`secondary_label` varchar(32) NOT NULL DEFAULT '',
	`secondary_href` varchar(512) NOT NULL DEFAULT '',
	`submission_count` int unsigned NOT NULL DEFAULT 0,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `event_activity_id` PRIMARY KEY(`id`),
	CONSTRAINT `uk_activity_slug` UNIQUE(`slug`)
) DEFAULT CHARACTER SET utf8mb4;
--> statement-breakpoint
CREATE TABLE `event_news` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`slug` varchar(120) NOT NULL,
	`title` varchar(160) NOT NULL,
	`category` varchar(24) NOT NULL DEFAULT 'announcement',
	`excerpt` varchar(400) NOT NULL DEFAULT '',
	`content` text,
	`cover_image` varchar(512) NOT NULL DEFAULT '',
	`cover_alt` varchar(160) NOT NULL DEFAULT '',
	`source` varchar(64) NOT NULL DEFAULT '',
	`source_url` varchar(512) NOT NULL DEFAULT '',
	`is_pinned` tinyint unsigned NOT NULL DEFAULT 0,
	`status` varchar(16) NOT NULL DEFAULT 'draft',
	`published_at` datetime(3) NOT NULL,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `event_news_id` PRIMARY KEY(`id`),
	CONSTRAINT `uk_news_slug` UNIQUE(`slug`)
) DEFAULT CHARACTER SET utf8mb4;
--> statement-breakpoint
CREATE INDEX `idx_activity_list` ON `event_activity` (`status`,`is_featured`,`sort_order`);
--> statement-breakpoint
CREATE INDEX `idx_activity_window` ON `event_activity` (`status`,`start_at`,`end_at`);
--> statement-breakpoint
CREATE INDEX `idx_news_list` ON `event_news` (`status`,`is_pinned`,`published_at`);
--> statement-breakpoint
CREATE INDEX `idx_news_category` ON `event_news` (`status`,`category`,`published_at`);
