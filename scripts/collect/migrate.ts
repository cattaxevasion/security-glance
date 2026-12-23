// 저장된 기사를 지금 형식으로 바꾼다. 90일치가 그대로 이어지므로, 필드를 더하거나 바꾸면 여기서 예전 기사를 채운다.
// index.ts는 불러오기만 해도 수집이 시작되므로, 테스트할 수 있게 따로 둔다.
import type { NewsItem } from "../../shared/types";
import { cvesIn, repairCves, tidyJa } from "./facts";
import type { Source } from "./rss";
import { EXCLUDED_NATURE } from "./summarize";
import { decodeEntities } from "./util";

export type LegacyNewsItem = Omit<NewsItem, "sourceRegion" | "regions" | "titleEn" | "summaryEn"> & {
  titleEn?: string;
  summaryEn?: string[];
  sourceRegion: string;
  regions: string[];
  summary?: string[];
  socPoint?: string | null;
};

/**
 * 이전 형식을 지금 형식으로 바꾼다.
 * - summary/socPoint → summaryKo (SOC 포인트 삭제)
 * - 업계 동향 기사 삭제
 * - 한국 범위 제외(2026-10-15): 한국 매체 기사 삭제, 지역에서 KR 제거
 * - sourceKind, techniques, iocTypes 기본값
 * - 영어 필드(2026-10): 영어 매체 기사는 원제목이 곧 영어 제목, 나머지는 빈 값 (채우기 단계가 채운다)
 * - 한국어 요약이 빈 기사 삭제 (모델이 빈 요약을 돌려준 것. 피드에 아직 있으면 새 기사로 다시 요약된다)
 * - 제목에 남은 HTML 문자 참조(&#x5b; 등)를 글자로
 * - 요약의 잘린 CVE 번호와 「〜したである」를 바로잡기 (facts.ts)
 */
export function migrate(items: LegacyNewsItem[], sources: Source[]): NewsItem[] {
  const dropped = { nature: 0, korea: 0, url: 0, empty: 0 };
  const out: NewsItem[] = [];
  for (const { summary, socPoint: _socPoint, ...n } of items) {
    if (n.nature === EXCLUDED_NATURE) {
      dropped.nature++;
      continue;
    }
    if (n.sourceRegion === "KR") {
      dropped.korea++;
      continue;
    }
    // http·https가 아닌 주소는 화면 링크로 쓰지 않는다
    if (!/^https?:\/\//i.test(n.url)) {
      dropped.url++;
      continue;
    }
    const summaryKo = n.summaryKo ?? summary ?? [];
    if (!summaryKo.length) {
      dropped.empty++;
      continue;
    }
    const regions = n.regions.filter((r): r is NewsItem["regions"][number] => r === "INTL" || r === "JP");
    const src = sources.find((s) => s.id === n.sourceId);
    const cves = [...(n.entities?.cves ?? []), ...cvesIn(n.title)];
    out.push({
      ...n,
      title: decodeEntities(n.title),
      titleKo: decodeEntities(n.titleKo),
      titleJa: decodeEntities(n.titleJa ?? ""),
      sourceRegion: n.sourceRegion as NewsItem["sourceRegion"],
      sourceKind: n.sourceKind ?? src?.kind ?? "news",
      regions: regions.length ? regions : ["INTL"],
      summaryKo: summaryKo.map((s) => repairCves(s, cves)),
      summaryJa: (n.summaryJa ?? []).map((s) => tidyJa(repairCves(s, cves))),
      titleEn: decodeEntities(n.titleEn || (src?.lang === "en" ? n.title : "")),
      summaryEn: (n.summaryEn ?? []).map((s) => repairCves(s, cves)),
      techniques: n.techniques ?? [],
      iocTypes: n.iocTypes ?? [],
    });
  }
  if (dropped.nature) console.log(`기존 업계 동향 기사 ${dropped.nature}건 삭제`);
  if (dropped.korea) console.log(`한국 매체 기사 ${dropped.korea}건 삭제`);
  if (dropped.url) console.log(`http·https가 아닌 주소의 기사 ${dropped.url}건 삭제`);
  if (dropped.empty) console.log(`한국어 요약이 빈 기사 ${dropped.empty}건 삭제 (피드에 있으면 다시 요약)`);
  return out;
}
