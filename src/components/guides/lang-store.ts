"use client";

export type GuidesLang = "zh" | "en";

const STORAGE_KEY = "aion2-guides-lang";
const EVENT = "aion2:guides-lang";

/**
 * 攻略模块语言状态（外部 store + useSyncExternalStore）。
 * 真相源 = <html data-guides-lang>（由 root layout 首帧脚本按 localStorage 预设，默认中文）。
 * 切换 = 改 html 属性 + localStorage + 派发自定义事件；CSS 按属性切换中/英两套内容。
 */
export function getLangSnapshot(): GuidesLang {
  if (typeof document === "undefined") return "zh";
  return document.documentElement.getAttribute("data-guides-lang") === "en"
    ? "en"
    : "zh";
}

export function getLangServerSnapshot(): GuidesLang {
  return "zh";
}

export function subscribeLang(listener: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) listener();
  };
  window.addEventListener(EVENT, listener);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function setLang(lang: GuidesLang): void {
  const root = document.documentElement;
  if (lang === "en") root.setAttribute("data-guides-lang", "en");
  else root.removeAttribute("data-guides-lang");
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event(EVENT));
}
