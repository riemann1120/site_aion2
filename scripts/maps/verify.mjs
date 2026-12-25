#!/usr/bin/env node
/**
 * 地图静态资源校验（maps_system.md §九 质量闸门）
 * 用法：node scripts/maps/verify.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const PUBLIC = path.join(ROOT, "public/maps");
const ORIGINAL_TILES = path.join(ROOT, "assets/maps/tiles-original");
const MANIFEST = path.join(ROOT, "src/data/maps/manifest.json");
const CUBES = path.join(ROOT, "src/data/maps/cube-rewards.json");

const errors = [];
const fail = (msg) => errors.push(msg);

const manifest = JSON.parse(fs.readFileSync(MANIFEST, "utf8"));
const cubes = JSON.parse(fs.readFileSync(CUBES, "utf8"));

let totalMarkers = 0;
let totalCubes = 0;

for (const [map, info] of Object.entries(manifest.maps)) {
  const file = path.join(PUBLIC, "data", `${map}.json`);
  if (!fs.existsSync(file)) {
    fail(`${map}: 缺少数据文件 data/${map}.json`);
    continue;
  }
  const data = JSON.parse(fs.readFileSync(file, "utf8"));
  if (data.cols !== info.cols || data.rows !== info.rows || data.tile !== info.tile) {
    fail(`${map}: 网格与 manifest 不一致`);
  }
  if (data.markers.length !== info.markers) {
    fail(`${map}: markers 数量 ${data.markers.length} ≠ manifest ${info.markers}`);
  }
  totalMarkers += data.markers.length;

  // 坐标边界 + id 唯一
  const ids = new Set();
  const W = data.cols * data.tile;
  const H = data.rows * data.tile;
  for (const m of data.markers) {
    if (ids.has(m.id)) fail(`${map}: 重复 marker id ${m.id}`);
    ids.add(m.id);
    if (!(m.x >= 0 && m.x <= W && m.y >= 0 && m.y <= H)) {
      fail(`${map}: 坐标越界 ${m.id} (${m.x},${m.y})`);
    }
    if ("p" in m) fail(`${map}: 残留截图字段 p (${m.id})`);
  }

  // 子类图标
  for (const cat of data.categories) {
    for (const st of cat.subtypes) {
      if (st.icon && !fs.existsSync(path.join(PUBLIC, "icons", st.icon))) {
        fail(`${map}: 缺少子类图标 icons/${st.icon}`);
      }
    }
  }
  // 立绘
  for (const m of data.markers) {
    if (m.por && !fs.existsSync(path.join(PUBLIC, "portraits", m.por))) {
      fail(`${map}: 缺少立绘 portraits/${m.por}`);
    }
    if (m.k && !(m.k in data.drops)) {
      fail(`${map}: marker ${m.id} 引用了不存在的掉落 key ${m.k}`);
    }
  }
  // 瓦片
  for (let col = 0; col < data.cols; col++) {
    for (let row = 0; row < data.rows; row++) {
      const name = `${map}_${String(col).padStart(2, "0")}_${String(row).padStart(2, "0")}.webp`;
      const pub = path.join(PUBLIC, "tiles", map, name);
      const orig = path.join(ORIGINAL_TILES, map, name);
      if (!fs.existsSync(pub) || fs.statSync(pub).size === 0) fail(`${map}: 缺少瓦片 tiles/${map}/${name}`);
      if (!fs.existsSync(orig) || fs.statSync(orig).size === 0) {
        fail(`${map}: 缺少原图 assets/maps/tiles-original/${map}/${name}`);
      }
    }
  }
  const cubeCount = data.markers.filter((m) => m.s === "hiddenCube").length;
  if (cubeCount !== info.hiddenCubes) {
    fail(`${map}: hiddenCube 数量 ${cubeCount} ≠ manifest ${info.hiddenCubes}`);
  }
}

// 隐藏方块专题口径
for (const zone of manifest.cubeZones) {
  totalCubes += zone.hiddenCubes;
}
if (totalCubes !== 172) fail(`隐藏方块 3 区合计 ${totalCubes} ≠ 172`);
if (manifest.totals.markers !== totalMarkers) {
  fail(`标记总数 ${totalMarkers} ≠ manifest ${manifest.totals.markers}`);
}

// 奖励物品
if (cubes.items.length !== 32) fail(`奖励物品 ${cubes.items.length} ≠ 32`);
for (const item of cubes.items) {
  const icon = path.join(PUBLIC, "items", `${item.id}.webp`);
  if (!fs.existsSync(icon) || fs.statSync(icon).size === 0) {
    fail(`缺少奖励物品图标 items/${item.id}.webp`);
  }
}

if (errors.length) {
  console.error(`✗ 校验失败（${errors.length} 项）：`);
  for (const e of errors.slice(0, 50)) console.error("  - " + e);
  if (errors.length > 50) console.error(`  … 其余 ${errors.length - 50} 项省略`);
  process.exit(1);
}
console.log(
  `✓ 地图资源校验通过：${Object.keys(manifest.maps).length} 图 · ${totalMarkers} 标记 · ${totalCubes} 方块 · ${manifest.totals.tiles} 瓦片（含原图）· ${cubes.items.length} 奖励物品`,
);
