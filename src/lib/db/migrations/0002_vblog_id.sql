-- 0002：user_info.vblog_id（D24，vblog 路由标识）。
-- 执行器 = scripts/migrate-0002-vblog-id.ts（幂等：ADD COLUMN nullable →
-- 回填存量随机串 → MODIFY NOT NULL → CREATE UNIQUE INDEX）。
-- 本文件为 canonical DDL 存档（与 schema.ts 对齐）；随机回填走脚本（SQL 不便生成 base64url）。

ALTER TABLE `user_info` ADD COLUMN `vblog_id` varchar(16) NULL;
--> statement-breakpoint
ALTER TABLE `user_info` MODIFY COLUMN `vblog_id` varchar(16) NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX `uk_vblog_id` ON `user_info` (`vblog_id`);