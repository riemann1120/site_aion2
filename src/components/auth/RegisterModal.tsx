"use client";

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { useRouter } from "next/navigation";
import type {
  SignupChannel,
  SignupPayload,
  SignupResult,
} from "@/app/actions/signup";
import { sendSignupOtpAction, signupAction } from "@/app/actions/signup";
import {
  COUNTRY_CODES,
  DEV_PREFILL_PASSWORD,
  combinePhone,
  emailSchema,
  phoneSchema,
} from "@/lib/auth/definitions";
import { GoldDiamond, Icon } from "../icons";

/** 输入框语言：细描边 + 暗底 + 金色 focus 环（与 Nav / 搜索同族） */
const inputCls =
  "w-full rounded-lg border border-line bg-surface-2/70 px-3 py-2 text-sm text-ink placeholder:text-ink-faint transition-colors focus:border-gold/60 focus:outline-none focus:ring-1 focus:ring-gold/40";
const labelCls = "mb-1.5 block text-xs text-ink-dim";
/** 区号下拉：与输入框同族，宽度随内容（首项 = 默认区号） */
const selectCls =
  "shrink-0 rounded-lg border border-line bg-surface-2/70 px-2 py-2 text-sm text-ink [color-scheme:dark] transition-colors focus:border-gold/60 focus:outline-none focus:ring-1 focus:ring-gold/40";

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
  const [channel, setChannel] = useState<SignupChannel>("email");
  const [email, setEmail] = useState("");
  const [countryCode, setCountryCode] = useState<string>(COUNTRY_CODES[0].code);
  const [phone, setPhone] = useState("");
  const [phoneErr, setPhoneErr] = useState<string | null>(null);
  const [password, setPassword] = useState(DEV_PREFILL_PASSWORD);
  const [passwordConfirm, setPasswordConfirm] = useState(DEV_PREFILL_PASSWORD);
  const [code, setCode] = useState("");
  const [emailErr, setEmailErr] = useState<string | null>(null);
  const [sendMsg, setSendMsg] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<SignupResult | null>(null);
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
        if (timerRef.current) window.clearTimeout(timerRef.current);
        timerRef.current = null;
        setCountdown(null);
        onClose();
        setResult(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose, channel]);

  /** 服务端字段错误（result.field → 对应输入框下方） */
  const errOf = (field: string) =>
    result && !result.ok && result.field === field ? result.message : null;

  /** 关闭（遮罩 / × / 完成）：关 + 清结果横幅（输入值保留，规则 3） */
  function close() {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = null;
    setCountdown(null);
    onClose();
    setResult(null);
  }

  /** 成功后 3s 倒计时自动关闭（U2d）；手动「完成」亦走 close 清计时。 */
  function startCountdown(from = 3) {
    let c = from;
    setCountdown(c);
    const tick = () => {
      c -= 1;
      if (c <= 0) {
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

  /** 通道感知 payload（channel 判别式 + 双通道字段全带，切通道不丢值） */
  function payload(): SignupPayload {
    return {
      channel,
      email,
      countryCode,
      phone,
      code,
      password,
      passwordConfirm,
    };
  }

  async function onSend() {
    const key = channel === "email" ? email : combinePhone(countryCode, phone);
    const parsed =
      channel === "email"
        ? emailSchema.safeParse(email)
        : phoneSchema.safeParse(key);
    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message ?? "格式不正确";
      if (channel === "email") setEmailErr(msg);
      else setPhoneErr(msg);
      setSendMsg(null);
      return;
    }
    setEmailErr(null);
    setPhoneErr(null);
    setSending(true);
    console.log("[RegisterModal] sendOtp:", { channel, key });
    const res = await sendSignupOtpAction(payload());
    setSendMsg(res.ok ? res.message : null);
    if (!res.ok) {
      if (channel === "email") setEmailErr(res.message);
      else setPhoneErr(res.message);
    }
    setSending(false);
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setEmailErr(null);
    setPhoneErr(null);
    // debug：输出提交数据（规则 6）
    console.log("[RegisterModal] submit:", payload());
    const res = await signupAction(payload());
    console.log("[RegisterModal] result:", res);
    setResult(res);
    setSubmitting(false);
    if (res.ok) {
      router.refresh(); // 登录态：Nav 换头像（注册即登录）
      startCountdown();
    }
  }

  const emailMsg = emailErr ?? errOf("email");
  const phoneMsg = phoneErr ?? errOf("phone");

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
              注册
            </span>
            <span className="mt-0.5 block text-[10px] uppercase tracking-[0.2em] text-gold-soft">
              Aion 2 · 账号注册
            </span>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label="关闭"
            className="relative rounded-full border border-line p-1.5 text-ink-dim transition-colors after:absolute after:-inset-2 after:content-[''] hover:border-gold/40 hover:text-ink"
          >
            <Icon name="close" className="h-3.5 w-3.5" />
          </button>
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-ink-dim">
          {channel === "email"
            ? "用户名 = 邮箱全文（字段以后独立）。"
            : "用户名取自区号 + 号码数字（字段以后独立）。"}
        </p>

        <form className="mt-5 grid gap-[18px]" onSubmit={onSubmit}>
          {/* 通道切换（U2b）：邮箱 | 手机，复用同一条提交流程 */}
          <div
            role="group"
            aria-label="注册通道"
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
                readOnly={!open}
                className={inputCls}
              />
              {emailMsg && (
                <p className="mt-1 text-xs text-ember">{emailMsg}</p>
              )}
            </div>
          )}

          {channel === "phone" && (
            <div>
              <label htmlFor="reg-phone" className={labelCls}>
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
                  id="reg-phone"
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
              {phoneMsg && (
                <p className="mt-1 text-xs text-ember">{phoneMsg}</p>
              )}
            </div>
          )}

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
                readOnly={!open}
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
                readOnly={!open}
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
                readOnly={!open}
                className={`${inputCls} flex-1`}
              />
              <button
                type="button"
                onClick={onSend}
                disabled={sending}
                className="relative shrink-0 rounded-lg border border-gold/40 px-3.5 py-2 text-xs text-gold-soft transition-colors after:absolute after:-inset-y-1.5 after:inset-x-0 after:content-[''] hover:border-gold/70 hover:bg-gold/10 disabled:opacity-50"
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
            <p className="break-words rounded-lg border border-jade/30 bg-jade/10 px-3 py-2 text-xs text-jade">
              注册成功 · 用户名 {result.username}（已登录）
            </p>
          )}
          {result && !result.ok && !result.field && (
            <p className="rounded-lg border border-ember/30 bg-ember/10 px-3 py-2 text-xs text-ember">
              {result.message}
            </p>
          )}

          <button
            type={result?.ok ? "button" : "submit"}
            disabled={submitting}
            onClick={result?.ok ? close : undefined}
            className="rounded-full bg-gold py-2.5 text-sm font-semibold text-abyss transition-all hover:bg-gold-soft hover:shadow-[0_0_18px_rgba(217,169,63,0.35)] disabled:opacity-60"
          >
            {submitting
              ? "注册中…"
              : result?.ok
                ? countdown !== null
                  ? `完成 · ${countdown}s`
                  : "完成"
                : "注册"}
          </button>
        </form>
        </div>
      )}
    </div>
  );
}