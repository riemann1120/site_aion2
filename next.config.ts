import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Turbopack dev：HMR/runtime 走 /_next/*，浏览器 origin（127.0.0.1）与监听 host 不同源时被拦
  // → client 组件不执行（hydration 不发生、事件不绑定）。dev 本机两形态都信任。
  allowedDevOrigins: ["127.0.0.1", "localhost", "hive.gamebank.io"],
  // output: 'export',
  // Optional: Change links `/me` -> `/me/` and emit `/me.html` -> `/me/index.html`
  // trailingSlash: true,
  // Optional: Prevent automatic `/me` -> `/me/`, instead preserve `href`
  // skipTrailingSlashRedirect: true,
  // Optional: Change the output directory `out` -> `dist`
  // distDir: './dist',

  /* config options here */
  cacheComponents: true, // 静态导出（output: 'export'）不兼容，需关闭
  partialPrefetching: true,
  // 旧微博路由 308 重定向到论坛（保留历史链接）
  async redirects() {
    return [
      { source: "/weibo", destination: "/forum", permanent: true },
      { source: "/weibo/:id", destination: "/forum/:id", permanent: true },
    ];
  },
  // Server Actions CSRF：反向代理（x-forwarded-host = 上游视角 127.0.0.1:3000）
  // 与浏览器 origin（公网域名）不等 → abort。信任公网域名（host 形态，无 scheme）。
  // 根修可选：代理转发公网 host 进 x-forwarded-host（nginx: proxy_set_header X-Forwarded-Host $host）。
  experimental: {
    serverActions: {
      allowedOrigins: ["aion2.30cm.tech", "*.30cm.tech"],
      // 微博图片 base64 进 FormData（×4/3 膨胀；见 lib/weibo/constants.ts）。
      // 单图上限 5MB（IMAGE_MAX_BYTES）→ base64 后 6.67MB；4 图全载 = 26.7MB。
      // 8MB = 单图 5MB 够（≤2.25MB 原图过 3MB 旧值 → 「有的行有的不行」根因）；
      // 4 图全载需配合 nginx client_max_body_size ≥27m（见 deploy README）。
      bodySizeLimit: "8MB",
    },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
