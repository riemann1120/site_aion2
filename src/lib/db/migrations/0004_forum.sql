-- 0004：微博 → 论坛（结构改造）
--
-- vblog_post 加列：
--   title              varchar(120) NOT NULL     标题（旧帖回填正文前 60 字）
--   category           varchar(24) NOT NULL      分类（6 个固定枚举，默认 general）
--   last_reply_at      datetime(3) NOT NULL      最后回复时间（列表排序；无回复 = created_at）
--   last_reply_user_id int unsigned NULL         最后回复人（FK user_info SET NULL）
--   is_pinned          tinyint unsigned NOT NULL 置顶
--   is_locked          tinyint unsigned NOT NULL 锁定
--
-- vblog_comment 加列：
--   floor              int unsigned NOT NULL     楼层号（1 起；旧评论按帖内时间序回填）
--   UNIQUE uk_comment_post_floor (post_id, floor)
--
-- 幂等性：一次性迁移（列已存在会报错）；本地/线上各执行一次。

ALTER TABLE `vblog_post`
  ADD COLUMN `title` varchar(120) NOT NULL DEFAULT '' AFTER `user_id`,
  ADD COLUMN `category` varchar(24) NOT NULL DEFAULT 'general' AFTER `title`,
  ADD COLUMN `last_reply_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) AFTER `image_count`,
  ADD COLUMN `last_reply_user_id` int unsigned NULL AFTER `last_reply_at`,
  ADD COLUMN `is_pinned` tinyint unsigned NOT NULL DEFAULT 0 AFTER `last_reply_user_id`,
  ADD COLUMN `is_locked` tinyint unsigned NOT NULL DEFAULT 0 AFTER `is_pinned`;
--> statement-breakpoint
UPDATE `vblog_post`
SET `title` = LEFT(TRIM(REPLACE(REPLACE(`content`, '\r', ' '), '\n', ' ')), 60)
WHERE `title` = '';
--> statement-breakpoint
UPDATE `vblog_post` SET `title` = '无标题' WHERE TRIM(`title`) = '';
--> statement-breakpoint
UPDATE `vblog_post` p
SET p.`last_reply_at` = COALESCE(
  (
    SELECT MAX(c.`created_at`)
    FROM `vblog_comment` c
    WHERE c.`post_id` = p.`id` AND c.`deleted_at` IS NULL
  ),
  p.`created_at`
);
--> statement-breakpoint
UPDATE `vblog_post` p
SET p.`last_reply_user_id` = (
  SELECT c.`user_id`
  FROM `vblog_comment` c
  WHERE c.`post_id` = p.`id` AND c.`deleted_at` IS NULL
  ORDER BY c.`created_at` DESC, c.`id` DESC
  LIMIT 1
);
--> statement-breakpoint
ALTER TABLE `vblog_post`
  MODIFY COLUMN `title` varchar(120) NOT NULL,
  ADD INDEX `idx_post_list` (`is_pinned`, `last_reply_at`),
  ADD INDEX `idx_post_category` (`category`, `last_reply_at`),
  ADD INDEX `idx_post_last_reply_user` (`last_reply_user_id`),
  ADD CONSTRAINT `fk_post_last_reply_user` FOREIGN KEY (`last_reply_user_id`) REFERENCES `user_info`(`id`) ON DELETE SET NULL;
--> statement-breakpoint
ALTER TABLE `vblog_comment`
  ADD COLUMN `floor` int unsigned NOT NULL DEFAULT 0 AFTER `post_id`;
--> statement-breakpoint
CREATE TEMPORARY TABLE `tmp_comment_floor` AS
SELECT `id`, ROW_NUMBER() OVER (PARTITION BY `post_id` ORDER BY `created_at` ASC, `id` ASC) AS `rn`
FROM `vblog_comment`;
--> statement-breakpoint
UPDATE `vblog_comment` c
JOIN `tmp_comment_floor` t ON t.`id` = c.`id`
SET c.`floor` = t.`rn`;
--> statement-breakpoint
DROP TEMPORARY TABLE `tmp_comment_floor`;
--> statement-breakpoint
ALTER TABLE `vblog_comment`
  MODIFY COLUMN `floor` int unsigned NOT NULL,
  ADD UNIQUE INDEX `uk_comment_post_floor` (`post_id`, `floor`);
