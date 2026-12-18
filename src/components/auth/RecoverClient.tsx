"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { COUNTRY_CODES } from "@/lib/auth/definitions";
import {
  recoverPasswordAction,
  sendRecoverOtpAction,
  type RecoverChannel,
} from "@/app/actions/recover";
import { GoldDiamond } from "@/components/icons";

/**
 * 找回密码表单（U3，/recover）。
 *
 * 流程：选通道（邮箱 | 手机）→ 填身份 → 发送验证码（冷却 60s）→ 填验证码 + 新密码 ×2
 * → 提交（recoverPasswordAction）→ 全端会话失效 → 成功提示 + 去登录。
 * 错误文案：账号不存在不暴露（统一「验证码不正确或已过期」）。
 */

const inputCls =
  "w-full rounded-lg border border-line bg-surface-2/70 px-3 py-2 text-sm text-ink placeholder:text-ink-faint transition-colors focus:border-gold/60 focus:outline-none focus:ring-1 focus:ring-gold/40";
const labelCls = "mb-1.5 block text-xs text-ink-dim";
const selectCls =
  "shrink-0 rounded-lg border border-line bg-surface-2/70 px-2 py-2 text-sm text-ink [color-scheme:dark] transition-colors focus:border-gold/60 focus:outline-none focus:ring-1 focus:ring-gold/40";
const goldBtnCls =
  "w-full rounded-full bg-gold py-2.5 text-sm font-semibold text-abyss transition-all hover:bg-gold-soft hover:shadow-[0_0_18px_rgba(217,169,63,0.35)] disabled:cursor-not-allowed disabled:opacity-60";
const ghostBtnCls =
  "shrink-0 rounded-lg border border-line px-3 py-2 text-xs text-ink-dim transition-colors hover:border-gold/50 hover:text-gold-soft disabled:cursor-not-allowed disabled:opacity-40";

export function RecoverClient() {
  const [channel, setChannel] = useState<RecoverChannel>("email");
  const [email, setEmail] = useState("");
  const [countryCode, setCountryCode] = useState<string>(COUNTRY_CODES[0].code);
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");

  const [sending, setSending] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [sendMsg, setSendMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [result, setResult] = useState<
    | { ok: true; message: string }
    | { ok: false; message: string; field?: string }
    | null
  >(null);
  const timerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    },
    [],
  );

  function startCooldown(sec = 60) {
    setCooldown(sec);
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = window.setInterval(() => {
      setCooldown((c) => {
        if (c <= 1) {
          if (timerRef.current) window.clearInterval(timerRef.current);
          return 0;
        }
        return c - 1;
      });
    }, 1000);
  }

  async function onSend() {
    if (sending || cooldown > 0) return;
    setSending(true);
    setSendMsg(null);
    setResult(null);
    const res = await sendRecoverOtpAction(channel, email, countryCode, phone);
    setSending(false);
    if (res.ok) {
      setSendMsg({ ok: true, text: res.message });
      startCooldown(60);
    } else {
      setSendMsg({ ok: false, text: res.message });
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setResult(null);
    const res = await recoverPasswordAction({
      channel,
      email,
      countryCode,
      phone,
      code,
      password,
      passwordConfirm,
    });
    setSubmitting(false);
    if (res.ok) {
      setResult({ ok: true, message: res.message });
      setPassword("");
      setPasswordConfirm("");
      setCode("");
    } else {
      setResult({ ok: false, message: res.message, field: res.field });
    }
  }

  const errOf = (field: string) =>
    result && !result.ok && result.field === field ? result.message : null;
  const identityErr = errOf("identity");

  return (
    <div className="mx-auto w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-[0_24px_60px_rgba(4,7,15,0.65)] md:p-7">
      <div className="flex items-start justify-between">
        <div>
          <span className="flex items-center gap-2 text-lg font-semibold">
            <GoldDiamond className="h-2.5 w-2.5" />
            找回密码
          </span>
          <span className="mt-0.5 block text-[10px] uppercase tracking-[0.2em] text-gold-soft">
            Aion 2 · 账号找回
          </span>
        </div>
        <Link
          href="/"
          className="rounded-full border border-line px-3 py-1.5 text-xs text-ink-dim transition-colors hover:border-gold/40 hover:text-ink"
        >
          返回首页
        </Link>
      </div>
      <p className="mt-2 text-[11px] leading-relaxed text-ink-dim">
        通过注册时的邮箱或手机号验证身份，重设密码后所有设备的登录会话将失效。
      </p>

      <form className="mt-5 grid gap-[18px]" onSubmit={onSubmit}>
        {/* 通道切换：邮箱 | 手机 */}
        <div
          role="group"
          aria-label="找回通道"
          className="grid grid-cols-2 gap-1 rounded-full border border-line bg-surface-2/60 p-1"
        >
          {(["email", "phone"] as const).map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={channel === c}
              onClick={() => {
                setChannel(c);
                setSendMsg(null);
                setResult(null);
              }}
              className={`rounded-full py-1.5 text-xs transition-colors ${
                channel === c
                  ? "bg-gold font-semibold text-abyss"
                  : "text-ink hover:text-gold-soft"
              }`}
            >
              {c === "email" ? "邮箱" : "手机"}
            </button>
          ))}
        </div>

        {channel === "email" ? (
          <div>
            <label htmlFor="rec-email" className={labelCls}>
              注册邮箱
            </label>
            <input
              id="rec-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              className={inputCls}
            />
            {identityErr && <p className="mt-1 text-xs text-ember">{identityErr}</p>}
          </div>
        ) : (
          <div>
            <label htmlFor="rec-phone" className={labelCls}>
              注册手机号
            </label>
            <div className="flex gap-2">
              <select
                aria-label="区号"
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                className={selectCls}
              >
                {COUNTRY_CODES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} {c.label}
                  </option>
                ))}
              </select>
              <input
                id="rec-phone"
                type="tel"
                inputMode="numeric"
                maxLength={14}
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
                placeholder="号码（不含区号）"
                autoComplete="tel-national"
                className={`${inputCls} flex-1`}
              />
            </div>
            {identityErr && <p className="mt-1 text-xs text-ember">{identityErr}</p>}
          </div>
        )}

        <div>
          <label htmlFor="rec-code" className={labelCls}>
            验证码
          </label>
          <div className="flex gap-2">
            <input
              id="rec-code"
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              placeholder="6 位数字"
              autoComplete="one-time-code"
              className={`${inputCls} flex-1`}
            />
            <button
              type="button"
              onClick={onSend}
              disabled={sending || cooldown > 0}
              className={ghostBtnCls}
            >
              {sending ? "发送中…" : cooldown > 0 ? `重发 ${cooldown}s` : "发送验证码"}
            </button>
          </div>
          {sendMsg && (
            <p
              role="status"
              className={`mt-1 text-xs ${sendMsg.ok ? "text-gold-soft" : "text-ember"}`}
            >
              {sendMsg.text}
            </p>
          )}
          {errOf("code") && <p className="mt-1 text-xs text-ember">{errOf("code")}</p>}
        </div>

        <div>
          <label htmlFor="rec-password" className={labelCls}>
            新密码
          </label>
          <input
            id="rec-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="至少 8 个字符"
            autoComplete="new-password"
            className={inputCls}
          />
          {errOf("password") && (
            <p className="mt-1 text-xs text-ember">{errOf("password")}</p>
          )}
        </div>

        <div>
          <label htmlFor="rec-password-confirm" className={labelCls}>
            确认新密码
          </label>
          <input
            id="rec-password-confirm"
            type="password"
            value={passwordConfirm}
            onChange={(e) => setPasswordConfirm(e.target.value)}
            placeholder="再次输入新密码"
            autoComplete="new-password"
            className={inputCls}
          />
          {errOf("passwordConfirm") && (
            <p className="mt-1 text-xs text-ember">{errOf("passwordConfirm")}</p>
          )}
        </div>

        {result?.ok && (
          <p className="break-words rounded-lg border border-jade/30 bg-jade/10 px-3 py-2 text-xs text-jade">
            {result.message}
          </p>
        )}
        {result && !result.ok && !result.field && (
          <p className="rounded-lg border border-ember/30 bg-ember/10 px-3 py-2 text-xs text-ember">
            {result.message}
          </p>
        )}

        <button type="submit" disabled={submitting} className={goldBtnCls}>
          {submitting ? "提交中…" : "重设密码"}
        </button>
      </form>

      <p className="mt-4 border-t border-line pt-3 text-center text-xs text-ink-dim">
        想起密码了？{" "}
        <Link
          href="/"
          className="rounded-sm text-gold-soft underline decoration-gold/40 underline-offset-4 transition-colors hover:text-gold hover:decoration-gold focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold/60"
        >
          返回登录
        </Link>
      </p>
    </div>
  );
}
