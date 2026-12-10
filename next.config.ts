import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
  // Server Actions CSRF：反向代理（x-forwarded-host = 上游视角 127.0.0.1:3000）
  // 与浏览器 origin（公网域名）不等 → abort。信任公网域名（host 形态，无 scheme）。
  // 根修可选：代理转发公网 host 进 x-forwarded-host（nginx: proxy_set_header X-Forwarded-Host $host）。
  experimental: {
    serverActions: {
      allowedOrigins: ["aion2.30cm.tech", "*.30cm.tech"],
      // 微博图片 base64 进 FormData（×1.37 膨胀；见 lib/weibo/constants.ts）
      bodySizeLimit: "3MB",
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
