"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { LoginPayload, LoginResult } from "@/app/actions/login";
import { loginAction } from "@/app/actions/login";
import { COUNTRY_CODES, DEV_PREFILL_PASSWORD } from "@/lib/auth/definitions";
import { GoldDiamond } from "../icons";

/** 输入框语言：与 RegisterModal 同族 */
const inputCls =
  "w-full rounded-lg border border-line bg-surface-2/70 px-3 py-2 text-sm text-ink placeholder:text-ink-faint transition-colors focus:border-gold/60 focus:outline-none focus:ring-1 focus:ring-gold/40";
const labelCls = "mb-1.5 block text-xs text-ink-dim";
const selectCls =
  "shrink-0 rounded-lg border border-line bg-surface-2/70 px-2 py-2 text-sm text-ink [color-scheme:dark] transition-colors focus:border-gold/60 focus:outline-none focus:ring-1 focus:ring-gold/40";

/**
 * 登录弹窗（U2c）。
 *
 * - 与注册同构：弹出层 / 通道切换（邮箱 | 手机）/ 值保留 / ESC·遮罩关闭。
 * - 服务条款默认勾选；取消 → 提交禁用（服务端复核 agree）。
 * - 底部引导注册（onRegister → Nav 切弹窗）。
 * - 成功 → router.refresh()（Nav 换头像态）；「完成」关弹窗。
 */
export function LoginModal({
  open,
  onClose,
  onRegister,
  next = null,
}: {
  open: boolean;
  onClose: () => void;
  onRegister: () => void;
  /** D15 深链回跳目标（/login?next= 或 proxy 重定向带入；仅站内相对路径生效） */
  next?: string | null;
}) {
  const [channel, setChannel] = useState<"email" | "phone">("email");
  const [email, setEmail] = useState("");
  const [countryCode, setCountryCode] = useState<string>(COUNTRY_CODES[0].code);
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState(DEV_PREFILL_PASSWORD);
  const [agree, setAgree] = useState(true);
  const [idErr, setIdErr] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<LoginResult | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);
  const timerRef = useRef<number | null>(null);
  /**
   * U2e：内容挂载门。关闭态弹窗若把输入框留在 DOM，Safari AutoFill 启发式
   * 只看 DOM（readOnly 拦不住解析）→ 关闭 240ms（遮罩淡出）后卸载内容；
   * 值在组件 state，重开不丢。开侧走 derived-state（渲染期同步），关闭走计时器。
   */
  const [rendered, setRendered] = useState(open);
  const fadeRef = useRef<number | null>(null);
  useEffect(() => {
    if (fadeRef.current) window.clearTimeout(fadeRef.current);
    if (open) {
      // 0ms：与 open 同批提交后挂载内容（避免渲染期 setState 的边角行为）
      fadeRef.current = window.setTimeout(() => setRendered(true), 0);
    } else {
      // 240ms：等遮罩淡出结束再卸载内容（Safari AutoFill 只解析 DOM）
      fadeRef.current = window.setTimeout(() => setRendered(false), 240);
    }
    return () => {
      if (fadeRef.current) window.clearTimeout(fadeRef.current);
      fadeRef.current = null;
    };
  }, [open]);
  const emailRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  // ESC 关闭；打开时聚焦当前通道首字段
  useEffect(() => {
    if (!open) return;
    (channel === "email" ? emailRef : phoneRef).current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
        setResult(null);
        setIdErr(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose, channel]);

  /** 服务端字段错误（result.field → 对应位置下方） */
  const errOf = (field: string) =>
    result && !result.ok && result.field === field ? result.message : null;

  /** 关闭（遮罩 / × / 完成）：关 + 清结果（输入值保留） */
  function close() {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = null;
    setCountdown(null);
    onClose();
    setResult(null);
    setIdErr(null);
  }

  /** 成功后 3s 倒计时自动关闭（U2d）；手动「完成」亦走 close 清计时。 */
  function startCountdown(from = 3, onDone?: () => void) {
    let c = from;
    setCountdown(c);
    const tick = () => {
      c -= 1;
      if (c <= 0) {
        onDone?.();
        close();
        return;
      }
      setCountdown(c);
      timerRef.current = window.setTimeout(tick, 1000);
    };
    timerRef.current = window.setTimeout(tick, 1000);
  }

  useEffect(
    () => () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    },
    [],
  );

  function payload(): LoginPayload {
    // 按通道发值：空串过不了另一通道 schema 的 optional（只接受 undefined）
    return {
      channel,
      email: channel === "email" ? email : undefined,
      countryCode,
      phone: channel === "phone" ? phone : undefined,
      password,
      agree,
    };
  }

  /** 仅允许站内相对路径（防开放重定向）：以 / 开头且非 //、不含协议。 */
  function safeNext(n: string | null | undefined): string | null {
    if (!n) return null;
    if (!n.startsWith("/") || n.startsWith("//") || n.startsWith("/\\")) return null;
    return n;
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setIdErr(null);
    const res = await loginAction(payload());
    setResult(res);
    setSubmitting(false);
    if (res.ok) {
      const target = safeNext(next);
      if (target) {
        // D15：深链回跳（proxy.ts 拦截 / 带 next 的登录）
        router.push(target);
        router.refresh();
        startCountdown();
      } else {
        router.refresh(); // 登录态：Nav 换头像
        startCountdown();
      }
    }
  }

  const idMsg = idErr ?? (channel === "email" ? errOf("email") : errOf("phone"));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="登录"
      aria-hidden={!open}
      className={`fixed inset-0 z-[60] flex items-center justify-center p-4 transition-opacity duration-200 ease-out-expo motion-reduce:transition-none ${
        open ? "opacity-100" : "pointer-events-none opacity-0"
      }`}
    >
      {/* 遮罩：点击关闭 */}
      <button
        type="button"
        aria-label="关闭登录"
        tabIndex={open ? 0 : -1}
        onClick={close}
        className="absolute inset-0 bg-abyss-deep/75 backdrop-blur-sm"
      />

      {rendered && (
        <div className="relative w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-[0_24px_60px_rgba(4,7,15,0.65)] md:p-7">
        {/* 头部 */}
        <div className="flex items-start justify-between">
          <div>
            <span className="flex items-center gap-2 text-lg font-semibold">
              <GoldDiamond className="h-2.5 w-2.5" />
              登录
            </span>
            <span className="mt-0.5 block text-[10px] uppercase tracking-[0.2em] text-gold-soft">
              Aion 2 · 账号登录
            </span>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label="关闭"
            className="relative rounded-full border border-line p-1.5 text-ink-dim transition-colors after:absolute after:-inset-2 after:content-[''] hover:border-gold/40 hover:text-ink"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              className="h-3.5 w-3.5"
            >
              <path d="M6 6l12 12" />
              <path d="M18 6 6 18" />
            </svg>
          </button>
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-ink-dim">
          支持邮箱或手机号加密码登录。
        </p>

        <form className="mt-5 grid gap-[18px]" onSubmit={onSubmit}>
          {/* 通道切换：邮箱 | 手机（与注册同） */}
          <div
            role="group"
            aria-label="登录通道"
            className="grid grid-cols-2 gap-1 rounded-full border border-line bg-surface-2/60 p-1"
          >
            {(["email", "phone"] as const).map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={channel === c}
                onClick={() => setChannel(c)}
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

          {channel === "email" && (
            <div>
              <label htmlFor="log-email" className={labelCls}>
                邮箱
              </label>
              <input
                id="log-email"
                ref={emailRef}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                readOnly={!open}
                className={inputCls}
              />
              {idMsg && <p className="mt-1 text-xs text-ember">{idMsg}</p>}
            </div>
          )}

          {channel === "phone" && (
            <div>
              <label htmlFor="log-phone" className={labelCls}>
                手机号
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
                  id="log-phone"
                  ref={phoneRef}
                  type="tel"
                  inputMode="numeric"
                  maxLength={14}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
                  placeholder="号码（不含区号）"
                  autoComplete="tel-national"
                  readOnly={!open}
                  className={`${inputCls} flex-1`}
                />
              </div>
              {idMsg && <p className="mt-1 text-xs text-ember">{idMsg}</p>}
            </div>
          )}

          <div>
            <label htmlFor="log-password" className={labelCls}>
              密码
            </label>
            <input
              id="log-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              readOnly={!open}
              className={inputCls}
            />
            {errOf("password") && (
              <p className="mt-1 text-xs text-ember">{errOf("password")}</p>
            )}
          </div>

          {/* 服务条款：默认勾选；取消 → 禁提交 */}
          <div>
            <label
              htmlFor="log-agree"
              className="flex items-start gap-2 text-xs leading-relaxed text-ink-dim"
            >
              <input
                id="log-agree"
                type="checkbox"
                checked={agree}
                onChange={(e) => setAgree(e.target.checked)}
                className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-gold"
              />
              <span>
                已阅读并同意
                <span className="text-ink">《服务条款》</span>
              </span>
            </label>
            {errOf("agree") && (
              <p className="mt-1 text-xs text-ember">{errOf("agree")}</p>
            )}
          </div>

          {/* 结果横幅 */}
          {result?.ok && (
            <p className="break-words rounded-lg border border-jade/30 bg-jade/10 px-3 py-2 text-xs text-jade">
              登录成功 · 欢迎回来，{result.username}
            </p>
          )}
          {result && !result.ok && !result.field && (
            <p className="rounded-lg border border-ember/30 bg-ember/10 px-3 py-2 text-xs text-ember">
              {result.message}
            </p>
          )}

          <button
            type={result?.ok ? "button" : "submit"}
            disabled={submitting || !agree}
            onClick={result?.ok ? close : undefined}
            className="rounded-full bg-gold py-2.5 text-sm font-semibold text-abyss transition-all hover:bg-gold-soft hover:shadow-[0_0_18px_rgba(217,169,63,0.35)] disabled:opacity-60"
          >
            {submitting
              ? "登录中…"
              : result?.ok
                ? countdown !== null
                  ? `完成 · ${countdown}s`
                  : "完成"
                : "登录"}
          </button>
        </form>

        {/* 底部引导注册 + 找回密码 */}
        <p className="mt-4 flex items-center justify-between gap-2 border-t border-line pt-3 text-center text-xs text-ink-dim">
          <span>
            还没有账号？{" "}
            <button
              type="button"
              onClick={onRegister}
              className="rounded-sm text-gold-soft underline decoration-gold/40 underline-offset-4 transition-colors hover:text-gold hover:decoration-gold focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold/60"
            >
              立即注册
            </button>
          </span>
          <Link
            href="/recover"
            className="rounded-sm text-ink-dim underline decoration-line underline-offset-4 transition-colors hover:text-gold-soft hover:decoration-gold/40 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold/60"
          >
            忘记密码？
          </Link>
        </p>
        </div>
      )}
    </div>
  );
}