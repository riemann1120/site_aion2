"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import type { SessionUser } from "@/lib/db/schema";
import {
  checkUsernameAction,
  resetPasswordAction,
  sendResetOtpAction,
  sendSecurityEmailOtpAction,
  setAvatarAction,
  setSecurityEmailAction,
  setUsernameAction,
} from "@/app/actions/account";
import { GoldDiamond, Icon } from "@/components/icons";

/**
 * 用户中心（U6）弹出层。
 *
 * 紧凑行式布局：头像设置 / 用户名称 / 安全邮箱 / 密码设置（OTP 重设）。
 * - label 统一 4 字、与控件垂直居中、固定列宽 → 控件左缘对齐。
 * - 用户名称 / 安全邮箱：失焦预检 → 行内「确认」小按钮。
 * - 密码重设：「重设密码」展开 → 验证码（发送钮与框同行）/ 新密码 / 确认密码 /
 *   小「确认重设」gold 钮（与上方行同构，无外壳、无分隔线）。
 * - 头像：点圆徽即选图（FileReader → dataURL → setAvatarAction）。
 */

const inputCls =
  "min-w-0 flex-1 rounded-lg border border-line bg-surface-2/70 px-3 py-1.5 text-sm text-ink placeholder:text-ink-faint transition-colors focus:border-gold/60 focus:outline-none focus:ring-1 focus:ring-gold/40";
/** OTP block 内字段输入框：全宽（块内右缘对齐） */
const blockInputCls =
  "w-full rounded-lg border border-line bg-abyss px-3 py-1.5 text-sm text-ink placeholder:text-ink-faint transition-colors focus:border-gold/60 focus:outline-none focus:ring-1 focus:ring-gold/40";
const hintCls = "block text-[11px] leading-snug text-ink-faint";
/** label 列宽（容 4 字 text-xs + nowrap）；全 4 字左对齐 → 右缘自然齐 */
const labelCol = "w-[4.25rem] shrink-0 text-xs text-ink-dim";
/**
 * 行内行次钮（用户名称/安全邮箱「确认」、OTP「发送验证码」）：固定等宽 →
 * 同区各行控件右缘对齐成一条竖线。金色降为 hairline ghost（克制金色，
 * 仅主 CTA「确认重设」用 gold fill）。
 */
const miniBtnCls =
  "w-[5.5rem] shrink-0 rounded-md border border-line bg-transparent px-2 py-1 text-center text-xs text-ink-dim transition-colors hover:border-gold/50 hover:text-gold-soft disabled:cursor-not-allowed disabled:opacity-40";
/** OTP block 内次钮（发送验证码）：同宽 ghost */
const blockBtnCls =
  "shrink-0 rounded-md border border-line px-2.5 py-1 text-xs text-ink-dim transition-colors hover:border-gold/50 hover:text-gold-soft disabled:cursor-not-allowed disabled:opacity-40";
/** 唯一主 CTA：gold 实心眼（OTP「确认重设」，块内全宽） */
const goldBtnCls =
  "w-full rounded-md bg-gold px-4 py-2 text-xs font-semibold text-on-gold transition-all hover:bg-gold-soft hover:shadow-[0_0_14px_var(--c-gold-glow-xs)] disabled:cursor-not-allowed disabled:opacity-50";

type Msg = { ok: boolean; text: string } | null;

function MsgLine({ msg }: { msg: Msg }) {
  if (!msg) return null;
  return (
    <p
      role="status"
      className={`mt-1 text-[11px] ${msg.ok ? "text-gold-soft" : "text-ember"}`}
    >
      {msg.text}
    </p>
  );
}

/**
 * OTP 冷却倒计时：start(sec) 启动，每秒递减至 0；unmount 清理 interval。
 * 密码 / 安全邮箱两 panel 各持一个独立实例。
 */
function useCooldown(initial = 0): [number, (sec: number) => void] {
  const [sec, setSec] = useState(initial);
  const ref = useRef<number | null>(null);
  const start = useCallback((s: number) => {
    setSec(s);
    if (ref.current) window.clearInterval(ref.current);
    ref.current = window.setInterval(() => {
      setSec((c) => {
        if (c <= 1) {
          if (ref.current) window.clearInterval(ref.current);
          return 0;
        }
        return c - 1;
      });
    }, 1000);
  }, []);
  useEffect(() => () => {
    if (ref.current) window.clearInterval(ref.current);
  }, []);
  return [sec, start];
}

/**
 * 行：左标签（title，nowrap、与控件垂直居中）右控件；hint 可选（控件列下方）。
 * label 列固定宽 → 所有控件左缘对齐。
 */
function Row({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-4 py-3">
      <div className={labelCol}>{title}</div>
      <div className="min-w-0 flex-1">
        {children}
        {hint && <p className={`${hintCls} mt-1`}>{hint}</p>}
      </div>
    </div>
  );
}

export function AccountClient({
  user,
  open,
  onClose,
}: {
  user: SessionUser;
  open: boolean;
  onClose: () => void;
}) {
  /* ── 头像 ─────────────────────────────────────────────── */
  const [avatar, setAvatar] = useState<string | null>(user.avatar);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [avatarMsg, setAvatarMsg] = useState<Msg>(null);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [, startAvatar] = useTransition();

  function onPickAvatar(file: File) {
    setAvatarBusy(true);
    setAvatarMsg(null);
    const fr = new FileReader();
    fr.onload = () => {
      const dataUrl = String(fr.result);
      setAvatarPreview(dataUrl);
      startAvatar(async () => {
        const res = await setAvatarAction(dataUrl);
        setAvatarBusy(false);
        setAvatarMsg({ ok: res.ok, text: res.message });
        if (res.ok && res.data) setAvatar(res.data.avatar);
        setAvatarPreview(null);
      });
    };
    fr.onerror = () => {
      setAvatarBusy(false);
      setAvatarMsg({ ok: false, text: "图片读取失败" });
    };
    fr.readAsDataURL(file);
  }

  /* ── 用户名称 ──────────────────────────────────── */
  const [name, setName] = useState(user.username);
  const [nameCheck, setNameCheck] = useState<
    "idle" | "checking" | "available" | "taken" | "same"
  >("same");
  const [nameMsg, setNameMsg] = useState<Msg>(null);
  const [nameBusy, setNameBusy] = useState(false);
  const [, startName] = useTransition();
  const checkSeq = useRef(0);

  async function runNameCheck(v: string) {
    const trimmed = v.trim();
    if (!trimmed || trimmed === user.username) {
      setNameCheck(trimmed === user.username ? "same" : "idle");
      return;
    }
    const seq = ++checkSeq.current;
    setNameCheck("checking");
    const res = await checkUsernameAction(trimmed);
    if (seq !== checkSeq.current) return; // 过期响应丢弃
    setNameCheck(res.ok && res.data?.available ? "available" : "taken");
  }

  function submitName() {
    setNameBusy(true);
    setNameMsg(null);
    startName(async () => {
      const res = await setUsernameAction(name);
      setNameBusy(false);
      setNameMsg({ ok: res.ok, text: res.message });
      if (res.ok && res.data) {
        setName(res.data.username);
        setNameCheck("same");
      }
    });
  }

  /* ── 安全邮箱（OTP panel） ────────────────────────────── */
  const [seEmail, setSeEmail] = useState(user.securityEmail ?? "");
  const [seCode, setSeCode] = useState("");
  const [seOtpSent, setSeOtpSent] = useState(false);
  const [seCd, startSeCd] = useCooldown();
  const [seMsg, setSeMsg] = useState<Msg>(null);
  const [seBusy, setSeBusy] = useState(false);
  const [, startSe] = useTransition();

  const seReady =
    seOtpSent && /^\d{6}$/.test(seCode) && seEmail.trim().length > 0;

  function sendSeOtp() {
    setSeBusy(true);
    setSeMsg(null);
    startSe(async () => {
      const res = await sendSecurityEmailOtpAction(seEmail);
      setSeBusy(false);
      setSeMsg({ ok: res.ok, text: res.message });
      if (res.ok) {
        setSeOtpSent(true);
        startSeCd(60);
      }
    });
  }

  function submitSe() {
    setSeBusy(true);
    setSeMsg(null);
    startSe(async () => {
      const res = await setSecurityEmailAction(seEmail, seCode);
      setSeBusy(false);
      setSeMsg({ ok: res.ok, text: res.message });
      if (res.ok) {
        setSeOtpSent(false);
        setSeCode("");
        setSeEmail(res.data?.email ?? "");
      }
    });
  }

  /* ── 密码重设（OTP） ──────────────────────────────────── */
  const [code, setCode] = useState("");
  const [newPwd, setNewPwd] = useState("");
  const [confirmPwd, setConfirmPwd] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [pwdCd, startPwdCd] = useCooldown();
  const [pwdMsg, setPwdMsg] = useState<Msg>(null);
  const [pwdBusy, setPwdBusy] = useState(false);
  const [, startPwd] = useTransition();

  function sendOtp() {
    setPwdBusy(true);
    setPwdMsg(null);
    startPwd(async () => {
      const res = await sendResetOtpAction();
      setPwdBusy(false);
      setPwdMsg({ ok: res.ok, text: res.message });
      if (res.ok) {
        setOtpSent(true);
        startPwdCd(60);
      }
    });
  }

  function submitReset() {
    if (newPwd !== confirmPwd) {
      setPwdMsg({ ok: false, text: "两次输入的密码不一致" });
      return;
    }
    setPwdBusy(true);
    setPwdMsg(null);
    startPwd(async () => {
      const res = await resetPasswordAction(code, newPwd);
      setPwdBusy(false);
      setPwdMsg({ ok: res.ok, text: res.message });
      if (res.ok) {
        setOtpSent(false);
        setCode("");
        setNewPwd("");
        setConfirmPwd("");
      }
    });
  }

  const shownAvatar = avatarPreview ?? avatar;
  const nameTouched = name.trim() !== user.username;
  const otpReady =
    code.length === 6 && newPwd.length >= 8 && confirmPwd.length >= 8;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="用户中心"
      aria-hidden={!open}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
      className={`fixed inset-0 z-[60] flex items-center justify-center p-4 transition-opacity duration-200 ease-out-expo motion-reduce:transition-none ${
        open ? "opacity-100" : "pointer-events-none opacity-0"
      }`}
    >
      {/* 遮罩：点击关闭 */}
      <button
        type="button"
        aria-label="关闭用户中心"
        tabIndex={open ? 0 : -1}
        onClick={onClose}
        className="absolute inset-0 bg-[var(--c-overlay)] backdrop-blur-sm"
      />

      <div className="relative flex max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-[0_24px_60px_var(--c-shadow)]">
        {/* 头部 */}
        <div className="flex items-start justify-between border-b border-line px-6 py-4">
          <div>
            <span className="flex items-center gap-2 text-base font-semibold text-ink">
              <GoldDiamond className="h-2.5 w-2.5" />
              用户中心
            </span>
            <span className="mt-0.5 block text-[10px] uppercase tracking-[0.2em] text-gold-soft">
              Aion 2 · 账号设置
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="relative -mr-1.5 rounded-full border border-line p-1.5 text-ink-dim transition-colors after:absolute after:-inset-2 after:content-[''] hover:border-gold/40 hover:text-ink"
          >
            <Icon name="close" className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* 主体：紧凑行式 */}
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
          {/* 头像设置 */}
          <Row title="头像设置">
            <div className="flex items-center gap-3">
              <button
                type="button"
                aria-label="更换头像"
                disabled={avatarBusy}
                onClick={() => fileRef.current?.click()}
                className="group relative h-12 w-12 shrink-0 overflow-hidden rounded-full border border-gold/50 bg-gold/15 text-gold-soft transition-colors hover:border-gold"
              >
                {shownAvatar ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={shownAvatar}
                    alt="头像预览"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="flex h-full w-full items-center justify-center">
                    <Icon name="user" className="h-5 w-5" />
                  </span>
                )}
                <span className="absolute inset-0 flex items-center justify-center bg-[var(--c-overlay)] text-[10px] text-ink opacity-0 transition-opacity group-hover:opacity-100">
                  {avatarBusy ? "…" : "更换"}
                </span>
              </button>
              <p className={`${hintCls} min-w-0`}>
                {avatarBusy
                  ? "上传中…"
                  : "点击圆徽选择图片 · JPG/PNG/WebP/GIF ≤2MB"}
              </p>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onPickAvatar(f);
                  e.target.value = "";
                }}
              />
            </div>
            <MsgLine msg={avatarMsg} />
          </Row>

          <div className="border-t border-line/60" />

          {/* 用户名称 */}
          <Row title="用户名称">
            <div className="flex items-center gap-2">
              <input
                aria-label="用户名称"
                className={inputCls}
                value={name}
                maxLength={20}
                placeholder="2–20 字，中英数 _ -"
                disabled={nameBusy}
                onChange={(e) => {
                  setName(e.target.value);
                  setNameCheck("idle");
                  setNameMsg(null);
                }}
                onBlur={() => runNameCheck(name)}
              />
              <button
                type="button"
                className={miniBtnCls}
                disabled={
                  nameBusy ||
                  !nameTouched ||
                  nameCheck === "checking" ||
                  nameCheck === "taken"
                }
                onClick={submitName}
              >
                {nameBusy ? "…" : "确认"}
              </button>
            </div>
            <p className="mt-1 text-[11px]" role="status">
              {nameCheck === "checking" && (
                <span className="text-ink-faint">检查中…</span>
              )}
              {nameCheck === "available" && (
                <span className="text-gold-soft">✓ 可用</span>
              )}
              {nameCheck === "taken" && (
                <span className="text-ember">已被占用</span>
              )}
            </p>
            <MsgLine msg={nameMsg} />
          </Row>

          <div className="border-t border-line/60" />

          {/* 安全邮箱 panel（常显，OTP 流程）：填邮箱 → 发送验证码 → 输验证码 → 确认。
              标题行右「发送验证码」；字段 label 在上、input 全宽；gold「确认」块底。 */}
          <div className="mt-3 rounded-lg border border-line bg-surface-2 p-4">
            {/* 标题行：左「安全邮箱」，右 发送验证码 */}
            <div className="mb-3 flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-ink">安全邮箱</span>
              <button
                type="button"
                className={blockBtnCls}
                disabled={seBusy || seCd > 0 || seOtpSent || !seEmail.trim()}
                onClick={sendSeOtp}
              >
                {seCd > 0
                  ? `重发（${seCd}s）`
                  : seOtpSent
                    ? "已发送"
                    : "发送验证码"}
              </button>
            </div>

            {/* 两字段：label 在上、input 全宽、无内分隔线 */}
            <div className="space-y-3">
              <label className="block">
                <span className="mb-1 block text-[11px] text-ink-faint">
                  邮箱地址
                </span>
                <input
                  aria-label="安全邮箱"
                  type="email"
                  className={blockInputCls}
                  placeholder="example@mail.com"
                  value={seEmail}
                  disabled={seBusy}
                  onChange={(e) => {
                    setSeEmail(e.target.value);
                    setSeMsg(null);
                  }}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[11px] text-ink-faint">
                  验证码
                </span>
                <input
                  aria-label="安全邮箱验证码"
                  className={blockInputCls}
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="6 位数字"
                  value={seCode}
                  disabled={seBusy}
                  onChange={(e) =>
                    setSeCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                />
              </label>
            </div>

            <MsgLine msg={seMsg} />

            {/* 主 CTA：gold 全宽，块底 */}
            <button
              type="button"
              disabled={seBusy || !seReady}
              onClick={submitSe}
              className={`${goldBtnCls} mt-4`}
            >
              {seBusy ? "提交中…" : "确认"}
            </button>
          </div>

          <div className="border-t border-line/60" />

          {/* 密码设置 panel（常显）：标题 + 字段 + 发送钮 + 提交，集成为一块。
              字段 label 在上、input 全宽 → 块内右缘齐；唯一主 CTA「确认重设」
              gold 全宽在块底。 */}
          <div className="mt-3 rounded-lg border border-line bg-surface-2 p-4">
            {/* 标题行：左「密码设置」，右 发送验证码 */}
            <div className="mb-3 flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-ink">密码设置</span>
              <button
                type="button"
                className={blockBtnCls}
                disabled={pwdBusy || pwdCd > 0 || otpSent}
                onClick={sendOtp}
              >
                {pwdCd > 0
                  ? `重发（${pwdCd}s）`
                  : otpSent
                    ? "已发送"
                    : "发送验证码"}
              </button>
            </div>

            {/* 三字段：label 在上、input 全宽、无内分隔线 */}
            <div className="space-y-3">
              <label className="block">
                <span className="mb-1 block text-[11px] text-ink-faint">
                  验证码
                </span>
                <input
                  aria-label="验证码"
                  className={blockInputCls}
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="6 位数字"
                  value={code}
                  disabled={pwdBusy}
                  onChange={(e) =>
                    setCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[11px] text-ink-faint">
                  新密码
                </span>
                <input
                  aria-label="新密码"
                  type="password"
                  className={blockInputCls}
                  value={newPwd}
                  disabled={pwdBusy}
                  onChange={(e) => setNewPwd(e.target.value)}
                  autoComplete="new-password"
                  placeholder="至少 8 位"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[11px] text-ink-faint">
                  确认密码
                </span>
                <input
                  aria-label="确认密码"
                  type="password"
                  className={blockInputCls}
                  value={confirmPwd}
                  disabled={pwdBusy}
                  onChange={(e) => setConfirmPwd(e.target.value)}
                  autoComplete="new-password"
                  placeholder="再输一次"
                />
              </label>
            </div>

            <MsgLine msg={pwdMsg} />

            {/* 唯一主 CTA：gold 全宽，块底，与字段留距 */}
            <button
              type="button"
              disabled={pwdBusy || !otpReady}
              onClick={submitReset}
              className={`${goldBtnCls} mt-4`}
            >
              {pwdBusy ? "提交中…" : "确认重设"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}