/**
 * 用户系统数据模型
 *
 * 两层结构：
 *   auth_credential  — 统一凭据表（user_key 字段统一处理邮箱/手机/OAuth）
 *   user_info        — 用户信息表（一对一绑定到 auth_credential）
 *
 * 字段说明：
 *   auth_credential.user_key  — 统一登录标识，三种格式：
 *       邮箱: 'name@example.com'
 *       手机: '+8613800138000'（国际区号+号码，以 + 开头）
 *       OAuth: '{provider}:{oid}' 如 'gameda:123456'
 *
 * 遵循 plan.md 最终决策。
 */

import {
  mysqlTable,
  int,
  varchar,
  timestamp,
  json,
  foreignKey,
  index,
} from "drizzle-orm/mysql-core";

/* ── 常量 ─────────────────────────────────────────────────── */

export const USER_ROLES = ["user", "admin"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const USER_STATUSES = ["active", "banned"] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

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

    /** 最后登录时间（UTC） */
    lastLoginAt: timestamp("last_login_at", { mode: "date" }),

    /** 账号状态（控制登录） */
    status: varchar("status", { length: 16 })
      .default("active")
      .notNull(),

    /** 创建时间（UTC） */
    createdAt: timestamp("created_at", { mode: "date" })
      .default(new Date())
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

    /** 扩展属性 JSON（头像、签名、语言偏好等） */
    extra: json("extra"),

    /** 注册时间（UTC） */
    createdAt: timestamp("created_at", { mode: "date" })
      .default(new Date())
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

/* ── 类型导出 ─────────────────────────────────────────────── */

export type DbAuthCredential = typeof authCredential.$inferSelect;
export type NewDbAuthCredential = typeof authCredential.$inferInsert;

export type DbUser = typeof userInfo.$inferSelect;
export type NewDbUser = typeof userInfo.$inferInsert;

/** 会话用户（返回给客户端的最小身份摘要） */
export interface SessionUser {
  id: number;
  username: string;
  role: UserRole;
  status: UserStatus;
}
