// 같은 글이 다른 주소로 다시 들어오는 것을 막는다. 기사 id는 주소에서 만들어서, 출처가 주소를 바꾸면 새 기사로 보인다.
// 2026-12-21에 ESET이 블로그를 eset.com으로 옮기면서 13건이 두 번 수집돼 서로 다른 토픽이 됐다.
import type { NewsItem, Topic } from "../../shared/types";
import { fetchText } from "./util";

/** 정기 공지(JPCERT Weekly Report 등)는 제목이 같아도 다른 글이고 2주 이상 떨어져 있다. 옮긴 글은 게시일이 그대로다 */
const SAME_POST_MS = 2 * 86400_000;

const normTitle = (s: string) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "");

/** 주소의 마지막 부분. 낱말이 4개 이상 이어진 것만 (wr261021.html, 141332 같은 번호는 글을 구분하지 못한다) */
function slug(url: string): string | null {
  const last = new URL(url).pathname.split("/").filter(Boolean).at(-1) ?? "";
  return last.split("-").filter((w) => /[a-z]/i.test(w)).length >= 4 ? last.toLowerCase() : null;
}

type Post = Pick<NewsItem, "sourceId" | "title" | "url" | "publishedAt">;

/** 같은 출처가 같은 때 낸, 제목이나 주소 끝이 같은 글인가 */
export function samePost(a: Post, b: Post): boolean {
  if (a.sourceId !== b.sourceId) return false;
  if (Math.abs(Date.parse(a.publishedAt) - Date.parse(b.publishedAt)) > SAME_POST_MS) return false;
  if (normTitle(a.title) === normTitle(b.title)) return true;
  const s = slug(a.url);
  return s !== null && s === slug(b.url);
}

/** 이미 있는 글 가운데 같은 글을 찾는다 */
export const findSamePost = <T extends Post>(x: Post, posts: T[]): T | undefined => posts.find((p) => samePost(p, x));

/** 저장된 기사에서 중복을 뺀다. 먼저 수집한 쪽을 남긴다 (토픽과 공유 주소가 그 기사에 이어져 있다) */
export function splitDuplicates(news: NewsItem[]): { kept: NewsItem[]; dropped: { item: NewsItem; keep: NewsItem }[] } {
  const bySource = new Map<string, NewsItem[]>();
  const dropped: { item: NewsItem; keep: NewsItem }[] = [];
  for (const n of [...news].sort((a, b) => a.collectedAt.localeCompare(b.collectedAt))) {
    const mine = bySource.get(n.sourceId) ?? [];
    const keep = findSamePost(n, mine);
    if (keep) dropped.push({ item: n, keep });
    else bySource.set(n.sourceId, [...mine, n]);
  }
  const gone = new Set(dropped.map((d) => d.item.id));
  return { kept: news.filter((n) => !gone.has(n.id)), dropped };
}

/** 중복 기사만 있던 토픽의 id를 남긴 기사의 토픽에 별칭으로 잇는다 (공유 링크와 브리핑이 예전 id로도 열리게) */
export function linkDuplicateTopics(topics: Topic[], dropped: { item: NewsItem; keep: NewsItem }[]): void {
  const gone = new Map(dropped.map((d) => [d.item.id, d.keep.id]));
  for (const t of topics) {
    if (!t.articleIds.length || !t.articleIds.every((id) => gone.has(id))) continue;
    const into = topics.find((x) => x !== t && x.articleIds.includes(gone.get(t.articleIds[0])!));
    if (into) into.aliases = [...new Set([...(into.aliases ?? []), t.id, ...(t.aliases ?? [])])];
  }
}

/** 남긴 글의 주소가 사라졌으면(404·410) 새 주소로 바꾼다. id는 그대로 둔다 */
export async function followMove(keep: NewsItem, newUrl: string): Promise<boolean> {
  try {
    await fetchText(keep.url, 15_000);
  } catch (e) {
    if (!/HTTP (404|410)\b/.test(String(e))) return false; // 차단·일시 오류로는 바꾸지 않는다
    keep.url = newUrl;
    return true;
  }
  return false;
}
