import Parser from "rss-parser";
import { SECURITY_KEYWORDS } from "../../shared/keywords";
import type { Region, SourceKind } from "../../shared/taxonomy";
import type { SourceStatus } from "../../shared/types";
import { cleanText, fetchText, MAX_FEED_BYTES, normalizeUrl } from "./util";

export interface Source {
  id: string;
  name: string;
  region: Region;
  lang: "en" | "ja" | "ko";
  kind: SourceKind;
  url: string;
  keywordFilter?: boolean;
}

export interface RawItem {
  url: string;
  title: string;
  snippet: string;
  publishedAt: string;
  source: Source;
}


const parser = new Parser();

// 시간대 표시가 없는 날짜(예: 데일리시큐 "2026-10-14 19:08:29")는 출처 지역의 현지 시각으로 본다.
// 그대로 Date에 넘기면 수집 서버(UTC) 기준으로 해석돼 한국·일본 기사가 9시간 미래로 저장된다.
const LOCAL_OFFSET: Record<Region, string> = { JP: "+09:00", INTL: "Z" };
const NAIVE = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}(?::\d{2})?)$/;

function parseDate(raw: string | undefined, source: Source): string {
  const now = Date.now();
  if (!raw) return new Date(now).toISOString();
  const m = raw.trim().match(NAIVE);
  const t = m ? Date.parse(`${m[1]}T${m[2]}${LOCAL_OFFSET[source.region]}`) : Date.parse(raw);
  if (isNaN(t)) return new Date(now).toISOString();
  // 피드 시계가 틀려 미래 시각이 오면 지금으로 자른다
  return new Date(Math.min(t, now)).toISOString();
}

const DAY = 86400_000;

/**
 * 피드가 살아 있는지 본다. 읽기에 성공해도 내용이 멈춘 피드가 있다
 * (ESET: 2026-11-17부터 한 달 넘게 '정상, 100건'인데 새 글이 없었다. 블로그 주소를 옮기는 중이었다).
 * 출처마다 글 쓰는 간격이 달라서, 최근 글들의 간격(중앙값)의 6배와 2주 중 긴 쪽을 넘으면 멈춘 것으로 본다.
 */
export function feedPace(dates: (string | undefined)[], now = Date.now()): { latestAt?: string; quiet?: boolean } {
  const times = dates
    .map((d) => (d ? Date.parse(d) : NaN))
    .filter((t) => Number.isFinite(t))
    .sort((a, b) => b - a)
    .slice(0, 20);
  if (!times.length) return {};
  const gaps = times
    .slice(1)
    .map((t, i) => times[i] - t)
    .sort((a, b) => a - b);
  const usual = gaps[Math.floor(gaps.length / 2)] ?? 0;
  const latest = Math.min(times[0], now);
  return { latestAt: new Date(latest).toISOString(), quiet: now - latest > Math.max(14 * DAY, usual * 6) };
}

export async function fetchFeeds(sources: Source[]): Promise<{ items: RawItem[]; statuses: SourceStatus[] }> {
  const items: RawItem[] = [];
  const statuses: SourceStatus[] = [];

  await Promise.all(
    sources.map(async (source) => {
      try {
        const xml = await fetchText(source.url, 30000, MAX_FEED_BYTES);
        const feed = await parser.parseString(xml);
        // 거르기 전의 글 전체로 본다 (우리가 다 제외한 것과 피드가 멈춘 것을 구분)
        const pace = feedPace(feed.items.map((e) => e.pubDate ?? e.isoDate));
        let count = 0;
        for (const entry of feed.items) {
          const url = entry.link ? normalizeUrl(entry.link) : "";
          const title = cleanText(entry.title);
          if (!url || !title) continue;
          const snippet = cleanText(entry.contentSnippet ?? entry.summary ?? "").slice(0, 1500);
          if (source.keywordFilter && !SECURITY_KEYWORDS.test(`${title} ${snippet}`)) continue;
          items.push({ url, title, snippet, publishedAt: parseDate(entry.pubDate ?? entry.isoDate, source), source });
          count++;
        }
        statuses.push({ id: source.id, name: source.name, region: source.region, ok: true, items: count, ...pace });
      } catch (e) {
        statuses.push({
          id: source.id,
          name: source.name,
          region: source.region,
          ok: false,
          items: 0,
          error: (e as Error).message.slice(0, 200),
        });
      }
    }),
  );

  statuses.sort((a, b) => sources.findIndex((s) => s.id === a.id) - sources.findIndex((s) => s.id === b.id));
  return { items, statuses };
}
