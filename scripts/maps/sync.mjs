#!/usr/bin/env node
/**
 * 地图数据同步脚本（maps_system.md §3.2 / M0）
 *
 * 从 aion2hub.com 抓取地图模块所需的全部静态资源，写入本项目：
 *   1. 6 张有数据的地图 JSON（从 Next.js 动态 chunk 中解析，去掉 markers[].p 远程截图字段）
 *      → public/maps/data/{map}.json
 *   2. 隐藏方块专题数据（奖励物品 32 条 + 稀有度 chips + 总数）
 *      → src/data/maps/cube-rewards.json
 *   3. 317 张瓦片（1024px WebP）：
 *      - 原图保留在 assets/maps/tiles-original/{map}/{map}_{xx}_{yy}.webp（便于随时调压缩参数重压）
 *      - 压缩版写入 public/maps/tiles/{map}/...（sharp webp q72，可用 MAP_TILE_QUALITY 调整）
 *   4. 29 个子类图标 → public/maps/icons/{icon}
 *   5. 220 个怪物/NPC 立绘 → public/maps/portraits/mobs/*.webp
 *   6. 32 个奖励物品图标 → public/maps/items/{id}.webp
 *   7. 汇总 manifest → src/data/maps/manifest.json
 *
 * 用法：
 *   node scripts/maps/sync.mjs                 # 全量同步（已存在的原图/资源跳过下载）
 *   node scripts/maps/sync.mjs --recompress    # 只用本地原图重新压缩瓦片（不联网）
 *   node scripts/maps/sync.mjs --skip-tiles    # 跳过瓦片
 *   node scripts/maps/sync.mjs --skip-data     # 跳过地图 JSON / 隐藏方块数据
 *   MAP_TILE_QUALITY=68 node scripts/maps/sync.mjs --recompress
 *
 * 依赖：Node 18+（全局 fetch）、sharp（项目 node_modules 已含）。
 */
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const sharp = require("sharp");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const BASE = "https://aion2hub.com";
const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

const ORIGINAL_TILES_DIR = path.join(ROOT, "assets/maps/tiles-original");
const PUBLIC_MAPS_DIR = path.join(ROOT, "public/maps");
const DATA_DIR = path.join(PUBLIC_MAPS_DIR, "data");
const TILES_DIR = path.join(PUBLIC_MAPS_DIR, "tiles");
const ICONS_DIR = path.join(PUBLIC_MAPS_DIR, "icons");
const PORTRAITS_DIR = path.join(PUBLIC_MAPS_DIR, "portraits");
const ITEMS_DIR = path.join(PUBLIC_MAPS_DIR, "items");
const MANIFEST_FILE = path.join(ROOT, "src/data/maps/manifest.json");
const CUBE_REWARDS_FILE = path.join(ROOT, "src/data/maps/cube-rewards.json");

const TILE_QUALITY = Number(process.env.MAP_TILE_QUALITY ?? 72);
const CONCURRENCY = Number(process.env.MAP_SYNC_CONCURRENCY ?? 8);

/** 8 张地图的网格定义（来自参考站地图配置；数据 JSON 中 cols/rows/tile 会再次校验） */
const MAPS = {
  World_L_A: { cols: 8, rows: 8, tile: 1024, krTw: false },
  World_L_B: { cols: 8, rows: 8, tile: 1024, krTw: true },
  World_L_Starter: { cols: 4, rows: 4, tile: 1024, krTw: false },
  World_D_A: { cols: 8, rows: 8, tile: 1024, krTw: false },
  World_D_B: { cols: 8, rows: 8, tile: 1024, krTw: true },
  World_D_Starter: { cols: 5, rows: 5, tile: 1024, krTw: false },
  Abyss_Reshanta_A: { cols: 4, rows: 4, tile: 1024, krTw: false },
  Abyss_Reshanta_B: { cols: 2, rows: 2, tile: 1024, krTw: true },
};

/** 隐藏方块专题页的 3 个区域（口径同参考站：Global 已开放的 3 区） */
const CUBE_ZONE_MAPS = ["World_L_A", "World_D_A", "Abyss_Reshanta_B"];

const args = new Set(process.argv.slice(2));
const skip = (name) => args.has(`--skip-${name}`) || args.has("--recompress");

async function ensureDir(dir) {
  await fsp.mkdir(dir, { recursive: true });
}

async function fetchBuffer(url, { referer = BASE + "/maps", retries = 2 } = {}) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": UA, Referer: referer },
        signal: AbortSignal.timeout(60_000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return Buffer.from(await res.arrayBuffer());
    } catch (err) {
      lastErr = err;
      if (attempt < retries) await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
    }
  }
  throw new Error(`fetch failed: ${url} (${lastErr?.message})`);
}

async function fetchText(url) {
  return (await fetchBuffer(url)).toString("utf8");
}

async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

/* ------------------------------------------------------------------ *
 * 1. 地图数据：从参考站 Next.js chunk 中解析每图 JSON
 * ------------------------------------------------------------------ */

/** 从 start 处的 `{` 开始做括号配对，返回对象字面量文本（忽略字符串内的括号） */
function extractObjectLiteral(text, start) {
  let depth = 0;
  let quote = null;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (quote) {
      if (ch === "\\") i++;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch;
    } else if (ch === "{") {
      depth++;
    } else if (ch === "}") {
      depth--;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return null;
}

/** 尝试从 chunk 文本解析地图数据对象；不是地图数据 chunk 则返回 null */
function parseMapChunk(text) {
  // 形态 A：JSON.parse('...')（多数地图）
  const m = text.match(/JSON\.parse\('([\s\S]*)'\)\}\]\)/);
  if (m) {
    try {
      // 单引号 JS 字符串字面量 → 字符串（数据来自参考站构建产物，可信）
      const str = new Function(`return '${m[1]}';`)();
      const data = JSON.parse(str);
      if (data && typeof data.map === "string" && Array.isArray(data.markers)) return data;
    } catch {
      /* fallthrough */
    }
  }
  // 形态 B：exports={map:"...",...}（Abyss_Reshanta_B）
  const exp = text.indexOf("exports=");
  if (exp >= 0) {
    const brace = text.indexOf("{", exp);
    if (brace >= 0) {
      const objText = extractObjectLiteral(text, brace);
      if (objText && objText.includes("markers")) {
        try {
          const data = new Function(`return (${objText});`)();
          if (data && typeof data.map === "string" && Array.isArray(data.markers)) return data;
        } catch {
          /* ignore */
        }
      }
    }
  }
  return null;
}

async function collectMapData() {
  console.log("→ 抓取参考站 /maps 页面与 JS chunk …");
  const html = await fetchText(`${BASE}/maps`);
  const chunkRe = /\/_next\/static\/chunks\/[a-zA-Z0-9_.~-]+\.js/g;
  const initial = [...new Set(html.match(chunkRe) ?? [])];
  const seen = new Set();
  const queue = [...initial];
  const contents = new Map();

  while (queue.length) {
    const batch = queue.splice(0, 6).filter((u) => !seen.has(u));
    if (!batch.length) continue;
    batch.forEach((u) => seen.add(u));
    const results = await Promise.all(
      batch.map(async (u) => {
        try {
          return [u, await fetchText(BASE + u)];
        } catch (err) {
          console.warn(`  ! chunk 下载失败 ${u}: ${err.message}`);
          return [u, ""];
        }
      }),
    );
    for (const [u, text] of results) {
      contents.set(u, text);
      // 动态 chunk 引用（如 static/chunks/1xies3s6o-bz0.js）
      const dyn = text.match(/static\/chunks\/[a-zA-Z0-9_.~-]+\.js/g) ?? [];
      for (const d of dyn) {
        const u2 = `/_next/${d}`;
        if (!seen.has(u2)) queue.push(u2);
      }
    }
  }
  console.log(`  已检查 ${contents.size} 个 chunk`);

  const maps = {};
  for (const text of contents.values()) {
    if (!text.includes("markers") || !text.includes("categories")) continue;
    const data = parseMapChunk(text);
    if (data && MAPS[data.map]) {
      maps[data.map] = data;
      console.log(`  ✓ ${data.map}: ${data.markers.length} markers`);
    }
  }
  for (const key of Object.keys(MAPS)) {
    if (!MAPS[key] || maps[key]) continue;
    if (key.endsWith("_Starter")) continue; // 新手图无数据（参考站同样为空）
    throw new Error(`未解析到地图数据：${key}`);
  }
  return maps;
}

function slimMapData(data) {
  return {
    map: data.map,
    faction: data.faction,
    cols: data.cols,
    rows: data.rows,
    tile: data.tile,
    categories: data.categories,
    // 去掉 markers[].p（R2 远程截图，1,043 张 ~100MB；v1 弹窗不展示）
    markers: data.markers.map((m) => {
      if (!("p" in m)) return m;
      const rest = { ...m };
      delete rest.p;
      return rest;
    }),
    regions: data.regions ?? [],
    drops: data.drops ?? {},
  };
}

async function syncMapData(maps) {
  await ensureDir(DATA_DIR);
  const summary = {};
  for (const [key, raw] of Object.entries(maps)) {
    const cfg = MAPS[key];
    if (raw.cols !== cfg.cols || raw.rows !== cfg.rows || raw.tile !== cfg.tile) {
      throw new Error(
        `${key} 网格不一致：数据 ${raw.cols}x${raw.rows}@${raw.tile} vs 配置 ${cfg.cols}x${cfg.rows}@${cfg.tile}`,
      );
    }
    const slim = slimMapData(raw);
    const file = path.join(DATA_DIR, `${key}.json`);
    const json = JSON.stringify(slim);
    await fsp.writeFile(file, json);
    const hiddenCubes = slim.markers.filter((m) => m.s === "hiddenCube").length;
    summary[key] = {
      markers: slim.markers.length,
      hiddenCubes,
      regions: slim.regions.length,
      drops: Object.keys(slim.drops).length,
      dataBytes: Buffer.byteLength(json),
    };
    console.log(
      `  ✓ data/${key}.json  ${(Buffer.byteLength(json) / 1024).toFixed(0)} KB · ${slim.markers.length} markers · ${hiddenCubes} cubes`,
    );
  }
  return summary;
}

/* ------------------------------------------------------------------ *
 * 2. 隐藏方块奖励数据（从 /maps/hidden-cubes 页面解析）
 * ------------------------------------------------------------------ */

async function syncCubeRewards() {
  console.log("→ 解析隐藏方块奖励数据 …");
  const html = await fetchText(`${BASE}/maps/hidden-cubes`);
  const body = html.replace(/<script[\s\S]*?<\/script>/g, "");
  const pat =
    /href="\/database\/items\/(\d+)">[\s\S]*?<img src="\/api\/icon\/items\/\1" alt="([^"]+)"[\s\S]*?<span class="block truncate[^"]*">([^<]+)<\/span><span class="text-\[0\.7rem\]" style="color:(#[0-9a-fA-F]+)">([^<]+)<!-- --> · <!-- -->([^<]+)<\/span>/g;
  const items = [];
  const seen = new Set();
  let m;
  while ((m = pat.exec(body))) {
    const id = m[1];
    if (seen.has(id)) continue;
    seen.add(id);
    const decode = (s) =>
      s
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#x27;|&#39;/g, "'");
    items.push({
      id,
      name: decode(m[3]),
      rarity: m[5],
      color: m[4],
      category: decode(m[6]),
    });
  }
  if (!items.length) throw new Error("未解析到隐藏方块奖励物品");

  const totalMatch = body.match(/can reward[\s\S]{0,200}?children":(\d+)\}?\]?[\s\S]{0,80}?different items/);
  const totalItems = totalMatch ? Number(totalMatch[1]) : 40;

  const rarityCounts = {};
  const chipRe =
    />(\d+)<!-- --> <!-- -->(Epic|Unique|Rare|Common|Special)<\/span>/g;
  let c;
  while ((c = chipRe.exec(body))) {
    rarityCounts[c[2]] = Number(c[1]);
  }

  const out = {
    source: `${BASE}/maps/hidden-cubes`,
    extractedAt: new Date().toISOString().slice(0, 10),
    totalItems,
    shownItems: items.length,
    rarityCounts,
    items,
  };
  await ensureDir(path.dirname(CUBE_REWARDS_FILE));
  await fsp.writeFile(CUBE_REWARDS_FILE, JSON.stringify(out, null, 2) + "\n");
  console.log(
    `  ✓ cube-rewards.json  ${items.length} items · total ${totalItems} · chips ${JSON.stringify(rarityCounts)}`,
  );
  return out;
}

/* ------------------------------------------------------------------ *
 * 3. 瓦片：下载原图 + sharp 重压
 * ------------------------------------------------------------------ */

function tileFileName(map, col, row) {
  return `${map}_${String(col).padStart(2, "0")}_${String(row).padStart(2, "0")}.webp`;
}

async function compressTile(originalFile, outFile, quality) {
  await fsp.mkdir(path.dirname(outFile), { recursive: true });
  await sharp(originalFile, { limitInputPixels: false })
    .webp({ quality, effort: 4 })
    .toFile(outFile);
}

async function syncTiles({ recompressOnly }) {
  console.log(
    `→ 瓦片：${recompressOnly ? "仅重压本地原图" : "下载原图 + 重压"}（webp q${TILE_QUALITY}）…`,
  );
  const jobs = [];
  for (const [map, cfg] of Object.entries(MAPS)) {
    for (let col = 0; col < cfg.cols; col++) {
      for (let row = 0; row < cfg.rows; row++) {
        const file = tileFileName(map, col, row);
        jobs.push({
          map,
          file,
          original: path.join(ORIGINAL_TILES_DIR, map, file),
          out: path.join(TILES_DIR, map, file),
          url: `${BASE}/api/map-tile/${map}/${file}`,
        });
      }
    }
  }
  let downloaded = 0;
  let origBytes = 0;
  let outBytes = 0;
  let failed = 0;
  await mapLimit(jobs, CONCURRENCY, async (job) => {
    try {
      if (!recompressOnly && !fs.existsSync(job.original)) {
        const buf = await fetchBuffer(job.url);
        await fsp.mkdir(path.dirname(job.original), { recursive: true });
        await fsp.writeFile(job.original, buf);
        downloaded++;
      }
      if (!fs.existsSync(job.original)) throw new Error("缺少原图");
      const origSize = (await fsp.stat(job.original)).size;
      await compressTile(job.original, job.out, TILE_QUALITY);
      const outSize = (await fsp.stat(job.out)).size;
      origBytes += origSize;
      outBytes += outSize;
    } catch (err) {
      failed++;
      console.warn(`  ! 瓦片失败 ${job.map}/${job.file}: ${err.message}`);
    }
  });
  console.log(
    `  瓦片 ${jobs.length - failed}/${jobs.length} · 新下载 ${downloaded} · 原图 ${(origBytes / 1024 / 1024).toFixed(1)} MB → 压缩 ${(outBytes / 1024 / 1024).toFixed(1)} MB`,
  );
  if (failed) throw new Error(`瓦片失败 ${failed} 张`);
  return { tiles: jobs.length, origBytes, outBytes };
}

/* ------------------------------------------------------------------ *
 * 4. 图标 / 立绘 / 物品图标
 * ------------------------------------------------------------------ */

async function downloadAsset(url, dest, referer) {
  if (fs.existsSync(dest) && (await fsp.stat(dest)).size > 0) return false;
  const buf = await fetchBuffer(url, { referer });
  await fsp.mkdir(path.dirname(dest), { recursive: true });
  await fsp.writeFile(dest, buf);
  return true;
}

async function syncIconsAndPortraits(maps) {
  console.log("→ 图标 / 立绘 …");
  const icons = new Set();
  const portraits = new Set();
  for (const data of Object.values(maps)) {
    for (const cat of data.categories) {
      for (const st of cat.subtypes) if (st.icon) icons.add(st.icon);
    }
    for (const m of data.markers) if (m.por) portraits.add(m.por);
  }
  let n = 0;
  await mapLimit([...icons], CONCURRENCY, async (icon) => {
    const ok = await downloadAsset(
      `${BASE}/maps-assets/${icon}`,
      path.join(ICONS_DIR, icon),
    );
    if (ok) n++;
  });
  let p = 0;
  await mapLimit([...portraits], CONCURRENCY, async (por) => {
    const ok = await downloadAsset(
      `${BASE}/maps-assets/${por}`,
      path.join(PORTRAITS_DIR, por),
    );
    if (ok) p++;
  });
  console.log(`  ✓ 子类图标 ${icons.size} 个（新下载 ${n}）· 立绘 ${portraits.size} 个（新下载 ${p}）`);
  return { icons: icons.size, portraits: portraits.size };
}

async function syncItemIcons(cubeRewards) {
  console.log("→ 奖励物品图标 …");
  let n = 0;
  await mapLimit(cubeRewards.items, CONCURRENCY, async (item) => {
    const ok = await downloadAsset(
      `${BASE}/api/icon/items/${item.id}`,
      path.join(ITEMS_DIR, `${item.id}.webp`),
      `${BASE}/maps/hidden-cubes`,
    );
    if (ok) n++;
  });
  console.log(`  ✓ 物品图标 ${cubeRewards.items.length} 个（新下载 ${n}）`);
  return cubeRewards.items.length;
}

/* ------------------------------------------------------------------ *
 * 5. manifest
 * ------------------------------------------------------------------ */

async function readJsonIfExists(file) {
  try {
    return JSON.parse(await fsp.readFile(file, "utf8"));
  } catch {
    return null;
  }
}

function dirSize(dir) {
  if (!fs.existsSync(dir)) return 0;
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) total += dirSize(p);
    else total += fs.statSync(p).size;
  }
  return total;
}

async function writeManifest(maps, cubeRewards, tileInfo) {
  const prev = (await readJsonIfExists(MANIFEST_FILE)) ?? {};
  const dataStats = {};
  for (const [key, cfg] of Object.entries(MAPS)) {
    const file = path.join(DATA_DIR, `${key}.json`);
    const exists = fs.existsSync(file);
    let markers = 0;
    let hiddenCubes = 0;
    let regions = 0;
    let drops = 0;
    let dataBytes = 0;
    if (exists) {
      const parsed = JSON.parse(await fsp.readFile(file, "utf8"));
      markers = parsed.markers.length;
      hiddenCubes = parsed.markers.filter((m) => m.s === "hiddenCube").length;
      regions = parsed.regions.length;
      drops = Object.keys(parsed.drops).length;
      dataBytes = fs.statSync(file).size;
    }
    dataStats[key] = {
      krTw: cfg.krTw,
      cols: cfg.cols,
      rows: cfg.rows,
      tile: cfg.tile,
      tiles: cfg.cols * cfg.rows,
      hasData: exists,
      markers,
      hiddenCubes,
      regions,
      drops,
      dataBytes,
    };
  }
  const cubeZones = CUBE_ZONE_MAPS.map((map) => ({
    map,
    hiddenCubes: dataStats[map]?.hiddenCubes ?? 0,
  }));
  const totals = {
    maps: Object.keys(MAPS).length,
    mapsWithData: Object.values(dataStats).filter((d) => d.hasData).length,
    markers: Object.values(dataStats).reduce((s, d) => s + d.markers, 0),
    hiddenCubes: cubeZones.reduce((s, z) => s + z.hiddenCubes, 0),
    tiles: Object.values(dataStats).reduce((s, d) => s + d.tiles, 0),
  };
  const manifest = {
    source: BASE,
    sourceUrl: `${BASE}/maps`,
    extractedAt: prev.extractedAt ?? new Date().toISOString().slice(0, 10),
    syncedAt: new Date().toISOString().slice(0, 10),
    tileQuality: TILE_QUALITY,
    dataNote:
      "数据提取自 aion2hub.com（非官方整理）。Eltnen / Morheim / Chaotic Middle Reshanta 来自韩台服客户端 v110（2026-09-09）；Eltnen、Morheim 为第一章区域，国服/国际服尚未开放。",
    cubeRewardsTotal: cubeRewards?.totalItems ?? 40,
    cubeRewardsShown: cubeRewards?.shownItems ?? 32,
    cubeZones,
    totals,
    maps: dataStats,
    tileBytes: tileInfo?.outBytes ?? prev.tileBytes ?? dirSize(TILES_DIR),
    originalTileBytes: tileInfo?.origBytes ?? prev.originalTileBytes ?? dirSize(ORIGINAL_TILES_DIR),
    publicBytes: dirSize(PUBLIC_MAPS_DIR),
  };
  await ensureDir(path.dirname(MANIFEST_FILE));
  await fsp.writeFile(MANIFEST_FILE, JSON.stringify(manifest, null, 2) + "\n");
  console.log(
    `✓ manifest：${totals.mapsWithData} 图有数据 · ${totals.markers} 标记 · ${totals.hiddenCubes} 方块 · ${totals.tiles} 瓦片 · public/maps ${(manifest.publicBytes / 1024 / 1024).toFixed(1)} MB（原图 ${(manifest.originalTileBytes / 1024 / 1024).toFixed(1)} MB）`,
  );
}

/* ------------------------------------------------------------------ *
 * main
 * ------------------------------------------------------------------ */

async function main() {
  const recompressOnly = args.has("--recompress");
  const maps = skip("data") || recompressOnly ? null : await collectMapData();
  let cubeRewards = null;
  if (maps && !skip("data")) {
    await syncMapData(maps);
    cubeRewards = await syncCubeRewards();
  }
  let tileInfo = null;
  if (!skip("tiles")) {
    tileInfo = await syncTiles({ recompressOnly });
  }
  if (maps) {
    if (!skip("icons")) await syncIconsAndPortraits(maps);
    const rewards =
      cubeRewards ?? (await readJsonIfExists(CUBE_REWARDS_FILE)) ?? { items: [] };
    if (!skip("items") && rewards.items?.length) await syncItemIcons(rewards);
  }
  await writeManifest(maps, cubeRewards, tileInfo);
  console.log("完成。");
}

main().catch((err) => {
  console.error("同步失败：", err);
  process.exit(1);
});
