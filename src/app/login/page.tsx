import { redirect } from "next/navigation";
import { getSessionUserId } from "@/lib/auth/session";
import { Footer } from "@/components/Footer";
import { LoginLanding } from "@/components/auth/LoginLanding";

/**
 * /login（U3 / D15）：proxy.ts 未登录重定向落地页。
 *
 * - searchParams.next = 原目标（站内相对路径；LoginModal 校验后登录成功跳回）。
 * - 已登录 → 直接 redirect(next ?? "/weibo")（不再弹登录框）。
 * - 未登录 → 渲染登录引导（Nav 检测 pathname=/login + next 参数 → 自动弹 LoginModal）。
 * - 整页动态（instant=false）：读 cookie + searchParams，脱离 PPR 壳。
 */

export const metadata = {
  title: "登录",
  description: "登录永恒之塔2 国服资料站。",
};

export const instant = false;

/** 站内相对路径校验（与 LoginModal / proxy 同规则，防开放重定向）。 */
function safeNext(raw: string | string[] | undefined): string | null {
  const v = Array.isArray(raw) ? raw[0] : raw;
  if (!v) return null;
  if (!v.startsWith("/") || v.startsWith("//") || v.startsWith("/\\")) return null;
  return v;
}


export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const { next: rawNext } = await searchParams;
  const next = safeNext(rawNext);

  // 已登录：不必再弹登录框，直接回跳目标
  const uid = await getSessionUserId();
  if (uid !== null) redirect(next ?? "/weibo");

  return (
    <>
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center px-3 pb-16 pt-10 md:px-6">
        <LoginLanding next={next} />
      </main>
      <Footer />
    </>
  );
}
