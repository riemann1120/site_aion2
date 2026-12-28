-- 0006：后台系统（Admin）— 白名单 / 权限组 / 审核单 / 审计日志
--
-- admin_user             管理员白名单（引用 user_info.id；status active/disabled）
-- admin_group            权限组（is_system=1 = 超级管理员组：全权限、不可删改）
-- admin_group_member     组成员（group_id + user_id）
-- admin_group_permission 组权限（permission 单源 = src/lib/admin/permissions.ts）
-- admin_revision         审核单（新建/修改统一队列；payload = 提交时的全字段快照）
-- admin_audit_log        审计日志
--
-- 约定：时间列 = datetime(3) 北京墙钟（U2f）；DEFAULT CHARACTER SET utf8mb4；
--       target_id 为多态引用（activity/news/…），不建外键。
-- 一次性迁移（表已存在会报错）；本地 / 线上各执行一次（线上用幂等部署脚本）。

CREATE TABLE `admin_user` (
	`user_id` int unsigned NOT NULL,
	`title` varchar(64) NOT NULL DEFAULT '',
	`status` varchar(16) NOT NULL DEFAULT 'active',
	`granted_by` int unsigned,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `admin_user_pk` PRIMARY KEY(`user_id`),
	CONSTRAINT `fk_admin_user_user` FOREIGN KEY (`user_id`) REFERENCES `user_info`(`id`) ON DELETE CASCADE,
	KEY `idx_admin_user_status` (`status`)
) DEFAULT CHARACTER SET utf8mb4;
--> statement-breakpoint
CREATE TABLE `admin_group` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`name` varchar(64) NOT NULL,
	`description` varchar(255) NOT NULL DEFAULT '',
	`is_system` tinyint unsigned NOT NULL DEFAULT 0,
	`created_by` int unsigned,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `admin_group_pk` PRIMARY KEY(`id`),
	CONSTRAINT `uk_admin_group_name` UNIQUE(`name`)
) DEFAULT CHARACTER SET utf8mb4;
--> statement-breakpoint
CREATE TABLE `admin_group_member` (
	`group_id` int unsigned NOT NULL,
	`user_id` int unsigned NOT NULL,
	`added_by` int unsigned,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `admin_group_member_pk` PRIMARY KEY(`group_id`,`user_id`),
	KEY `idx_agm_user` (`user_id`),
	CONSTRAINT `fk_agm_group` FOREIGN KEY (`group_id`) REFERENCES `admin_group`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_agm_user` FOREIGN KEY (`user_id`) REFERENCES `admin_user`(`user_id`) ON DELETE CASCADE
) DEFAULT CHARACTER SET utf8mb4;
--> statement-breakpoint
CREATE TABLE `admin_group_permission` (
	`group_id` int unsigned NOT NULL,
	`permission` varchar(64) NOT NULL,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `admin_group_permission_pk` PRIMARY KEY(`group_id`,`permission`),
	CONSTRAINT `fk_agp_group` FOREIGN KEY (`group_id`) REFERENCES `admin_group`(`id`) ON DELETE CASCADE
) DEFAULT CHARACTER SET utf8mb4;
--> statement-breakpoint
CREATE TABLE `admin_revision` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`target_type` varchar(24) NOT NULL,
	`target_id` int unsigned NOT NULL,
	`action` varchar(16) NOT NULL DEFAULT 'update',
	`payload` json NOT NULL,
	`base_updated_at` datetime(3),
	`status` varchar(16) NOT NULL DEFAULT 'pending',
	`submitted_by` int unsigned NOT NULL,
	`submitted_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`reviewed_by` int unsigned,
	`reviewed_at` datetime(3),
	`review_note` varchar(500) NOT NULL DEFAULT '',
	`applied_at` datetime(3),
	CONSTRAINT `admin_revision_pk` PRIMARY KEY(`id`),
	KEY `idx_revision_queue` (`status`,`target_type`,`submitted_at`),
	KEY `idx_revision_target` (`target_type`,`target_id`,`status`)
) DEFAULT CHARACTER SET utf8mb4;
--> statement-breakpoint
CREATE TABLE `admin_audit_log` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`actor_id` int unsigned NOT NULL,
	`action` varchar(48) NOT NULL,
	`target_type` varchar(24) NOT NULL DEFAULT '',
	`target_id` int unsigned,
	`summary` varchar(255) NOT NULL DEFAULT '',
	`detail` json,
	`ip` varchar(45),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `admin_audit_log_pk` PRIMARY KEY(`id`),
	KEY `idx_audit_actor` (`actor_id`,`created_at`),
	KEY `idx_audit_target` (`target_type`,`target_id`)
) DEFAULT CHARACTER SET utf8mb4;
--> statement-breakpoint
INSERT INTO `admin_group` (`id`, `name`, `description`, `is_system`) VALUES
	(1, '超级管理员', '拥有全部权限（含后续新增权限），不可删除或修改', 1),
	(2, '内容编辑', '创建与编辑活动 / 新闻，保存草稿并提交审核', 0),
	(3, '审核员', '审核待上线内容，通过或驳回', 0);
--> statement-breakpoint
INSERT INTO `admin_group_permission` (`group_id`, `permission`) VALUES
	(2, 'admin.access'),
	(2, 'events.view'),
	(2, 'events.edit'),
	(3, 'admin.access'),
	(3, 'events.view'),
	(3, 'events.review');
