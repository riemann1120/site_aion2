import { notFound } from "next/navigation";
import { ArticleView } from "@/components/guides/ArticleView";
import { LEVELING_ARTICLES, getArticle } from "@/data/guides/catalog";
import { getGuidePair } from "@/lib/guides/content";

// 静态详情页：访问 params 属于阻塞式路由，显式退出 instant 校验（Next 16.5）
export const instant = false;

export function generateStaticParams() {
  return LEVELING_ARTICLES.map((a) => ({ slug: a.slug }));
}

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params) {
  const { slug } = await params;
  const article = getArticle("leveling", slug);
  if (!article) return { title: "升级指南未找到 · 永恒之塔2" };
  return {
    title: `${article.title.zh} · 升级指南`,
    description: article.desc.zh,
  };
}

export default async function LevelingArticlePage({ params }: Params) {
  const { slug } = await params;
  const article = getArticle("leveling", slug);
  if (!article) notFound();
  return <ArticleView article={article} blocks={getGuidePair(article.slug)} />;
}
