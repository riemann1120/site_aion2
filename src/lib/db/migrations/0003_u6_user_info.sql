-- 0003：user_info.security_email + avatar_key（U6 用户中心）。
-- 执行器 = scripts/migrate-0003-u6.ts（幂等：列存在即跳过）。
-- security_email varchar(320) NULL（安全邮箱，账号找回；RFC 邮箱上限）。
-- avatar_key varchar(255) NULL（头像 dataURL；extra.avatar 同源冗余列）。
-- 无回填、无索引（两列均可空可重复）。

ALTER TABLE `user_info` ADD COLUMN `security_email` varchar(320) NULL;
--> statement-breakpoint
ALTER TABLE `user_info` ADD COLUMN `avatar_key` varchar(255) NULL;
