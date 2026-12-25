import type { Metadata } from "next";
import { Cinzel, Geist, Geist_Mono } from "next/font/google";
import { AnimFlag } from "@/components/AnimFlag";
import { UserProvider } from "@/components/UserProvider";
import "./globals.css";

const geist = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const cinzel = Cinzel({
  variable: "--font-cinzel",
  subsets: ["latin"],
  weight: ["400", "600", "700", "900"],
});

export const metadata: Metadata = {
  title: "永恒之塔2 国服资料站 | AION 2 国服数据库 · 工具 · 攻略",
  description:
    "数据源自游戏客户端的 AION 2 国服资料库：职业、装备、技能、副本与任务。构筑规划、裂隙计时、强化模拟等工具，以及国服封测一手情报。你的下一段亚特雷亚冒险，从这里开始。",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="zh-CN"
      // 站内锚点滚动平滑（globals.css scroll-behavior）；显式告知 Next.js：
      // 路由切换时由它接管滚动，避免 back/forward 触发平滑滚动
      //（messages/missing-data-scroll-behavior）。
      data-scroll-behavior="smooth"
      // 浏览器插件/外部脚本可能在 hydration 前改动 <html>（如注入 CSP meta）。
      // React 官方文档建议对此类不可控外部改动在 html/body 上使用
      // suppressHydrationWarning；应用自身代码已保证不产生属性不一致（见 <head> 内联脚本注释）。
      suppressHydrationWarning
      className={`${geist.variable} ${geistMono.variable} ${cinzel.variable} h-full antialiased`}
    >
      <head>
        {/*
          主题预设脚本（第四十二轮 · 浅色方案）：
          在首帧渲染前读 localStorage 给 <html> 设 data-theme，
          避免「先深色闪一下再变浅色」。必须内联且阻塞执行。

          为什么不能用 useEffect（像 AnimFlag 那样 hydration 后再设）：
          data-theme 决定首帧颜色，hydration 后才设 = 必然闪一下。
          AnimFlag 的 .js 类只影响内容可见性，晚一帧无感，两者不同。

          注意：脚本只写 <html> 的属性，React 不会因此产生 hydration mismatch
          （html 上有 suppressHydrationWarning）。
        */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem("aion2-theme");if(t==="light"){document.documentElement.setAttribute("data-theme","light");}else{document.documentElement.setAttribute("data-theme","dark");}var l=localStorage.getItem("aion2-guides-lang");if(l==="en"){document.documentElement.setAttribute("data-guides-lang","en");}}catch(e){document.documentElement.setAttribute("data-theme","dark");}})();`,
          }}
        />
      </head>
      <body className="flex min-h-full flex-col bg-abyss font-sans">
        <AnimFlag />
        <UserProvider>{children}</UserProvider>
      </body>
    </html>
  );
}
