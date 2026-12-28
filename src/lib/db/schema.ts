/**
 * 用户系统数据模型（四表）
 *
 *   auth_credential  — 统一凭据表（user_key 字段统一处理邮箱/手机/OAuth）
 *   user_info        — 用户信息表（一对一绑定到 auth_credential）
 *   user_login_log   — 登录日志（U2f：成功登录；注册即登录也记一条）
 *   user_logout_log  — 登出日志（U2f：session_key 可能缺失，仅参考）
 *
 * 字段说明：
 *   auth_credential.user_key — 统一登录标识，三种格式：
 *       邮箱: 'name@example.com'
 *       手机: '+861****8000'（国际区号+号码，以 + 开头）
 *       OAuth: '{provider}:{oid}' 如 'gameda:123456'
 *
 * 时间约定（U2f）：
 *   全部时间列 = datetime(3)，存的字面量 = UTC+8（北京）墙钟，与服务器/客户端时区无关。
 *   应用侧 Date = 「伪 UTC」表示（Date 的 UTC 部分 = 北京墙钟），见 lib/db/time.ts。
 *
 * 遵循 plan.md 最终决策。
 */

import { sql } from "drizzle-orm";
import {
  mysqlTable,
  int,
  varchar,
  datetime,
  json,
  foreignKey,
  index,
  unique,
} from "drizzle-orm/mysql-core";

/* ── 常量 ─────────────────────────────────────────────────── */

export const USER_ROLES = ["user", "admin"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const USER_STATUSES = ["active", "banned"] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

/** 日志来源 — 目前一律 web；预留 ios / android / 小程序 */
export const LOG_SOURCES = ["web"] as const;
export type LogSource = (typeof LOG_SOURCES)[number];

/* ── 表定义 ───────────────────────────────────────────────── */

/**
 * 统一凭据表 — 注册/登录的核心操作表。
 * 所有载体（邮箱/手机/OAuth）统一走 user_key 字段。
 */
export const authCredential = mysqlTable(
  "auth_credential",
  {
    /** 内部主键 */
    id: int("id", { unsigned: true }).autoincrement().primaryKey(),

    /** 统一登录标识 */
    userKey: varchar("user_key", { length: 255 }).notNull().unique(),

    /** 载体类型 */
    userType: varchar("user_type", { length: 16 }).notNull(),

    /** 第三方平台（仅 user_type='oauth' 时填写） */
    provider: varchar("provider", { length: 64 }),

    /** 密码哈希（argon2id PHC 编码串；OAuth 用户为 NULL） */
    passwordHash: varchar("password_hash", { length: 255 }),

    /** 登录次数 */
    loginCount: int("login_count", { unsigned: true }).default(0).notNull(),

    /** 最后登录时间（UTC+8 墙钟；登录成功时更新） */
    lastLoginAt: datetime("last_login_at", { fsp: 3 }),

    /** 账号状态（控制登录） */
    status: varchar("status", { length: 16 })
      .default("active")
      .notNull(),

    /** 创建时间（UTC+8 墙钟；动态默认，修复旧冻结字面量） */
    createdAt: datetime("created_at", { fsp: 3 })
      .default(sql`CURRENT_TIMESTAMP(3)`)
      .notNull(),
  },
  (t) => [
    /** 登录查找索引 */
    index("uk_user_key").on(t.userKey),
  ],
);

/**
 * 用户信息表 — 纯用户属性。
 * 一对一绑定到 auth_credential。
 */
export const userInfo = mysqlTable(
  "user_info",
  {
    /** 内部主键 */
    id: int("id", { unsigned: true }).autoincrement().primaryKey(),

    /** 外键 → auth_credential.id */
    authId: int("auth_id", { unsigned: true }).notNull(),

    /** 显示名（前端展示用） */
    username: varchar("username", { length: 128 }).notNull(),

    /** vblog 路由标识（不透明随机串，base64url 8 字节；注册生成，永久不可变；D24） */
    vblogId: varchar("vblog_id", { length: 16 }).notNull(),

    /** U6：安全邮箱（账号找回；可空；varchar(320) = 邮箱 RFC 上限） */
    securityEmail: varchar("security_email", { length: 320 }),

    /** U6：头像 dataURL（extra.avatar 同源；weibo hydrate 读 extra.avatar） */
    avatarKey: varchar("avatar_key", { length: 255 }),

    /** 状态：active / banned（站内行为封禁，不影响登录） */
    status: varchar("status", { length: 16 })
      .default("active")
      .notNull(),

    /** 角色：user / admin */
    role: varchar("role", { length: 16 }).default("user").notNull(),

    /** 注册时客户端（浏览器）信息 — 原始 user-agent，截断 512（U2f） */
    clientInfo: varchar("client_info", { length: 512 }),

    /** 注册时 IP（U2f；本地直连无代理头时可为 NULL） */
    registerIp: varchar("register_ip", { length: 45 }),

    /** 扩展属性 JSON（头像、签名、语言偏好等） */
    extra: json("extra"),

    /** 注册时间（UTC+8 墙钟；动态默认） */
    createdAt: datetime("created_at", { fsp: 3 })
      .default(sql`CURRENT_TIMESTAMP(3)`)
      .notNull(),
  },
  (t) => [
    /** 一对一约束 */
    index("uk_auth_id").on(t.authId),
    /** vblog 路由标识唯一（D24） */
    unique("uk_vblog_id").on(t.vblogId),
    /** 外键约束 */
    foreignKey({
      name: "fk_user_info_auth",
      columns: [t.authId],
      foreignColumns: [authCredential.id],
    }).onDelete("cascade"),
  ],
);

/**
 * 登录日志表（U2f）— 只记成功登录（注册即登录也记）。
 * session_key = redis 会话 sid（base64url，43 字符）。
 */
export const userLoginLog = mysqlTable(
  "user_login_log",
  {
    /** 内部主键 */
    id: int("id", { unsigned: true }).autoincrement().primaryKey(),

    /** 用户 → user_info.id（级联删除） */
    userId: int("user_id", { unsigned: true }).notNull(),

    /** 会话 key（sid） */
    sessionKey: varchar("session_key", { length: 64 }).notNull(),

    /** 客户端 IP（IPv6 上限 45；无代理头时 NULL） */
    ip: varchar("ip", { length: 45 }),

    /** 客户端（浏览器）信息 — 原始 user-agent，截断 512 */
    userAgent: varchar("user_agent", { length: 512 }),

    /** 来源 — 目前一律 web */
    source: varchar("source", { length: 16 }).default("web").notNull(),

    /** 记录时间（UTC+8 墙钟） */
    createdAt: datetime("created_at", { fsp: 3 })
      .default(sql`CURRENT_TIMESTAMP(3)`)
      .notNull(),
  },
  (t) => [
    /** 某用户登录史 */
    index("idx_login_log_user_created").on(t.userId, t.createdAt),
    /** 按时间扫描 */
    index("idx_login_log_created").on(t.createdAt),
    /** 外键约束 */
    foreignKey({
      name: "fk_login_log_user",
      columns: [t.userId],
      foreignColumns: [userInfo.id],
    }).onDelete("cascade"),
  ],
);

/**
 * 登出日志表（U2f）— session_key 可能缺失 / 不精确，仅参考。
 */
export const userLogoutLog = mysqlTable(
  "user_logout_log",
  {
    /** 内部主键 */
    id: int("id", { unsigned: true }).autoincrement().primaryKey(),

    /** 用户 → user_info.id（级联删除） */
    userId: int("user_id", { unsigned: true }).notNull(),

    /** 会话 key（sid）— 可能缺失 */
    sessionKey: varchar("session_key", { length: 64 }),

    /** 客户端 IP */
    ip: varchar("ip", { length: 45 }),

    /** 客户端（浏览器）信息 — 原始 user-agent，截断 512 */
    userAgent: varchar("user_agent", { length: 512 }),

    /** 来源 — 目前一律 web */
    source: varchar("source", { length: 16 }).default("web").notNull(),

    /** 记录时间（UTC+8 墙钟） */
    createdAt: datetime("created_at", { fsp: 3 })
      .default(sql`CURRENT_TIMESTAMP(3)`)
      .notNull(),
  },
  (t) => [
    /** 某用户登出史 */
    index("idx_logout_log_user_created").on(t.userId, t.createdAt),
    /** 外键约束 */
    foreignKey({
      name: "fk_logout_log_user",
      columns: [t.userId],
      foreignColumns: [userInfo.id],
    }).onDelete("cascade"),
  ],
);

/* ── 类型导出 ─────────────────────────────────────────────── */

export type DbAuthCredential = typeof authCredential.$inferSelect;
export type NewDbAuthCredential = typeof authCredential.$inferInsert;

export type DbUser = typeof userInfo.$inferSelect;
export type NewDbUser = typeof userInfo.$inferInsert;

export type DbUserLoginLog = typeof userLoginLog.$inferSelect;
export type NewDbUserLoginLog = typeof userLoginLog.$inferInsert;

export type DbUserLogoutLog = typeof userLogoutLog.$inferSelect;
export type NewDbUserLogoutLog = typeof userLogoutLog.$inferInsert;

/** 会话用户（返回给客户端的最小身份摘要） */
export interface SessionUser {
  id: number;
  username: string;
  /** vblog 路由标识（D24）：/u/<vblogId> 用。 */
  vblogId: string;
  role: UserRole;
  status: UserStatus;
  /** U6：头像 dataURL（extra.avatar；null = 首字母圆徽兜底）。 */
  avatar: string | null;
  /** U6：安全邮箱（账号找回；可空）。 */
  securityEmail: string | null;
}

/* ══════════════════════════════════════════════════════════════
 * 微博系统数据模型（九表，vblog_system.md §四）
 *
 *   vblog_post             — 微博主表（原创 + 转发，同表自引用 repost_of_id，D7）
 *   vblog_post_image       — 微博配图（≤4，测试期上限）
 *   vblog_comment          — 评论（一级；reply_to_id 楼中楼预留）
 *   vblog_post_like        — 点赞（UNIQUE post_id + user_id）
 *   vblog_user_follow      — 关注关系（UNIQUE follower_id + followee_id）
 *   vblog_user_follow_stat — 关注计数（user_id PK；Q2 新表不动 user_info）
 *   vblog_mention          — @提及解析（post_id / comment_id 二选一）
 *   vblog_topic            — 话题词表（name/slug UNIQUE）
 *   vblog_post_topic       — 微博-话题关联（N:M）
 *
 * 约定（同用户系统四表）：
 *   - id = int unsigned autoincrement；时间列 = datetime(3) UTC+8 墙钟；
 *   - FK：vblog_*（post/comment/like/follow/image）→ user_info.id CASCADE；
 *     vblog_comment/like/image/mention → vblog_post.id CASCADE（S10）；
 *   - 冗余计数列（repost/comment/like_count，D5）由 DAL 写路径维护；
 *   - visibility ∈ {public, private}（Q3；MVP 全 public，列先备）；
 *   - 软删 = deleted_at（NULL = 未删；S3 列表过滤 IS NULL）。
 * ══════════════════════════════════════════════════════════════ */

import { bigint, primaryKey, text, tinyint } from "drizzle-orm/mysql-core";

/** 帖子可见性（Q3；MVP 全 public，列先备） */
export const POST_VISIBILITIES = ["public", "private"] as const;
export type PostVisibility = (typeof POST_VISIBILITIES)[number];

/**
 * 微博主表（核心）。原创 + 转发同表（D7：repost_of_id 自引用指向原博）。
 * content ≤200 字（应用层校验，POST_MAX_CHARS）；image_count 0–4（避免 join）；
 * deleted_at 软删（S3）；三冗余计数（D5，DAL 写路径维护）。
 */
export const vblogPost = mysqlTable(
  "vblog_post",
  {
    /** 内部主键 */
    id: int("id", { unsigned: true }).autoincrement().primaryKey(),

    /** 作者 → user_info.id（级联删除，S10） */
    userId: int("user_id", { unsigned: true }).notNull(),

    /** 标题（论坛主题必填，应用层 2–80 字；旧帖迁移回填正文前 60 字） */
    title: varchar("title", { length: 120 }).notNull(),

    /** 分类（6 个固定枚举：general/guide/qa/team/trade/chat；见 constants.CATEGORIES） */
    category: varchar("category", { length: 24 }).default("general").notNull(),

    /** 正文（≤2000，POST_MAX_CHARS；前端按上限截断/计数） */
    content: text("content").notNull(),

    /** 可见性（Q3：public/private；MVP 全 public，列先备） */
    visibility: varchar("visibility", { length: 16 })
      .default("public")
      .notNull(),

    /** 转发目标 → vblog_post.id（自引用；NULL = 原创，D7） */
    repostOfId: int("repost_of_id", { unsigned: true }),

    /* ── 冗余计数（D5；DAL 写路径维护，S8） ── */
    repostCount: int("repost_count", { unsigned: true }).default(0).notNull(),
    commentCount: int("comment_count", { unsigned: true }).default(0).notNull(),
    likeCount: int("like_count", { unsigned: true }).default(0).notNull(),

    /** 配图数（0–4，测试期上限；快速判断有无图，避免 join） */
    imageCount: tinyint("image_count", { unsigned: true }).default(0).notNull(),

    /** 最后回复时间（列表排序用；发帖时 = created_at，评论时更新） */
    lastReplyAt: datetime("last_reply_at", { fsp: 3 })
      .default(sql`CURRENT_TIMESTAMP(3)`)
      .notNull(),

    /** 最后回复人 → user_info.id（NULL = 暂无回复；用户删除 → SET NULL） */
    lastReplyUserId: int("last_reply_user_id", { unsigned: true }),

    /** 置顶（管理员用；列表置顶优先） */
    isPinned: tinyint("is_pinned", { unsigned: true }).default(0).notNull(),

    /** 锁定（预留：锁定后不可回复；本期只存列） */
    isLocked: tinyint("is_locked", { unsigned: true }).default(0).notNull(),

    /** 软删时间（NULL = 未删；S3 列表过滤 deleted_at IS NULL；F11） */
    deletedAt: datetime("deleted_at", { fsp: 3 }),

    /** 发帖时间（UTC+8 墙钟；动态默认） */
    createdAt: datetime("created_at", { fsp: 3 })
      .default(sql`CURRENT_TIMESTAMP(3)`)
      .notNull(),

    /** 更新时间（UTC+8 墙钟；动态默认） */
    updatedAt: datetime("updated_at", { fsp: 3 })
      .default(sql`CURRENT_TIMESTAMP(3)`)
      .notNull(),
  },
  (t) => [
    /** 个人主页 / feed（user_id + 时间） */
    index("idx_post_user_created").on(t.userId, t.createdAt),
    /** 全局 feed（热门/最新；id 单调 ≈ created_at 单调，Q2 游标可走此索引） */
    index("idx_post_created").on(t.createdAt),
    /** 转发列表（转发某原博的转发行） */
    index("idx_post_repost_of").on(t.repostOfId),
    /** 论坛列表排序（置顶 + 最后回复） */
    index("idx_post_list").on(t.isPinned, t.lastReplyAt),
    /** 论坛分类筛选 + 排序 */
    index("idx_post_category").on(t.category, t.lastReplyAt),
    /** 最后回复人 */
    index("idx_post_last_reply_user").on(t.lastReplyUserId),
    /** 外键：作者 */
    foreignKey({
      name: "fk_post_user",
      columns: [t.userId],
      foreignColumns: [userInfo.id],
    }).onDelete("cascade"),
    /** 外键：最后回复人（用户删除 → SET NULL） */
    foreignKey({
      name: "fk_post_last_reply_user",
      columns: [t.lastReplyUserId],
      foreignColumns: [userInfo.id],
    }).onDelete("set null"),
    /** 外键：转发目标（自引用，D7） */
    foreignKey({
      name: "fk_post_repost_of",
      columns: [t.repostOfId],
      foreignColumns: [t.id],
    }).onDelete("cascade"),
  ],
);

/**
 * 微博配图（≤4，测试期上限；sort_order 0–3）。
 */
export const vblogPostImage = mysqlTable(
  "vblog_post_image",
  {
    /** 内部主键 */
    id: int("id", { unsigned: true }).autoincrement().primaryKey(),

    /** 主博 → vblog_post.id（级联删除，S10） */
    postId: int("post_id", { unsigned: true }).notNull(),

    /** 图片 URL（本地路径或 OSS URL） */
    url: varchar("url", { length: 512 }).notNull(),

    /** 缩略图 URL（可选；MVP = url） */
    thumbUrl: varchar("thumb_url", { length: 512 }),

    /** 排序（0–3，测试期 4 图上限） */
    sortOrder: tinyint("sort_order", { unsigned: true }).default(0).notNull(),

    /** 原图宽（可选） */
    width: int("width", { unsigned: true }),

    /** 原图高（可选） */
    height: int("height", { unsigned: true }),

    /** 上传时间（UTC+8 墙钟；动态默认） */
    createdAt: datetime("created_at", { fsp: 3 })
      .default(sql`CURRENT_TIMESTAMP(3)`)
      .notNull(),
  },
  (t) => [
    /** 某主博的配图 */
    index("idx_image_post").on(t.postId, t.sortOrder),
    /** 外键：主博 */
    foreignKey({
      name: "fk_image_post",
      columns: [t.postId],
      foreignColumns: [vblogPost.id],
    }).onDelete("cascade"),
  ],
);

/**
 * 评论（一级，D6；reply_to_id 楼中楼预留，MVP NULL）。
 * content ≤1000 字（varchar(1000)）；like_count 冗余；deleted_at 软删。
 */
export const vblogComment = mysqlTable(
  "vblog_comment",
  {
    /** 内部主键 */
    id: int("id", { unsigned: true }).autoincrement().primaryKey(),

    /** 主博 → vblog_post.id（级联删除，S10） */
    postId: int("post_id", { unsigned: true }).notNull(),

    /** 楼层号（1 起；同帖内唯一；事务内按 comment_count+1 分配） */
    floor: int("floor", { unsigned: true }).notNull(),

    /** 评论者 → user_info.id（级联删除，S10） */
    userId: int("user_id", { unsigned: true }).notNull(),

    /** 正文（≤1000，varchar） */
    content: varchar("content", { length: 1000 }).notNull(),

    /** 楼中楼预留 → vblog_comment.id（MVP NULL；自引用） */
    replyToId: int("reply_to_id", { unsigned: true }),

    /** 点赞数（冗余计数，D5） */
    likeCount: int("like_count", { unsigned: true }).default(0).notNull(),

    /** 软删时间（NULL = 未删；S3） */
    deletedAt: datetime("deleted_at", { fsp: 3 }),

    /** 评论时间（UTC+8 墙钟；动态默认） */
    createdAt: datetime("created_at", { fsp: 3 })
      .default(sql`CURRENT_TIMESTAMP(3)`)
      .notNull(),
  },
  (t) => [
    /** 某主博的评论（feed 详情页） */
    index("idx_comment_post_created").on(t.postId, t.createdAt),
    /** 楼层号同帖唯一 */
    unique("uk_comment_post_floor").on(t.postId, t.floor),
    /** 某用户的评论史 */
    index("idx_comment_user").on(t.userId, t.createdAt),
    /** 外键：主博 */
    foreignKey({
      name: "fk_comment_post",
      columns: [t.postId],
      foreignColumns: [vblogPost.id],
    }).onDelete("cascade"),
    /** 外键：评论者 */
    foreignKey({
      name: "fk_comment_user",
      columns: [t.userId],
      foreignColumns: [userInfo.id],
    }).onDelete("cascade"),
  ],
);

/**
 * 点赞（post_id + user_id；UNIQUE uk_like 去重）。
 */
export const vblogPostLike = mysqlTable(
  "vblog_post_like",
  {
    /** 内部主键 */
    id: int("id", { unsigned: true }).autoincrement().primaryKey(),

    /** 主博 → vblog_post.id（级联删除，S10） */
    postId: int("post_id", { unsigned: true }).notNull(),

    /** 点赞者 → user_info.id（级联删除，S10） */
    userId: int("user_id", { unsigned: true }).notNull(),

    /** 点赞时间（UTC+8 墙钟；动态默认） */
    createdAt: datetime("created_at", { fsp: 3 })
      .default(sql`CURRENT_TIMESTAMP(3)`)
      .notNull(),
  },
  (t) => [
    /** 防重复点赞 */
    unique("uk_like").on(t.postId, t.userId),
    /** 「我赞过的」 */
    index("idx_like_user").on(t.userId, t.createdAt),
    /** 外键：主博 */
    foreignKey({
      name: "fk_like_post",
      columns: [t.postId],
      foreignColumns: [vblogPost.id],
    }).onDelete("cascade"),
    /** 外键：点赞者 */
    foreignKey({
      name: "fk_like_user",
      columns: [t.userId],
      foreignColumns: [userInfo.id],
    }).onDelete("cascade"),
  ],
);

/**
 * 关注关系（单向；UNIQUE uk_follow 去重）。
 */
export const vblogUserFollow = mysqlTable(
  "vblog_user_follow",
  {
    /** 内部主键 */
    id: int("id", { unsigned: true }).autoincrement().primaryKey(),

    /** 关注者 → user_info.id（级联删除，S10） */
    followerId: int("follower_id", { unsigned: true }).notNull(),

    /** 被关注者 → user_info.id（级联删除，S10） */
    followeeId: int("followee_id", { unsigned: true }).notNull(),

    /** 关注时间（UTC+8 墙钟；动态默认） */
    createdAt: datetime("created_at", { fsp: 3 })
      .default(sql`CURRENT_TIMESTAMP(3)`)
      .notNull(),
  },
  (t) => [
    /** 防重复关注 */
    unique("uk_follow").on(t.followerId, t.followeeId),
    /** 粉丝列表 */
    index("idx_follow_followee").on(t.followeeId, t.createdAt),
    /** 关注列表 */
    index("idx_follow_follower").on(t.followerId, t.createdAt),
    /** 外键：关注者 */
    foreignKey({
      name: "fk_follow_follower",
      columns: [t.followerId],
      foreignColumns: [userInfo.id],
    }).onDelete("cascade"),
    /** 外键：被关注者 */
    foreignKey({
      name: "fk_follow_followee",
      columns: [t.followeeId],
      foreignColumns: [userInfo.id],
    }).onDelete("cascade"),
  ],
);

/**
 * 关注计数（Q2：新表，不动 user_info）。
 * user_id = PK（1:1）；DAL toggleFollow 事务内 INSERT ... ON DUPLICATE KEY UPDATE。
 */
export const vblogUserFollowStat = mysqlTable(
  "vblog_user_follow_stat",
  {
    /** 用户 → user_info.id（PK，1:1；级联删除，S10） */
    userId: int("user_id", { unsigned: true }).primaryKey(),

    /** 关注数（我关注的人） */
    followCount: int("follow_count", { unsigned: true }).default(0).notNull(),

    /** 粉丝数（关注我的人） */
    followerCount: int("follower_count", { unsigned: true })
      .default(0)
      .notNull(),

    /** 更新时间（UTC+8 墙钟；动态默认） */
    updatedAt: datetime("updated_at", { fsp: 3 })
      .default(sql`CURRENT_TIMESTAMP(3)`)
      .notNull(),
  },
  (t) => [
    /** 外键：用户 */
    foreignKey({
      name: "fk_follow_stat_user",
      columns: [t.userId],
      foreignColumns: [userInfo.id],
    }).onDelete("cascade"),
  ],
);

/**
 * @提及（D8：存储时解析；post_id / comment_id 二选一）。
 * user_id = 被提及者；兼做 V3 通知源。
 */
export const vblogMention = mysqlTable(
  "vblog_mention",
  {
    /** 内部主键 */
    id: int("id", { unsigned: true }).autoincrement().primaryKey(),

    /** 提及所在主博 → vblog_post.id（级联删除，S10；评论提及时 NULL） */
    postId: int("post_id", { unsigned: true }),

    /** 提及所在评论 → vblog_comment.id（级联删除，S10；MVP 可选） */
    commentId: int("comment_id", { unsigned: true }),

    /** 被提及者 → user_info.id（级联删除，S10） */
    userId: int("user_id", { unsigned: true }).notNull(),

    /** 提及时间（UTC+8 墙钟；动态默认） */
    createdAt: datetime("created_at", { fsp: 3 })
      .default(sql`CURRENT_TIMESTAMP(3)`)
      .notNull(),
  },
  (t) => [
    /** 「我的提及」（V3 通知） */
    index("idx_mention_user").on(t.userId, t.createdAt),
    /** 某主博的提及 */
    index("idx_mention_post").on(t.postId),
    /** 外键：主博 */
    foreignKey({
      name: "fk_mention_post",
      columns: [t.postId],
      foreignColumns: [vblogPost.id],
    }).onDelete("cascade"),
    /** 外键：评论 */
    foreignKey({
      name: "fk_mention_comment",
      columns: [t.commentId],
      foreignColumns: [vblogComment.id],
    }).onDelete("cascade"),
    /** 外键：被提及者 */
    foreignKey({
      name: "fk_mention_user",
      columns: [t.userId],
      foreignColumns: [userInfo.id],
    }).onDelete("cascade"),
  ],
);

/**
 * 话题词表（F10；name '#词'（含两侧 #）UNIQUE；slug = encodeURIComponent(name) UNIQUE）。
 */
export const vblogTopic = mysqlTable(
  "vblog_topic",
  {
    /** 内部主键 */
    id: int("id", { unsigned: true }).autoincrement().primaryKey(),

    /** '#词'（含两侧 #；UNIQUE） */
    name: varchar("name", { length: 64 }).notNull(),

    /** encodeURIComponent(name)（UNIQUE） */
    slug: varchar("slug", { length: 128 }).notNull(),

    /** 话题帖数（冗余计数，D5；DAL 写路径维护） */
    postCount: int("post_count", { unsigned: true }).default(0).notNull(),

    /** 创建时间（UTC+8 墙钟；动态默认） */
    createdAt: datetime("created_at", { fsp: 3 })
      .default(sql`CURRENT_TIMESTAMP(3)`)
      .notNull(),
  },
  (t) => [
    /** name 唯一 */
    unique("uk_topic_name").on(t.name),
    /** slug 唯一 */
    unique("uk_topic_slug").on(t.slug),
  ],
);

/**
 * 微博-话题关联（N:M；UNIQUE uk_post_topic 去重）。
 */
export const vblogPostTopic = mysqlTable(
  "vblog_post_topic",
  {
    /** 内部主键 */
    id: int("id", { unsigned: true }).autoincrement().primaryKey(),

    /** 帖子 → vblog_post.id（级联删除，S10） */
    postId: int("post_id", { unsigned: true }).notNull(),

    /** 话题 → vblog_topic.id（级联删除，S10） */
    topicId: int("topic_id", { unsigned: true }).notNull(),

    /** 关联时间（UTC+8 墙钟；动态默认） */
    createdAt: datetime("created_at", { fsp: 3 })
      .default(sql`CURRENT_TIMESTAMP(3)`)
      .notNull(),
  },
  (t) => [
    /** 防重复关联 */
    unique("uk_post_topic").on(t.postId, t.topicId),
    /** 某话题的帖子列表 */
    index("idx_pt_topic").on(t.topicId, t.createdAt),
    /** 外键：帖子 */
    foreignKey({
      name: "fk_post_topic_post",
      columns: [t.postId],
      foreignColumns: [vblogPost.id],
    }).onDelete("cascade"),
    /** 外键：话题 */
    foreignKey({
      name: "fk_post_topic_topic",
      columns: [t.topicId],
      foreignColumns: [vblogTopic.id],
    }).onDelete("cascade"),
  ],
);

/* ── 微博系统类型导出 ─────────────────────────────────────── */

export type DbVblogPost = typeof vblogPost.$inferSelect;
export type NewDbVblogPost = typeof vblogPost.$inferInsert;

export type DbVblogPostImage = typeof vblogPostImage.$inferSelect;
export type NewDbVblogPostImage = typeof vblogPostImage.$inferInsert;

export type DbVblogComment = typeof vblogComment.$inferSelect;
export type NewDbVblogComment = typeof vblogComment.$inferInsert;

export type DbVblogPostLike = typeof vblogPostLike.$inferSelect;
export type NewDbVblogPostLike = typeof vblogPostLike.$inferInsert;

export type DbVblogUserFollow = typeof vblogUserFollow.$inferSelect;
export type NewDbVblogUserFollow = typeof vblogUserFollow.$inferInsert;

export type DbVblogUserFollowStat = typeof vblogUserFollowStat.$inferSelect;
export type NewDbVblogUserFollowStat = typeof vblogUserFollowStat.$inferInsert;

export type DbVblogMention = typeof vblogMention.$inferSelect;
export type NewDbVblogMention = typeof vblogMention.$inferInsert;

export type DbVblogTopic = typeof vblogTopic.$inferSelect;
export type NewDbVblogTopic = typeof vblogTopic.$inferInsert;

export type DbVblogPostTopic = typeof vblogPostTopic.$inferSelect;
export type NewDbVblogPostTopic = typeof vblogPostTopic.$inferInsert;

/* ══════════════════════════════════════════════════════════════
 * 活动系统数据模型（两表，events_system.md §三）
 *
 *   event_activity — 站内运营活动（捏脸大赛 / 升级攻略赛 / 时装秀 …）
 *   event_news     — 官方新闻（公告 / 版本更新 / 赛事活动 / 社区动态）
 *
 * 约定（同用户系统）：
 *   - id = int unsigned autoincrement；时间列 = datetime(3) UTC+8 墙钟；
 *   - status 只管**内容生命周期**（draft / published / archived），不表达展示状态；
 *     活动的「即将开始 / 进行中 / 已结束」由时间窗口（start_at / end_at）在 DAL 派生；
 *   - 公开读路径一律过滤 status='published'；
 *   - 分类枚举单源 = lib/events/constants.ts（varchar 存 key，不建枚举表）；
 *   - submission_count 为冗余计数（未来投稿功能维护，口径同 vblog like_count）；
 *   - 投稿 / 投票表（event_submission / event_vote）本期不建，设计见 events_system.md §五。
 * ══════════════════════════════════════════════════════════════ */

/**
 * 站内运营活动表。
 * is_featured = 主推大卡（活动区 bento 的 7 列主角，同一时间取排序最前的一张）；
 * sort_order 小的在前（同状态内）。
 */
export const eventActivity = mysqlTable(
  "event_activity",
  {
    /** 内部主键 */
    id: int("id", { unsigned: true }).autoincrement().primaryKey(),

    /** 路由标识（锚点 / 未来详情页 /events/<slug>；小写短横线） */
    slug: varchar("slug", { length: 80 }).notNull(),

    /** 标题 */
    title: varchar("title", { length: 120 }).notNull(),

    /** 眉标（主推卡 kicker，如 "Vol.01 / Season 1"） */
    kicker: varchar("kicker", { length: 80 }).default("").notNull(),

    /** 分类 key（creative / guide / fashion / race / community） */
    category: varchar("category", { length: 24 }).default("creative").notNull(),

    /** 卡片简介（1–2 句，列表展示） */
    summary: varchar("summary", { length: 500 }).default("").notNull(),

    /** 活动说明正文（规则 / 奖励 / 参与方式；纯文本分段，未来详情页复用） */
    description: text("description"),

    /** 奖励摘要（"限定外观 + 专属称号"） */
    reward: varchar("reward", { length: 255 }).default("").notNull(),

    /** 内容生命周期：draft / published / archived（展示状态由时间窗口派生） */
    status: varchar("status", { length: 16 }).default("draft").notNull(),

    /** 是否主推大卡（1 = 是） */
    isFeatured: tinyint("is_featured", { unsigned: true }).default(0).notNull(),

    /** 排序权重（小的在前） */
    sortOrder: int("sort_order").default(0).notNull(),

    /** 开始时间（UTC+8 墙钟；晚于 now = 即将开始） */
    startAt: datetime("start_at", { fsp: 3 }).notNull(),

    /** 结束时间（UTC+8 墙钟；早于 now = 已结束） */
    endAt: datetime("end_at", { fsp: 3 }).notNull(),

    /** 封面 / 立绘 URL（主推卡大图；空串 = 无图卡） */
    coverImage: varchar("cover_image", { length: 512 }).default("").notNull(),

    /** 封面 alt 文本 */
    coverAlt: varchar("cover_alt", { length: 160 }).default("").notNull(),

    /** 主按钮文案（空 = 不渲染主按钮） */
    ctaLabel: varchar("cta_label", { length: 32 }).default("").notNull(),

    /** 主按钮链接（空 = 打开站内说明弹窗；未来可填外链或详情页） */
    ctaHref: varchar("cta_href", { length: 512 }).default("").notNull(),

    /** 次按钮文案（空 = 不渲染） */
    secondaryLabel: varchar("secondary_label", { length: 32 }).default("").notNull(),

    /** 次按钮链接（空 = 打开站内说明弹窗） */
    secondaryHref: varchar("secondary_href", { length: 512 }).default("").notNull(),

    /** 投稿数（冗余计数；未来投稿功能维护，当前展示用） */
    submissionCount: int("submission_count", { unsigned: true })
      .default(0)
      .notNull(),

    /** 创建时间（UTC+8 墙钟；动态默认） */
    createdAt: datetime("created_at", { fsp: 3 })
      .default(sql`CURRENT_TIMESTAMP(3)`)
      .notNull(),

    /** 更新时间（UTC+8 墙钟；动态默认） */
    updatedAt: datetime("updated_at", { fsp: 3 })
      .default(sql`CURRENT_TIMESTAMP(3)`)
      .notNull(),
  },
  (t) => [
    /** slug 唯一（锚点 / 未来详情页） */
    unique("uk_activity_slug").on(t.slug),
    /** 公开列表：status + 主推 + 排序 */
    index("idx_activity_list").on(t.status, t.isFeatured, t.sortOrder),
    /** 时间窗口（进行中 / 即将开始 / 往期） */
    index("idx_activity_window").on(t.status, t.startAt, t.endAt),
  ],
);

/**
 * 官方新闻表。
 * is_pinned = 置顶（活动页新闻区置顶大卡；多条时取发布时间最新的一条）；
 * published_at = 对外发布时间（列表倒序 + 日期展示口径，独立于 created_at）。
 */
export const eventNews = mysqlTable(
  "event_news",
  {
    /** 内部主键 */
    id: int("id", { unsigned: true }).autoincrement().primaryKey(),

    /** 路由标识（未来详情页 /events/news/<slug>） */
    slug: varchar("slug", { length: 120 }).notNull(),

    /** 标题 */
    title: varchar("title", { length: 160 }).notNull(),

    /** 分类 key（announcement / update / event / community） */
    category: varchar("category", { length: 24 })
      .default("announcement")
      .notNull(),

    /** 摘要（列表一行；卡片两行） */
    excerpt: varchar("excerpt", { length: 400 }).default("").notNull(),

    /** 正文（纯文本分段，未来详情页复用） */
    content: text("content"),

    /** 缩略图 URL（置顶大卡用；空串 = 无图） */
    coverImage: varchar("cover_image", { length: 512 }).default("").notNull(),

    /** 缩略图 alt 文本 */
    coverAlt: varchar("cover_alt", { length: 160 }).default("").notNull(),

    /** 来源（"国服官网" / "官方微博" …） */
    source: varchar("source", { length: 64 }).default("").notNull(),

    /** 来源链接（官方原文 URL；空 = 无） */
    sourceUrl: varchar("source_url", { length: 512 }).default("").notNull(),

    /** 置顶（1 = 是） */
    isPinned: tinyint("is_pinned", { unsigned: true }).default(0).notNull(),

    /** 内容生命周期：draft / published / archived */
    status: varchar("status", { length: 16 }).default("draft").notNull(),

    /** 发布时间（UTC+8 墙钟；列表倒序 + 日期展示口径） */
    publishedAt: datetime("published_at", { fsp: 3 }).notNull(),

    /** 创建时间（UTC+8 墙钟；动态默认） */
    createdAt: datetime("created_at", { fsp: 3 })
      .default(sql`CURRENT_TIMESTAMP(3)`)
      .notNull(),

    /** 更新时间（UTC+8 墙钟；动态默认） */
    updatedAt: datetime("updated_at", { fsp: 3 })
      .default(sql`CURRENT_TIMESTAMP(3)`)
      .notNull(),
  },
  (t) => [
    /** slug 唯一 */
    unique("uk_news_slug").on(t.slug),
    /** 列表：status + 置顶 + 发布时间倒序 */
    index("idx_news_list").on(t.status, t.isPinned, t.publishedAt),
    /** 分类筛选：status + category + 发布时间倒序 */
    index("idx_news_category").on(t.status, t.category, t.publishedAt),
  ],
);

/* ── 活动系统类型导出 ─────────────────────────────────────── */

export type DbEventActivity = typeof eventActivity.$inferSelect;
export type NewDbEventActivity = typeof eventActivity.$inferInsert;

export type DbEventNews = typeof eventNews.$inferSelect;
export type NewDbEventNews = typeof eventNews.$inferInsert;

/* ══════════════════════════════════════════════════════════════
 * 后台系统（Admin）数据模型 — admin_system.md §七 / 迁移 0006_admin.sql
 *
 *   admin_user              管理员白名单（引用 user_info.id；status active/disabled）
 *   admin_group             权限组（is_system=1 = 超级管理员组：全权限、不可删改）
 *   admin_group_member      组成员
 *   admin_group_permission  组权限（permission 单源 = src/lib/admin/permissions.ts）
 *   admin_revision          审核单（新建/修改统一队列；payload = 提交时全字段快照）
 *   admin_audit_log         审计日志
 * ══════════════════════════════════════════════════════════════ */

export const ADMIN_STATUSES = ["active", "disabled"] as const;
export type AdminStatus = (typeof ADMIN_STATUSES)[number];

export const REVISION_STATUSES = [
  "pending",
  "approved",
  "rejected",
  "withdrawn",
  "conflict",
] as const;
export type RevisionStatus = (typeof REVISION_STATUSES)[number];

export const REVISION_ACTIONS = ["create", "update"] as const;
export type RevisionAction = (typeof REVISION_ACTIONS)[number];

/** 审核对象类型（后续扩展 guide / map / thread …） */
export const REVISION_TARGET_TYPES = ["activity", "news"] as const;
export type RevisionTargetType = (typeof REVISION_TARGET_TYPES)[number];

export const adminUser = mysqlTable(
  "admin_user",
  {
    /** 站内用户 id（主键；引用 user_info.id） */
    userId: int("user_id", { unsigned: true }).primaryKey(),
    /** 岗位 / 备注 */
    title: varchar("title", { length: 64 }).default("").notNull(),
    /** active / disabled */
    status: varchar("status", { length: 16 }).default("active").notNull(),
    grantedBy: int("granted_by", { unsigned: true }),
    createdAt: datetime("created_at", { fsp: 3 })
      .default(sql`CURRENT_TIMESTAMP(3)`)
      .notNull(),
    updatedAt: datetime("updated_at", { fsp: 3 })
      .default(sql`CURRENT_TIMESTAMP(3)`)
      .notNull(),
  },
  (t) => [
    foreignKey({
      name: "fk_admin_user_user",
      columns: [t.userId],
      foreignColumns: [userInfo.id],
    }).onDelete("cascade"),
    index("idx_admin_user_status").on(t.status),
  ],
);

export const adminGroup = mysqlTable(
  "admin_group",
  {
    id: int("id", { unsigned: true }).autoincrement().primaryKey(),
    name: varchar("name", { length: 64 }).notNull(),
    description: varchar("description", { length: 255 }).default("").notNull(),
    /** 1 = 超级管理员组（全权限、不可删改） */
    isSystem: tinyint("is_system", { unsigned: true }).default(0).notNull(),
    createdBy: int("created_by", { unsigned: true }),
    createdAt: datetime("created_at", { fsp: 3 })
      .default(sql`CURRENT_TIMESTAMP(3)`)
      .notNull(),
    updatedAt: datetime("updated_at", { fsp: 3 })
      .default(sql`CURRENT_TIMESTAMP(3)`)
      .notNull(),
  },
  (t) => [unique("uk_admin_group_name").on(t.name)],
);

export const adminGroupMember = mysqlTable(
  "admin_group_member",
  {
    groupId: int("group_id", { unsigned: true }).notNull(),
    userId: int("user_id", { unsigned: true }).notNull(),
    addedBy: int("added_by", { unsigned: true }),
    createdAt: datetime("created_at", { fsp: 3 })
      .default(sql`CURRENT_TIMESTAMP(3)`)
      .notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.groupId, t.userId], name: "admin_group_member_pk" }),
    index("idx_agm_user").on(t.userId),
    foreignKey({
      name: "fk_agm_group",
      columns: [t.groupId],
      foreignColumns: [adminGroup.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "fk_agm_user",
      columns: [t.userId],
      foreignColumns: [adminUser.userId],
    }).onDelete("cascade"),
  ],
);

export const adminGroupPermission = mysqlTable(
  "admin_group_permission",
  {
    groupId: int("group_id", { unsigned: true }).notNull(),
    permission: varchar("permission", { length: 64 }).notNull(),
    createdAt: datetime("created_at", { fsp: 3 })
      .default(sql`CURRENT_TIMESTAMP(3)`)
      .notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.groupId, t.permission], name: "admin_group_permission_pk" }),
    foreignKey({
      name: "fk_agp_group",
      columns: [t.groupId],
      foreignColumns: [adminGroup.id],
    }).onDelete("cascade"),
  ],
);

export const adminRevision = mysqlTable(
  "admin_revision",
  {
    id: int("id", { unsigned: true }).autoincrement().primaryKey(),
    targetType: varchar("target_type", { length: 24 }).notNull(),
    targetId: int("target_id", { unsigned: true }).notNull(),
    /** create / update */
    action: varchar("action", { length: 16 }).default("update").notNull(),
    /** 提交时的全字段快照 */
    payload: json("payload").notNull(),
    /** 编辑所基于的内容行版本（冲突检测） */
    baseUpdatedAt: datetime("base_updated_at", { fsp: 3 }),
    /** pending / approved / rejected / withdrawn / conflict */
    status: varchar("status", { length: 16 }).default("pending").notNull(),
    submittedBy: int("submitted_by", { unsigned: true }).notNull(),
    submittedAt: datetime("submitted_at", { fsp: 3 })
      .default(sql`CURRENT_TIMESTAMP(3)`)
      .notNull(),
    reviewedBy: int("reviewed_by", { unsigned: true }),
    reviewedAt: datetime("reviewed_at", { fsp: 3 }),
    reviewNote: varchar("review_note", { length: 500 }).default("").notNull(),
    appliedAt: datetime("applied_at", { fsp: 3 }),
  },
  (t) => [
    index("idx_revision_queue").on(t.status, t.targetType, t.submittedAt),
    index("idx_revision_target").on(t.targetType, t.targetId, t.status),
  ],
);

export const adminAuditLog = mysqlTable(
  "admin_audit_log",
  {
    id: bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey(),
    actorId: int("actor_id", { unsigned: true }).notNull(),
    action: varchar("action", { length: 48 }).notNull(),
    targetType: varchar("target_type", { length: 24 }).default("").notNull(),
    targetId: int("target_id", { unsigned: true }),
    summary: varchar("summary", { length: 255 }).default("").notNull(),
    detail: json("detail"),
    ip: varchar("ip", { length: 45 }),
    createdAt: datetime("created_at", { fsp: 3 })
      .default(sql`CURRENT_TIMESTAMP(3)`)
      .notNull(),
  },
  (t) => [
    index("idx_audit_actor").on(t.actorId, t.createdAt),
    index("idx_audit_target").on(t.targetType, t.targetId),
  ],
);

/* ── 后台系统类型导出 ─────────────────────────────────────── */

export type DbAdminUser = typeof adminUser.$inferSelect;
export type DbAdminGroup = typeof adminGroup.$inferSelect;
export type DbAdminRevision = typeof adminRevision.$inferSelect;
export type NewDbAdminRevision = typeof adminRevision.$inferInsert;
export type DbAdminAuditLog = typeof adminAuditLog.$inferSelect;
