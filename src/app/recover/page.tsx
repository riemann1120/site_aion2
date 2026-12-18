import { Footer } from "@/components/Footer";
import { RecoverClient } from "@/components/auth/RecoverClient";

/**
 * 找回密码（U3，/recover）：邮箱/手机 + OTP → 新密码，全端会话失效。
 * App Shell 同 /weibo：壳静态；Nav 登录态槽 Suspense 流式；内容为客户端表单。
 */

export const metadata = {
  title: "找回密码",
  description: "通过注册邮箱或手机号验证身份，重设账号密码。",
};


export default function RecoverPage() {
  return (
    <>
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center px-3 pb-16 pt-8 md:px-6">
        <RecoverClient />
      </main>
      <Footer />
    </>
  );
}
