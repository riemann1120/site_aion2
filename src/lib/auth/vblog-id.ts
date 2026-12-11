/**
 * vblog 路由标识生成（D24）。
 *
 * user_info.vblog_id = 不透明随机串：crypto.randomBytes(8).toString("base64url")
 * → 11 字符 [A-Za-z0-9_-]（无 padding）。注册时生成，永久不可变；
 * /u/<vblogId> 路由用它定位用户（数字 id 不出现在 URL）。
 *
 * 纯函数（非 'use server'）：DAL / 注册 action / 迁移回填脚本共用。
 */

import { randomBytes } from "node:crypto";

/** 生成一个 vblog_id（11 字符 base64url）。 */
export function generateVblogId(): string {
  return randomBytes(8).toString("base64url");
}