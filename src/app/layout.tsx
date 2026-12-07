import type { Metadata } from "next";
import { Cinzel, Geist, Geist_Mono } from "next/font/google";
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
      className={`${geist.variable} ${geistMono.variable} ${cinzel.variable} h-full antialiased`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            // 滚动显现系统的无 JS 兜底标记（见 globals.css [data-reveal]）。
            // 注意：不能改 <html> 的 class（React 托管该属性，hydration 前改动会触发
            // "attributes didn't match" 警告），故用独立属性 data-anim。
            __html: "document.documentElement.setAttribute('data-anim', 'on');",
          }}
        />
      </head>
      <body className="flex min-h-full flex-col bg-abyss font-sans">
        {children}
      </body>
    </html>
  );
}
