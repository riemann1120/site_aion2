/**
 * 用户系统数据模型
 *
 * 三层结构：
 *   users           — 纯身份层（显示名、状态、角色）
 *   credentials     — 凭据池（邮箱/手机/OAuth 凭据值）
 *   userCredentials — 绑定关系（用户 ↔ 凭据）
 *
 * 遵循 plan.md §三 D3 决策：MySQL（mysql2）+ Drizzle ORM（mysql-core dialect）
 */

import {
  mysqlTable,
  varchar,
  int,
  timestamp,
  json,
  index,
} from "drizzle-orm/mysql-core";

/* ── 常量 ─────────────────────────────────────────────────── */

export const USER_ROLES = ["user", "admin"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const USER_STATUSES = ["active", "banned"] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const CREDENTIAL_KINDS = ["password", "oauth"] as const;
export type CredentialKind = (typeof CREDENTIAL_KINDS)[number];

/* ── 表定义 ───────────────────────────────────────────────── */

/**
 * 用户 — 纯身份层。
 * 不含凭据具体值（邮箱/手机/OAuth ID），凭据归入 credentials 表。
 * 唯一的"用户属性"是 password_hash（有密码登录的用户填写，纯 OAuth 用户为 NULL）。
 */
export const users = mysqlTable(
  "users",
  {
    /** 内部主键 */
    id: int("id", { unsigned: true }).autoincrement().primaryKey(),

    /** 显示名（前端展示用） */
    username: varchar("username", { length: 128 }).notNull(),

    /** 查重键：LOWER(username)，保证大小写不敏感的唯一性 */
    usernameKey: varchar("usernameKey", { length: 128 }).notNull(),

    /** 密码哈希（argon2id 自描述编码串）；纯 OAuth 用户为 NULL */
    passwordHash: varchar("passwordHash", { length: 255 }),

    /** 状态：active / banned */
    status: varchar("status", { length: 16 })
      .default("active")
      .notNull(),

    /** 角色：user / admin */
    role: varchar("role", { length: 16 }).default("user").notNull(),

    /** 扩展属性 JSON（头像、签名、语言偏好等） */
    extra: json("extra"),

    /** 注册时间（UTC） */
    createdAt: timestamp("createdAt", { mode: "date" })
      .default(new Date())
      .notNull(),

    /** 最后登录时间（UTC） */
    lastLoginAt: timestamp("lastLoginAt", { mode: "date" }),
  },
  (t) => [
    /** 显示名查重 */
    index("idx_username").on(t.username),
    /** 查重键唯一索引 —— 注册查重走此索引，O(log N) */
    index("uk_username_key").on(t.usernameKey),
  ],
);

/**
 * 凭据池 — 管理所有登录凭据（邮箱、手机、第三方平台 ID）。
 * 与 users 解耦：凭据可以存在，但尚未绑定到任何用户（预留态）。
 */
export const credentials = mysqlTable(
  "credentials",
  {
    /** 内部主键 */
    id: int("id", { unsigned: true }).autoincrement().primaryKey(),

    /** 凭据值本身（邮箱 / 手机 / OAuth provider_uid） */
    identifier: varchar("identifier", { length: 255 }).notNull().unique(),

    /** 凭据种类：密码（邮箱/手机注册）或 OAuth（第三方授权） */
    kind: varchar("kind", { length: 16 }).notNull(),

    /** 第三方平台名称（仅 kind='oauth' 时填写） */
    provider: varchar("provider", { length: 64 }),

    /** 验证时间（邮箱验证、手机绑定流程写入） */
    verifiedAt: timestamp("verifiedAt", { mode: "date" }),

    /** 创建时间（UTC） */
    createdAt: timestamp("createdAt", { mode: "date" })
      .default(new Date())
      .notNull(),
  },
  (t) => [
    /** 凭据值唯一索引 —— 登录查找走此索引，O(log N) */
    index("uk_identifier").on(t.identifier),
  ],
);

/**
 * 绑定关系 — 用户和凭据的多对多关联。
 * 解绑 = 删除此表中的一行，credentials 保留（防重注册）。
 */
export const userCredentials = mysqlTable(
  "user_credentials",
  {
    userId: int("userId").notNull(),
    credentialId: int("credentialId").notNull(),

    /** 绑定创建时间（UTC） */
    createdAt: timestamp("createdAt", { mode: "date" })
      .default(new Date())
      .notNull(),
  },
  (t) => [
    /** 防止重复绑定（user_id + credential_id 组合唯一） */
    index("uk_user_credential").on(t.userId, t.credentialId),
  ],
);

/* ── 类型导出 ─────────────────────────────────────────────── */

/** 数据库行类型（由 drizzle 推导） */
export type DbUser = typeof users.$inferSelect;
export type NewDbUser = typeof users.$inferInsert;

export type DbCredential = typeof credentials.$inferSelect;
export type NewDbCredential = typeof credentials.$inferInsert;

export type DbUserCredential = typeof userCredentials.$inferSelect;
export type NewDbUserCredential = typeof userCredentials.$inferInsert;

/** 会话用户（返回给客户端的最小身份摘要） */
export interface SessionUser {
  id: number;
  username: string;
  role: UserRole;
  status: UserStatus;
}
