"use client";

import { useEffect, useRef } from "react";
import type * as LeafletNS from "leaflet";
import type { MapData, MapMarker, MapSubtype } from "@/data/maps/types";
import {
  CATEGORY_PIN_VAR,
  CREATURE_FAMILIES,
  CREATURE_FAMILY_LABEL,
  RANK_LABEL,
  isCompletable,
  regionKeyToName,
  subtypeLabel,
} from "@/data/maps/meta";
import type { FocusRequest, MapFilter } from "./explorer-store";

type LeafletModule = typeof LeafletNS;

interface MapCanvasProps {
  data: MapData;
  filter: MapFilter;
  progress: Set<string>;
  matchIds: Set<string> | null;
  focusRequest: FocusRequest | null;
  onToggleComplete: (id: string) => void;
}

interface LatestProps {
  filter: MapFilter;
  progress: Set<string>;
  matchIds: Set<string> | null;
  focusRequest: FocusRequest | null;
  onToggleComplete: (id: string) => void;
}

interface Entry {
  m: MapMarker;
  layer: LeafletNS.Layer;
  isMarker: boolean;
  visible: boolean;
  subtype?: MapSubtype;
}

interface Engine {
  map: LeafletNS.Map;
  entries: Entry[];
  byId: Map<string, Entry>;
  regionGroup: LeafletNS.LayerGroup | null;
  popupOpen: Entry | null;
  handledFocusSeq: number;
  apply: (
    filter: MapFilter,
    progress: Set<string>,
    matchIds: Set<string> | null,
  ) => void;
  focus: (entry: Entry) => void;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => {
    switch (c) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      default:
        return "&#39;";
    }
  });
}

const FAMILY_COLOR = new Map(CREATURE_FAMILIES.map((f) => [f.key, f.color]));

function buildPopupHtml(
  m: MapMarker,
  data: MapData,
  subtype: MapSubtype | undefined,
  done: boolean,
): string {
  const isMob = m.c === "monster" || m.c === "npc";
  const parts: string[] = [];
  if (isMob) {
    if (typeof m.lv === "number") parts.push(`Lv ${m.lv}`);
    if (m.rank && m.rank !== "normal") parts.push(RANK_LABEL[m.rank]);
    if (m.c === "monster" && m.ct) {
      parts.push(CREATURE_FAMILY_LABEL[m.ct] ?? m.ct);
    }
    if (m.c === "npc") parts.push("NPC");
  } else {
    parts.push(subtype ? subtypeLabel(subtype) : m.s);
    if (m.r) parts.push(regionKeyToName(m.r));
  }
  const dotColor = CATEGORY_PIN_VAR[m.c] ?? "var(--c-map-pin-location)";
  const portrait = m.por
    ? `<img class="amp-portrait" src="/maps/portraits/${encodeURI(m.por)}" alt="" loading="lazy" />`
    : "";
  const drops = m.k ? (data.drops[m.k] ?? []) : [];
  const dropsHtml = drops.length
    ? `<div class="amp-drops"><div class="amp-drops-h">掉落 · Drops</div><div class="amp-drops-list">${drops
        .map((d) => `<span>${escapeHtml(d)}</span>`)
        .join("")}</div></div>`
    : "";
  const canComplete = subtype ? isCompletable(subtype) : false;
  const btn = canComplete
    ? `<button type="button" class="amp-complete${done ? " is-done" : ""}">${
        done ? "✓ 已完成" : "标记完成"
      }</button>`
    : "";
  return (
    `<div class="amp">` +
    `<div class="amp-head">${portrait}<div>` +
    `<div class="amp-title">${escapeHtml(m.nameZh ?? m.n)}</div>` +
    `<div class="amp-meta"><span class="amp-dot" style="background:${dotColor}"></span>${parts
      .map(escapeHtml)
      .join(" · ")}</div>` +
    `</div></div>` +
    dropsHtml +
    btn +
    `</div>`
  );
}

function buildEngine(
  L: LeafletModule,
  container: HTMLElement,
  data: MapData,
  latestRef: { current: LatestProps },
): Engine {
  const W = data.cols * data.tile;
  const H = data.rows * data.tile;
  const bounds = L.latLngBounds([0, 0], [H, W]);

  const map = L.map(container, {
    crs: L.CRS.Simple,
    minZoom: -5,
    maxZoom: 2,
    zoomSnap: 0.25,
    zoomDelta: 0.5,
    wheelPxPerZoomLevel: 90,
    attributionControl: false,
    zoomControl: true,
    preferCanvas: true,
    maxBounds: bounds.pad(0.15),
    maxBoundsViscosity: 0.8,
  });

  const style = getComputedStyle(document.documentElement);
  const cssVar = (name: string, fallback: string) =>
    style.getPropertyValue(name).trim() || fallback;
  const regionColor = cssVar("--c-map-region", "rgba(255,255,255,0.4)");

  // 瓦片：每格一个 imageOverlay（与参考站一致，坐标按行翻转）
  for (let col = 0; col < data.cols; col++) {
    for (let row = 0; row < data.rows; row++) {
      const file = `${data.map}_${String(col).padStart(2, "0")}_${String(row).padStart(2, "0")}.webp`;
      L.imageOverlay(`/maps/tiles/${data.map}/${file}`, [
        [H - (row + 1) * data.tile, col * data.tile],
        [H - row * data.tile, (col + 1) * data.tile],
      ]).addTo(map);
    }
  }
  map.fitBounds(bounds, { padding: [10, 10] });

  // 区域边界 + 区域名标签
  const regionGroup = L.layerGroup();
  for (const region of data.regions) {
    let regionBounds: LeafletNS.LatLngBounds | null = null;
    for (const border of region.borders) {
      const latlngs = border.map(([x, y]) => [y, x] as [number, number]);
      const poly = L.polygon(latlngs, {
        color: regionColor,
        weight: 1.5,
        opacity: 0.9,
        fill: false,
        dashArray: "5 6",
        interactive: false,
      });
      poly.addTo(regionGroup);
      regionBounds = regionBounds
        ? regionBounds.extend(poly.getBounds())
        : poly.getBounds();
    }
    if (regionBounds && region.name) {
      const label = L.marker(regionBounds.getCenter(), {
        icon: L.divIcon({
          className: "region-label-anchor",
          html: "",
          iconSize: [0, 0],
        }),
        interactive: false,
        keyboard: false,
      });
      label.bindTooltip(
        `<span class="rl-text">${escapeHtml(region.name)}</span>`,
        {
          permanent: true,
          direction: "center",
          className: "region-label",
          opacity: 1,
        },
      );
      label.addTo(regionGroup);
    }
  }

  const subtypeMap = new Map<string, MapSubtype>();
  for (const cat of data.categories) {
    for (const st of cat.subtypes) subtypeMap.set(`${cat.name}/${st.key}`, st);
  }

  const renderer = L.canvas({ padding: 0.5 });
  const entries: Entry[] = [];
  const byId = new Map<string, Entry>();

  for (const m of data.markers) {
    const subtype = subtypeMap.get(`${m.c}/${m.s}`);
    const isMobLike = m.c === "monster" || m.c === "npc";
    let layer: LeafletNS.Layer;
    let isMarker = true;

    if (m.por) {
      const size =
        m.rank === "named" ? 40 : m.rank === "elite" ? 32 : 26;
      const icon = L.divIcon({
        className: `mob-pin mob-${m.rank ?? "normal"}`,
        html: `<img src="/maps/portraits/${encodeURI(m.por)}" alt="" loading="lazy" />`,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
      });
      layer = L.marker([m.y, m.x], {
        icon,
        title: m.nameZh ?? m.n,
        riseOnHover: true,
      });
    } else if (isMobLike) {
      const family = m.ct ?? "Special";
      const radius = m.rank === "named" ? 6 : m.rank === "elite" ? 5 : 3.5;
      layer = L.circleMarker([m.y, m.x], {
        renderer,
        radius,
        color:
          m.rank === "named"
            ? cssVar("--c-map-pin-location", "#e3bd6e")
            : m.rank === "elite"
              ? cssVar("--c-map-pin-collection", "#b6a0ff")
              : cssVar("--c-map-pin-ring", "rgba(4,7,15,0.85)"),
        weight: m.rank && m.rank !== "normal" ? 1.5 : 0.75,
        fillColor: FAMILY_COLOR.get(family) ?? "#e0708a",
        fillOpacity: 0.85,
      });
      isMarker = false;
    } else if (subtype?.icon) {
      const base = Math.max(16, Math.round(26 * (subtype.scale ?? 1)));
      const icon = L.divIcon({
        className: "aion-pin",
        html: `<img src="/maps/icons/${encodeURI(subtype.icon)}" alt="" loading="lazy" />`,
        iconSize: [base, base],
        iconAnchor: [base / 2, base / 2],
      });
      layer = L.marker([m.y, m.x], {
        icon,
        title: m.nameZh ?? m.n,
        riseOnHover: true,
      });
    } else {
      const color = CATEGORY_PIN_VAR[m.c] ?? "var(--c-map-pin-location)";
      const icon = L.divIcon({
        className: "aion-dot",
        html: `<span style="background:${color};color:${color}"></span>`,
        iconSize: [12, 12],
        iconAnchor: [6, 6],
      });
      layer = L.marker([m.y, m.x], {
        icon,
        title: m.nameZh ?? m.n,
        riseOnHover: true,
      });
    }

    const entry: Entry = {
      m,
      layer,
      isMarker,
      visible: false,
      subtype,
    };
    entries.push(entry);
    byId.set(m.id, entry);
  }

  const engine: Engine = {
    map,
    entries,
    byId,
    regionGroup,
    popupOpen: null,
    handledFocusSeq: 0,
    apply: () => {},
    focus: () => {},
  };

  const openPopup = (entry: Entry) => {
    const { progress, onToggleComplete } = latestRef.current;
    const popup = L.popup({
      minWidth: 180,
      maxWidth: 280,
      autoPanPadding: [28, 28],
    })
      .setLatLng([entry.m.y, entry.m.x])
      .setContent(
        buildPopupHtml(
          entry.m,
          data,
          entry.subtype,
          progress.has(entry.m.id),
        ),
      )
      .openOn(map);
    engine.popupOpen = entry;
    popup.on("remove", () => {
      if (engine.popupOpen === entry) engine.popupOpen = null;
    });
    const btn = popup
      .getElement()
      ?.querySelector<HTMLButtonElement>(".amp-complete");
    if (btn) {
      btn.addEventListener("click", () => {
        onToggleComplete(entry.m.id);
      });
    }
  };

  for (const e of entries) {
    e.layer.on("click", () => openPopup(e));
  }

  engine.apply = (filter, progress, matchIds) => {
    const searchOn = matchIds !== null;
    for (const e of entries) {
      const key = `${e.m.c}/${e.m.s}`;
      let visible = searchOn
        ? matchIds.has(e.m.id)
        : filter.catOn.has(e.m.c) && !filter.subOff.has(key);
      const done = progress.has(e.m.id);
      if (!filter.showCompleted && done) visible = false;
      if (visible !== e.visible) {
        if (visible) map.addLayer(e.layer);
        else map.removeLayer(e.layer);
        e.visible = visible;
      }
      if (visible) {
        if (e.isMarker) {
          (e.layer as LeafletNS.Marker).setOpacity(done ? 0.45 : 1);
        } else {
          (e.layer as LeafletNS.CircleMarker).setStyle({
            opacity: done ? 0.35 : 0.9,
            fillOpacity: done ? 0.3 : 0.85,
          });
        }
      }
    }
    if (regionGroup) {
      if (filter.showRegions) {
        if (!map.hasLayer(regionGroup)) regionGroup.addTo(map);
      } else if (map.hasLayer(regionGroup)) {
        map.removeLayer(regionGroup);
      }
    }
    // 弹窗开着时同步「标记完成」按钮状态
    if (engine.popupOpen) {
      const btn = map
        .getContainer()
        .querySelector<HTMLButtonElement>(".amp-complete");
      if (btn) {
        const done = progress.has(engine.popupOpen.m.id);
        btn.classList.toggle("is-done", done);
        btn.textContent = done ? "✓ 已完成" : "标记完成";
      }
    }
  };

  engine.focus = (entry) => {
    const zoom = Math.max(map.getZoom(), -1.25);
    map.setView([entry.m.y, entry.m.x], zoom, { animate: true });
    openPopup(entry);
  };

  return engine;
}

export function MapCanvas({
  data,
  filter,
  progress,
  matchIds,
  focusRequest,
  onToggleComplete,
}: MapCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const latestRef = useRef<LatestProps>({
    filter,
    progress,
    matchIds,
    focusRequest,
    onToggleComplete,
  });

  useEffect(() => {
    latestRef.current = {
      filter,
      progress,
      matchIds,
      focusRequest,
      onToggleComplete,
    };
  }, [filter, progress, matchIds, focusRequest, onToggleComplete]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let cancelled = false;
    let engine: Engine | null = null;

    (async () => {
      const mod = await import("leaflet");
      const L = ((mod as { default?: LeafletModule }).default ??
        (mod as unknown as LeafletModule)) as LeafletModule;
      if (cancelled) return;
      engine = buildEngine(L, container, data, latestRef);
      engineRef.current = engine;
      const cur = latestRef.current;
      engine.apply(cur.filter, cur.progress, cur.matchIds);
      const fr = cur.focusRequest;
      if (fr && engine.handledFocusSeq !== fr.seq) {
        const entry = engine.byId.get(fr.id);
        if (entry) {
          engine.handledFocusSeq = fr.seq;
          engine.focus(entry);
        }
      }
    })();

    return () => {
      cancelled = true;
      if (engine) engine.map.remove();
      engineRef.current = null;
    };
  }, [data]);

  useEffect(() => {
    engineRef.current?.apply(filter, progress, matchIds);
  }, [filter, progress, matchIds]);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || !focusRequest) return;
    if (engine.handledFocusSeq === focusRequest.seq) return;
    const entry = engine.byId.get(focusRequest.id);
    if (!entry) return;
    engine.handledFocusSeq = focusRequest.seq;
    engine.focus(entry);
  }, [focusRequest]);

  return (
    <div
      ref={containerRef}
      className="h-full w-full"
      role="application"
      aria-label="交互式地图"
    />
  );
}
