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
  role: UserRole;
  status: UserStatus;
}
