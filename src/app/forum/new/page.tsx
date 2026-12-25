import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUserId } from "@/lib/auth/session";
import { Footer } from "@/components/Footer";
import { ThreadComposer } from "@/components/weibo/ThreadComposer";

/** /forum/new — 发主题（登录守卫：proxy + 页面双保险）。 */
export const metadata = { title: "发主题 · 论坛" };
export const instant = false;

export default async function NewThreadPage() {
  const uid = await getSessionUserId();
  if (uid === null) redirect("/login?next=/forum/new");

  return (
    <>
      <main className="mx-auto w-full max-w-3xl flex-1 px-3 pb-16 pt-6 md:px-6">
        <nav className="mb-4 text-xs text-ink-faint">
          <Link
            href="/forum"
            className="rounded-sm transition-colors hover:text-gold-soft"
          >
            论坛
          </Link>
          <span className="mx-2 text-ink-faint/60">/</span>
          <span className="text-ink-dim">发主题</span>
        </nav>

        <h1 className="mb-4 text-h3 font-semibold tracking-wide text-ink">
          发主题
        </h1>
        <ThreadComposer />
      </main>
      <Footer />
    </>
  );
}
