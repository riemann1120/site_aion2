"use client";

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import type { SignupResult } from "@/app/actions/signup";
import { sendSignupOtpAction, signupAction } from "@/app/actions/signup";
import { DEV_PREFILL_PASSWORD, emailSchema } from "@/lib/auth/definitions";
import { GoldDiamond, Icon } from "../icons";

/** 输入框语言：细描边 + 暗底 + 金色 focus 环（与 Nav / 搜索同族） */
const inputCls =
  "w-full rounded-lg border border-line bg-surface-2/70 px-3 py-2 text-sm text-ink placeholder:text-ink-faint transition-colors focus:border-gold/60 focus:outline-none focus:ring-1 focus:ring-gold/40";
const labelCls = "mb-1.5 block text-xs text-ink-dim";

/**
 * 注册弹窗（U2a 邮箱线）。
 *
 * - 弹出层：mask 点击 / ESC / 右上关闭；关闭后保持挂载 → 输入值不丢（规则 3）。
 * - 密码 ×2 调试期预填充（DEV_PREFILL_PASSWORD）。
 * - 提交数据 console 输出（规则 6）；成功/失败横幅均保留字段。
 */
export function RegisterModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState(DEV_PREFILL_PASSWORD);
  const [passwordConfirm, setPasswordConfirm] = useState(DEV_PREFILL_PASSWORD);
  const [code, setCode] = useState("");
  const [emailErr, setEmailErr] = useState<string | null>(null);
  const [sendMsg, setSendMsg] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<SignupResult | null>(null);
  const emailRef = useRef<HTMLInputElement>(null);

  // ESC 关闭；打开时聚焦邮箱框
  useEffect(() => {
    if (!open) return;
    emailRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  /** 服务端字段错误（result.field → 对应输入框下方） */
  const errOf = (field: string) =>
    result && !result.ok && result.field === field ? result.message : null;

  async function onSend() {
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) {
      setEmailErr(parsed.error.issues[0]?.message ?? "邮箱格式不正确");
      setSendMsg(null);
      return;
    }
    setEmailErr(null);
    setSending(true);
    console.log("[RegisterModal] sendOtp:", { email });
    const res = await sendSignupOtpAction(email);
    setSendMsg(res.ok ? res.message : null);
    if (!res.ok) setEmailErr(res.message);
    setSending(false);
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setEmailErr(null);
    // debug：输出提交数据（规则 6）
    console.log("[RegisterModal] submit:", {
      email,
      code,
      password,
      passwordConfirm,
    });
    const res = await signupAction({ email, code, password, passwordConfirm });
    console.log("[RegisterModal] result:", res);
    setResult(res);
    setSubmitting(false);
  }

  const emailMsg = emailErr ?? errOf("email");

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="注册"
      aria-hidden={!open}
      className={`fixed inset-0 z-[60] flex items-center justify-center p-4 transition-opacity duration-200 ease-out-expo motion-reduce:transition-none ${
        open ? "opacity-100" : "pointer-events-none opacity-0"
      }`}
    >
      {/* 遮罩：点击关闭 */}
      <button
        type="button"
        aria-label="关闭注册"
        tabIndex={open ? 0 : -1}
        onClick={onClose}
        className="absolute inset-0 bg-abyss-deep/75 backdrop-blur-sm"
      />

      <div className="relative w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-[0_24px_60px_rgba(4,7,15,0.65)] md:p-7">
        {/* 头部 */}
        <div className="flex items-start justify-between">
          <div>
            <span className="flex items-center gap-2 text-lg font-semibold">
              <GoldDiamond className="h-2.5 w-2.5" />
              注册
            </span>
            <span className="mt-0.5 block text-[10px] uppercase tracking-[0.2em] text-gold-soft/80">
              Aion 2 · 账号注册
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="rounded-full border border-line p-1.5 text-ink-dim transition-colors hover:border-gold/40 hover:text-ink"
          >
            <Icon name="close" className="h-3.5 w-3.5" />
          </button>
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-ink-dim">
          用户名取自邮箱前缀（字段以后独立）。
        </p>

        <form className="mt-5 grid gap-[18px]" onSubmit={onSubmit}>
          <div>
            <label htmlFor="reg-email" className={labelCls}>
              邮箱
            </label>
            <input
              id="reg-email"
              ref={emailRef}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              className={inputCls}
            />
            {emailMsg && <p className="mt-1 text-xs text-ember">{emailMsg}</p>}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="reg-password" className={labelCls}>
                密码
              </label>
              <input
                id="reg-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                className={inputCls}
              />
              {errOf("password") && (
                <p className="mt-1 text-xs text-ember">{errOf("password")}</p>
              )}
            </div>
            <div>
              <label htmlFor="reg-password-confirm" className={labelCls}>
                确认密码
              </label>
              <input
                id="reg-password-confirm"
                type="password"
                value={passwordConfirm}
                onChange={(e) => setPasswordConfirm(e.target.value)}
                autoComplete="new-password"
                className={inputCls}
              />
              {errOf("passwordConfirm") && (
                <p className="mt-1 text-xs text-ember">
                  {errOf("passwordConfirm")}
                </p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="reg-code" className={labelCls}>
              验证码
            </label>
            <div className="flex gap-2">
              <input
                id="reg-code"
                inputMode="numeric"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="6 位数字"
                className={`${inputCls} flex-1`}
              />
              <button
                type="button"
                onClick={onSend}
                disabled={sending}
                className="shrink-0 rounded-lg border border-gold/40 px-3.5 py-2 text-xs text-gold-soft transition-colors hover:border-gold/70 hover:bg-gold/10 disabled:opacity-50"
              >
                {sending ? "发送中…" : "发送验证码"}
              </button>
            </div>
            {sendMsg && !errOf("code") && (
              <p className="mt-1 text-xs text-jade">{sendMsg}</p>
            )}
            {errOf("code") && (
              <p className="mt-1 text-xs text-ember">{errOf("code")}</p>
            )}
          </div>

          {/* 结果横幅：成功 / 失败均保留字段（规则 3） */}
          {result?.ok && (
            <p className="rounded-lg border border-jade/30 bg-jade/10 px-3 py-2 text-xs text-jade">
              注册成功 · 用户名 {result.username}（已登录）
            </p>
          )}
          {result && !result.ok && !result.field && (
            <p className="rounded-lg border border-ember/30 bg-ember/10 px-3 py-2 text-xs text-ember">
              {result.message}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="rounded-full bg-gold py-2.5 text-sm font-semibold text-abyss transition-all hover:bg-gold-soft hover:shadow-[0_0_18px_rgba(217,169,63,0.35)] disabled:opacity-60"
          >
            {submitting ? "注册中…" : "注册"}
          </button>
        </form>
      </div>
    </div>
  );
}