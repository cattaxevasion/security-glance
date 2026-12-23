// 수집 진입점.
//   npm run collect              뉴스 + 취약점 전부
//   npm run collect -- news      뉴스만
//   npm run collect -- vulns     취약점만
//   --limit N                    이번 실행에서 요약할 새 기사 최대 개수 (기본 80)
//   --dry                        요약 결과를 출력만 하고 저장하지 않음
//   --briefing                   오늘의 브리핑을 시각과 상관없이 다시 만든다
//   --full                       전체 실행 (평소에는 지난 전체 실행에서 6시간이 지났을 때만)
//
// 30분마다 돈다. 평소에는 가벼운 실행: 매체 피드만 보고, 새 기사가 없으면 저장·배포 없이 바로 끝낸다.
// 6시간마다 전체 실행: 벤더 리서치 피드, 취약점(KEV·NVD·EPSS), 기사 품질 점검까지.
import Anthropic from "@anthropic-ai/sdk";
import { existsSync } from "node:fs";
import { appendFile, readFile, rm } from "node:fs/promises";
import { splitTopics, TEXT_LANGS, topicFile } from "../../shared/topic-files";
import type { ArticleRef, Briefing, Meta, NewsItem, RunStats, Topic, VulnData } from "../../shared/types";
import { BODY_CHARS, extractArticle } from "./article";
import { briefingDue, jstDate, maybeBriefing, migrateBriefings } from "./briefing";
import { findSamePost, followMove, linkDuplicateTopics, splitDuplicates } from "./dedupe";
import { cvesIn, repairCves, tidyJa } from "./facts";
import {
  auditArticles,
  auditBriefings,
  auditTopics,
  enforceBriefings,
  enforceLanguage,
  fillEnglish,
  forcedStore,
  loadForced,
  sumCount,
  NAMES_VERSION,
  updateNameEnglish,
  updateNameReadings,
  type FixCount,
} from "./lang-audit";
import { RULES_VERSION, rejudgeRegions, rejudgeResearch, resummarizeSuspicious, retryWeakBodies } from "./quality";
import { keywordExclusion } from "./filter";
import { fetchFeeds, type RawItem, type Source } from "./rss";
import { EXCLUDED_NATURE, SummaryRefused, summarize, translateToJa } from "./summarize";
import { decodeEntities, describeError, idFor, isTransientApiError, mapLimit, readJson, writeJson } from "./util";
import { checkedTopicIds, updateTopics } from "./topics";
import { flushUsage, total, type UsageLog } from "./usage";
import { collectVulns } from "./vulns";

const NEWS_PATH = "public/data/news.json";
/** 취약점 전체 (수집기 내부용). 화면은 아래 둘로 나눠 받는다. */
const VULNS_PATH = "public/data/vulns.json";
/** 첫 화면용: KEV와 기사 속 CVE의 EPSS (고위험 CVE 목록은 빈 배열) */
const VULNS_CORE_PATH = "public/data/vulns-core.json";
/** 고위험 CVE 목록. CVE 화면을 열 때(또는 첫 화면이 뜬 뒤) 받는다. */
const CVES_PATH = "public/data/cves.json";
const META_PATH = "public/data/meta.json";
/** 지난 전체 실행 시각 (수집기 내부용) */
const RUN_PATH = "data/run.json";
/** 날짜·작업별 API 사용량 (usage.ts) */
const USAGE_PATH = "data/usage.json";
/** 하루 어림 요금이 이만큼을 넘으면 실행 기록에 경고 (평소 0.3달러 안팎) */
const DAILY_USD_WARN = 2;
/** 전체 실행 간격. 30분 주기 실행이 조금 일찍 와도 놓치지 않게 15분 여유 */
const FULL_EVERY_MS = 6 * 3600_000 - 15 * 60_000;
/**
 * 브리핑이 실패하면(또는 고를 토픽이 없으면) 다시 시도하기까지 기다리는 시간. 실패할 때마다 두 배로 (25분 → 50분 → 100분 …),
 * 하루(일본 시간)에 최대 MAX_BRIEFING_ATTEMPTS번. 시도마다 Sonnet까지 가는 사다리를 거치고 저장·배포까지 가므로 매 실행 다시 하지 않게
 */
const BRIEFING_RETRY_MS = 25 * 60_000;
const MAX_BRIEFING_ATTEMPTS = 6;
/** 하루(일본 시간)에 새로 요약할 기사 수 상한 (평소 하루 100~200건). 피드 이상 등으로 비용이 튀지 않게 */
const DAILY_MAX_SUMMARIES = 600;
/** 기사 수가 이 비율 아래로 줄면 저장하지 않고 멈춘다 (데이터를 못 받아 빈 상태로 시작한 경우 등). 의도한 것이면 ALLOW_SHRINK=1 */
const SHRINK_GUARD = 0.7;

interface RunState {
  fullAt?: string;
  /** 브리핑을 마지막으로 시도한 시각과 실패 이유 (성공하면 지움). GitHub 로그 없이도 data 브랜치에서 보인다 */
  briefingTriedAt?: string;
  briefingError?: string;
  /** 마지막 브리핑을 첫 단계가 아닌 단계로 만들었을 때 그 내용 */
  briefingNote?: string;
  /** 그날(일본 시간) 브리핑을 시도한 횟수 (다시 시도 간격을 늘리는 데 쓴다) */
  briefingAttempts?: { date: string; n: number };
  /** 마지막으로 저장·배포까지 간 실행의 코드 커밋. 새 코드로 처음 도는 실행은 새 기사가 없어도 저장·배포한다 */
  codeSha?: string;
  /** 이름 사전(names-ko·names-en)을 만든 판 (lang-audit.ts의 NAMES_VERSION과 다르면 처음부터 다시 만든다) */
  namesVersion?: number;
}
/** 화면용 가벼운 기사 목록 (news.json은 수집기 내부용) */
const ARTICLES_PATH = "public/data/articles.json";
/** 토픽 전체 (수집기 내부용). 화면은 아래 두 파일로 나눠 받는다. */
const TOPICS_PATH = "public/data/topics.json";
/** 일본어로 적힌 조직·위협 그룹 이름의 한국어 화면용 읽기 */
const NAMES_KO_PATH = "public/data/names-ko.json";
/** 같은 이름의 영어 화면용 표기 */
const NAMES_EN_PATH = "public/data/names-en.json";
/** 기계 변환한 필드의 원래 글 (다음 실행에서 모델로 다시 고친다) */
const LANG_FORCED_PATH = "data/lang-forced.json";
/**
 * 화면용 토픽은 최근(첫 화면, 인시던트 기본 기간 30일 + 여유 하루)과 그 이전(화면이 뜬 뒤에 불러옴)으로 나누고,
 * 각각 언어와 무관한 부분과 언어별 제목·요약으로 다시 나눈다 (shared/topic-files.ts: topics-recent-core.json + topics-recent-{ko,ja,en}.json).
 * 나누기 전의 파일이 남아 있으면 지운다 (data 브랜치에서 실행마다 되살아나지 않게)
 */
const LEGACY_TOPIC_PATHS = ["public/data/topics-recent.json", "public/data/topics-archive.json"];
const RECENT_DAYS = 31;
/** 없앤 기능의 파일 (랜섬웨어 유출 사이트 게시). data 브랜치에서 실행마다 되살아나지 않게 지운다 */
const RETIRED_PATHS = ["public/data/leaks.json"];
const BRIEFINGS_PATH = "public/data/briefings.json";
/** 토픽 다시 합치기에서 이미 물어본 토픽 쌍 (다시 묻지 않는다) */
const MERGE_CHECKED_PATH = "data/merge-checked.json";
/** 공개하지 않는 내부 상태: 제외 판정, 실패 횟수 */
const STATE_PATH = "data/state.json";

const RETENTION_DAYS = 90;
const MAX_FAILURES = 3;
const CONCURRENCY = 4;
/** 일본어가 비어 있는 기존 기사를 한 번에 몇 건씩 번역할지 */
const TRANSLATE_BATCH = 10;
/**
 * 영어가 비어 있는 이전 기사·토픽을 한 실행에 몇 건까지 채울지 (최신 먼저). 저장·배포까지 가는 실행에서만 돈다.
 * 평소에는 30분 주기 실행이 길어지지 않게 작게, 한꺼번에 채우고 싶으면 수동 실행의 en_fill 입력으로 늘린다
 */
const EN_FILL_ARTICLES = clamp(Number(process.env.EN_FILL_ARTICLES || 150), 0, 3000, 150);
const EN_FILL_TOPICS = clamp(Number(process.env.EN_FILL_TOPICS || 100), 0, 3000, 100);

interface State {
  /** 제외된 기사 id → 판정 시각 (키워드, 보안 무관, 업계 동향). 다시 요약하지 않는다. */
  excluded: Record<string, string>;
  /** 요약 실패 횟수. MAX_FAILURES 이상이면 포기한다. */
  failures: Record<string, number>;
  /** 기사 id → 판정한 기준 판 (quality.ts) */
  rejudged: Record<string, number>;
  /** 기사 id → 본문 다시 읽기 시도 횟수 (quality.ts) */
  bodyRetries: Record<string, number>;
  /** 그날(일본 시간) 새로 요약한 기사 수 (DAILY_MAX_SUMMARIES) */
  daily: { date: string; summarized: number };
  /** 기사 id → 일본 관련 여부를 다시 물어봄 (quality.ts) */
  regionChecked: Record<string, 1>;
  /** 기사 id → 요약 속 연도를 확인함 (quality.ts) */
  yearChecked: Record<string, 1>;
  /** 기사 id → 언어마다 다른 숫자를 확인한 횟수 (quality.ts) */
  numberChecked: Record<string, number>;
}

type LegacyNewsItem = Omit<NewsItem, "sourceRegion" | "regions" | "titleEn" | "summaryEn"> & {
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
function migrate(items: LegacyNewsItem[], sources: Source[]): NewsItem[] {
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

/** 숫자 입력을 범위 안으로 (수동 실행 입력이 비용을 키우지 않게). 숫자가 아니면 기본값 */
function clamp(x: number, min: number, max: number, fallback: number): number {
  return Number.isFinite(x) ? Math.min(max, Math.max(min, Math.round(x))) : fallback;
}

/** 키·권한·요청 형식 문제는 기사 탓이 아니므로 실패로 세지 않고 이번 실행의 요약을 멈춘다. */
function isConfigError(e: unknown): e is Error {
  return (
    e instanceof Anthropic.AuthenticationError ||
    e instanceof Anthropic.PermissionDeniedError ||
    e instanceof Anthropic.BadRequestError
  );
}

const args = process.argv.slice(2);
const mode = args.find((a) => a === "news" || a === "vulns") ?? "all";
const dry = args.includes("--dry");
const forceBriefing = args.includes("--briefing");
const forceFull = args.includes("--full");
const limitArg = args.indexOf("--limit");
const limit = clamp(limitArg >= 0 ? Number(args[limitArg + 1]) : Number(process.env.MAX_NEW_PER_RUN || 80), 0, 200, 80);

const cutoff = Date.now() - RETENTION_DAYS * 86400_000;

async function loadSources(): Promise<Source[]> {
  return (JSON.parse(await readFile("sources.json", "utf8")) as { sources: Source[] }).sources;
}

const hasKey = () => Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);

/** GitHub Actions의 다음 단계에 결과를 넘긴다 (로컬 실행에서는 아무것도 안 함) */
async function setOutput(key: string, value: string) {
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `${key}=${value}\n`);
}

/** full=false(가벼운 실행)면 벤더 리서치 피드와 품질 점검을 건너뛴다. processed: 이번에 처리한 새 기사 수 */
async function runNews(
  meta: Meta,
  full: boolean,
): Promise<{ news: NewsItem[]; processed: number; resummarized: Set<string>; dropped: { item: NewsItem; keep: NewsItem }[] }> {
  const sources = await loadSources();
  let existing = migrate(await readJson<LegacyNewsItem[]>(NEWS_PATH, []), sources);
  const prevCount = existing.length;
  const saved = await readJson<Partial<State> & { notSecurity?: Record<string, string> }>(STATE_PATH, {});
  const today = jstDate();
  const state: State = {
    excluded: { ...saved.notSecurity, ...saved.excluded },
    failures: saved.failures ?? {},
    rejudged: saved.rejudged ?? {},
    bodyRetries: saved.bodyRetries ?? {},
    daily: saved.daily?.date === today ? saved.daily : { date: today, summarized: 0 },
    regionChecked: saved.regionChecked ?? {},
    yearChecked: saved.yearChecked ?? {},
    numberChecked: saved.numberChecked ?? {},
  };
  /** 이번 실행에서 다시 요약한 기존 기사 (그 기사가 든 토픽의 통합 요약도 다시 만든다) */
  const resummarized = new Set<string>();

  // 벤더 리서치는 급하지 않고 피드가 커서(수백 건) 전체 실행 때만 읽는다
  const { items, statuses } = await fetchFeeds(full ? sources : sources.filter((s) => s.kind !== "vendor"));
  // 이번에 건너뛴 출처는 지난 상태를 그대로 둔다
  meta.sources = sources.flatMap((src) => {
    const st = statuses.find((x) => x.id === src.id) ?? meta.sources.find((x) => x.id === src.id);
    return st ? [st] : [];
  });
  for (const s of statuses) console.log(`${s.ok ? "OK  " : "FAIL"} ${s.name.padEnd(22)} ${s.ok ? s.items : s.error}`);
  for (const s of statuses)
    if (s.quiet) console.warn(`::warning::${s.name}: 피드는 읽히지만 ${s.latestAt?.slice(0, 10)} 뒤로 새 글이 없습니다 (주소가 바뀌었는지 확인)`);

  // 이미 두 번 들어온 같은 글(출처가 주소를 바꾼 경우)은 먼저 수집한 것만 남긴다
  const dup = splitDuplicates(existing);
  existing = dup.kept;
  for (const { item, keep } of dup.dropped) {
    state.excluded[item.id] = new Date().toISOString();
    const moved = await followMove(keep, item.url);
    console.log(`  =  [중복 기사 정리${moved ? ", 새 주소로" : ""}] ${item.title.slice(0, 60)}`);
  }

  const known = new Set([
    ...existing.map((n) => n.id),
    ...Object.keys(state.excluded),
    ...Object.entries(state.failures)
      .filter(([, n]) => n >= MAX_FAILURES)
      .map(([id]) => id),
  ]);

  const candidates = new Map<string, RawItem>();
  for (const item of items) {
    const id = idFor(item.url);
    if (known.has(id) || candidates.has(id)) continue;
    if (Date.parse(item.publishedAt) < cutoff) continue;
    candidates.set(id, item);
  }
  // 있는 기사와 같은 글이 다른 주소로 온 것은 요약하지 않는다
  const fresh: (RawItem & { sourceId: string })[] = [];
  for (const [id, raw] of candidates) {
    const post = { ...raw, sourceId: raw.source.id };
    const old = findSamePost(post, existing);
    if (!old && !findSamePost(post, fresh)) {
      fresh.push(post);
      continue;
    }
    state.excluded[id] = new Date().toISOString();
    candidates.delete(id);
    const moved = old ? await followMove(old, raw.url) : false;
    console.log(`  =  [같은 글${moved ? ", 새 주소로" : ""}] ${raw.title.slice(0, 60)}`);
  }
  // 제목만 봐도 행사·홍보·인사 기사인 건 LLM을 부르기 전에 뺀다
  let keywordExcluded = 0;
  for (const [id, raw] of candidates) {
    const hit = keywordExclusion(raw.title);
    if (!hit) continue;
    state.excluded[id] = new Date().toISOString();
    candidates.delete(id);
    keywordExcluded++;
    console.log(`  ~  [키워드 "${hit}"] ${raw.title.slice(0, 60)}`);
  }

  // 최신 기사부터 처리하고, 한도를 넘는 건 다음 실행으로 미룬다
  const queue = [...candidates.entries()].sort((a, b) => b[1].publishedAt.localeCompare(a[1].publishedAt));
  // 키가 없으면 요약을 건너뛰고 다음 실행으로 미룬다 (취약점 수집은 계속)
  if (!hasKey()) console.warn("\nANTHROPIC_API_KEY가 없어 기사 요약을 건너뜁니다.");
  const room = Math.max(0, DAILY_MAX_SUMMARIES - state.daily.summarized);
  if (hasKey() && room < Math.min(limit, queue.length))
    console.warn(`  !  오늘 요약 상한(${DAILY_MAX_SUMMARIES}건)에 가까워 ${room}건만 요약합니다 (나머지는 다음 날)`);
  const batch = hasKey() ? queue.slice(0, Math.min(limit, room)) : [];
  console.log(
    `\n새 기사 ${queue.length}건 중 ${batch.length}건 요약 시작 (모델 ${process.env.SUMMARY_MODEL ?? "claude-haiku-5-5"})`,
  );

  const stats: RunStats = {
    candidates: queue.length + keywordExcluded,
    added: 0,
    keywordExcluded,
    notSecurity: 0,
    failed: 0,
    deferred: queue.length - batch.length,
  };
  const added: NewsItem[] = [];
  let configFailed = false;
  /** 과부하·한도 초과·연결 오류: 실패로 세지 않고 이번 실행의 AI 호출을 멈춘다 (다음 실행에서 그대로 다시) */
  let apiDown = false;

  await mapLimit(batch, CONCURRENCY, async ([id, raw]) => {
    if (configFailed || apiDown) return;
    try {
      // 벤더 분석 글은 기법·IoC가 뒤쪽에 있어 본문을 더 길게 읽는다
      const body = await extractArticle(raw.url, raw.source.kind === "vendor" ? BODY_CHARS.long : BODY_CHARS.news);
      state.daily.summarized++;
      const result = await summarize(raw, body);
      if (result.kind === "excluded") {
        state.excluded[id] = new Date().toISOString();
        stats.notSecurity++;
        console.log(`  -  [${result.reason}] ${raw.title.slice(0, 60)}`);
        return;
      }
      const item = result.item;
      item.id = id;
      state.rejudged[id] = RULES_VERSION; // 새 기준으로 요약했으니 다시 판정할 필요 없음
      state.yearChecked[id] = 1; // 게시일을 주고 요약했으니 연도도 다시 볼 필요 없음
      added.push(item);
      delete state.failures[id];
      stats.added++;
      console.log(`  +  [${item.basis}] ${item.titleKo.slice(0, 60)}`);
      if (dry) console.log(JSON.stringify(item, null, 2));
    } catch (e) {
      if (isConfigError(e)) {
        if (!configFailed) console.error(`Anthropic 설정 오류로 요약을 중단합니다: ${describeError(e)}`);
        configFailed = true;
        return;
      }
      if (isTransientApiError(e)) {
        if (!apiDown) console.warn(`  !  API 일시 오류로 이번 실행의 요약을 멈춥니다 (실패로 세지 않음): ${describeError(e)}`);
        apiDown = true;
        stats.deferred++;
        return;
      }
      state.failures[id] = (state.failures[id] ?? 0) + 1;
      stats.failed++;
      const why = e instanceof SummaryRefused ? `거절(${e.message})` : describeError(e);
      console.warn(`  !  ${raw.title.slice(0, 60)} → ${why}`);
    }
  });

  meta.lastRun = stats;
  console.log(
    `\n추가 ${stats.added} · 키워드 제외 ${stats.keywordExcluded} · LLM 제외 ${stats.notSecurity} · 실패 ${stats.failed} · 다음으로 미룸 ${stats.deferred}`,
  );

  // 일본어가 비어 있는 기존 기사 채우기 (이전 형식에서 넘어온 기사)
  const missingJa = existing.filter((n) => n.summaryJa.length === 0);
  if (missingJa.length && hasKey() && !configFailed && !apiDown) {
    const chunks: NewsItem[][] = [];
    for (let i = 0; i < missingJa.length; i += TRANSLATE_BATCH) chunks.push(missingJa.slice(i, i + TRANSLATE_BATCH));
    let filled = 0;
    await mapLimit(chunks, 3, async (chunk) => {
      if (configFailed) return;
      try {
        const ja = await translateToJa(chunk);
        for (const n of chunk) {
          const t = ja.get(n.id);
          if (!t) continue;
          // 일본 매체 기사는 원제목이 이미 일본어다
          n.titleJa = sources.find((src) => src.id === n.sourceId)?.lang === "ja" ? n.title : t.titleJa;
          n.summaryJa = t.summaryJa;
          filled++;
        }
      } catch (e) {
        if (isConfigError(e)) configFailed = true;
        console.warn(`  !  일본어 채우기 실패 (${chunk.length}건): ${describeError(e)}`);
      }
    });
    console.log(`기존 기사 일본어 채움 ${filled}/${missingJa.length}`);
  }

  // 품질 점검: 본문 다시 읽기, 기준으로 다시 판정(일반 해설·홍보·생활 팁 제외), 일본 관련 여부, 요약 속 연도
  if (full && hasKey() && !configFailed && !apiDown) {
    const retry = await retryWeakBodies(existing, sources, state);
    const drop = await rejudgeResearch(existing, state);
    for (const id of retry.dropped) drop.add(id);
    const now = new Date().toISOString();
    for (const id of drop) state.excluded[id] = now;
    existing = existing.filter((n) => !drop.has(n.id));
    const regions = await rejudgeRegions(existing, state);
    const years = await resummarizeSuspicious(existing, sources, state);
    for (const id of [...retry.changed, ...years]) resummarized.add(id);
    console.log(
      `품질 점검: 본문 다시 읽기 성공 ${retry.improved} · 제외 ${drop.size} · 지역에서 일본 뺌 ${regions.size} · 연도·숫자 확인해 다시 요약 ${years.size}`,
    );
  }

  const merged = [...added, ...existing]
    .filter((n) => Date.parse(n.publishedAt) >= cutoff)
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));

  // 출처마다 마지막으로 기사가 추가된 시각과 최근 7일 추가 수 (피드는 읽히는데 조용한 출처를 화면에서 알아보게)
  const weekAgo = new Date(Date.now() - 7 * 86400_000).toISOString();
  for (const st of meta.sources) {
    const mine = merged.filter((n) => n.sourceId === st.id);
    st.lastAddedAt = mine.map((n) => n.collectedAt).sort().at(-1);
    st.added7d = mine.filter((n) => n.collectedAt >= weekAgo).length;
  }

  // 더 이상 없는 기사의 품질 점검 기록은 지운다
  const alive = new Set(merged.map((n) => n.id));
  for (const id of Object.keys(state.rejudged)) if (!alive.has(id)) delete state.rejudged[id];
  for (const id of Object.keys(state.bodyRetries)) if (!alive.has(id)) delete state.bodyRetries[id];
  for (const id of Object.keys(state.regionChecked)) if (!alive.has(id)) delete state.regionChecked[id];
  for (const id of Object.keys(state.yearChecked)) if (!alive.has(id)) delete state.yearChecked[id];
  for (const id of Object.keys(state.numberChecked)) if (!alive.has(id)) delete state.numberChecked[id];

  // 오래된 내부 상태 정리 (피드에서 이미 사라졌을 기사)
  for (const [id, at] of Object.entries(state.excluded)) if (Date.parse(at) < cutoff) delete state.excluded[id];

  // 기사 수가 크게 줄었으면 저장하지 않고 멈춘다: 그대로 저장하면 data 브랜치를 덮어써 되돌릴 수 없다
  if (!dry && prevCount >= 200 && merged.length < prevCount * SHRINK_GUARD && !process.env.ALLOW_SHRINK)
    throw new Error(
      `기사 수가 ${prevCount} → ${merged.length}건으로 크게 줄어 저장을 멈춥니다 (의도한 것이면 ALLOW_SHRINK=1로 다시 실행)`,
    );

  if (!dry) {
    await writeJson(NEWS_PATH, merged);
    await writeJson(STATE_PATH, state);
  }
  return { news: merged, processed: queue.length, resummarized, dropped: dup.dropped };
}

async function main() {
  const meta = await readJson<Meta>(META_PATH, {
    updatedAt: "",
    lastRun: null,
    newsCount: 0,
    topicCount: 0,
    kevCount: 0,
    cveCount: 0,
    sources: [],
  });

  const run = await readJson<RunState>(RUN_PATH, {});
  const prevBriefings = migrateBriefings(await readJson<Briefing[]>(BRIEFINGS_PATH, []));
  // 실패할 때마다 간격을 두 배로, 하루 최대 MAX_BRIEFING_ATTEMPTS번
  const attempts = run.briefingAttempts?.date === jstDate() ? run.briefingAttempts.n : 0;
  const retryWait = BRIEFING_RETRY_MS * 2 ** Math.max(0, attempts - 1);
  const briefingWanted =
    forceBriefing ||
    (briefingDue(prevBriefings) &&
      attempts < MAX_BRIEFING_ATTEMPTS &&
      (!run.briefingTriedAt || Date.now() - Date.parse(run.briefingTriedAt) >= retryWait));
  const full =
    forceFull || mode !== "all" || !run.fullAt || Date.now() - Date.parse(run.fullAt) >= FULL_EVERY_MS;
  console.log(full ? "전체 실행" : `가벼운 실행 (지난 전체 실행 ${run.fullAt})`);

  let news = migrate(await readJson<LegacyNewsItem[]>(NEWS_PATH, []), await loadSources());
  let processed = 0;
  let resummarized = new Set<string>();
  let dropped: { item: NewsItem; keep: NewsItem }[] = [];
  if (mode !== "vulns") ({ news, processed, resummarized, dropped } = await runNews(meta, full));

  // 새 코드로 처음 도는 실행 (push 실행이 다른 실행에 밀려 취소돼도 새 코드가 배포되게)
  const newCode = !!process.env.GITHUB_SHA && run.codeSha !== process.env.GITHUB_SHA;
  if (newCode) console.log(`새 코드(${process.env.GITHUB_SHA?.slice(0, 7)})로 처음 도는 실행: 저장·배포까지 갑니다`);

  // 새 기사도, 전체 점검도, 브리핑도, 새 코드도 없으면 여기서 끝낸다 (AI 호출·저장·배포 없음)
  if (!full && !processed && !briefingWanted && !newCode) {
    // 코드를 push한 실행은 이렇게 끝나도 배포한다: 화면용 토픽 파일이 예전 형식뿐이면 지금 형식으로 나눠 둔다 (AI 호출 없음)
    if (!dry) await writeTopicFiles(await readJson<Topic[]>(TOPICS_PATH, []), true);
    console.log("\n새 기사 없음: 저장·배포 없이 끝냅니다");
    await setOutput("changed", "false");
    return;
  }

  loadForced(await readJson(LANG_FORCED_PATH, {}));
  // 언어 점검 1: 기사의 일본어·한국어 필드·엔티티 이름 (토픽 엔티티는 기사에서 다시 계산된다)
  if (hasKey()) {
    const a = await auditArticles(news);
    console.log(
      `언어 점검(기사): 일본어 ${fmt(a.ja)} · 한국어 ${fmt(a.ko)} · 영어 ${fmt(a.en)} · 이름 원래 표기 ${a.names}`,
    );
    // 영어가 비어 있는 이전 기사 채우기 (토픽을 만들기 전에: 기사 1건짜리 토픽은 기사의 영어를 그대로 쓴다)
    const fill = await fillEnglish(news, (n) => n.title, EN_FILL_ARTICLES);
    if (fill.missing) console.log(`영어 채우기(기사): ${fill.filled}/${fill.missing}`);
    const changed = sumCount(a.ja, a.ko, a.en);
    if (!dry && (changed.fixed || changed.forced || a.names || fill.filled)) await writeJson(NEWS_PATH, news);
    const freshNames = run.namesVersion !== NAMES_VERSION;
    if (freshNames) console.log(`이름 사전을 처음부터 다시 만듭니다 (판 ${run.namesVersion ?? 1} → ${NAMES_VERSION})`);
    const { readings, count } = await updateNameReadings(
      news.flatMap((n) => [...n.entities.orgs, ...n.entities.actors]),
      await readJson<Record<string, string>>(NAMES_KO_PATH, {}),
      freshNames,
    );
    console.log(`언어 점검(이름 한국어 읽기): ${Object.keys(readings).length}개 · 새로 ${fmt(count)}`);
    if (!dry) await writeJson(NAMES_KO_PATH, readings);
    const en = await updateNameEnglish(
      news.flatMap((n) => [...n.entities.orgs, ...n.entities.actors]),
      await readJson<Record<string, string>>(NAMES_EN_PATH, {}),
      freshNames,
    );
    run.namesVersion = NAMES_VERSION;
    console.log(`언어 점검(이름 영어 표기): ${Object.keys(en.english).length}개 · 새로 ${fmt(en.count)}`);
    if (!dry) await writeJson(NAMES_EN_PATH, en.english);
  }

  let vulns = await readJson<VulnData | null>(VULNS_PATH, null);
  if (mode !== "news" && full) {
    const mentionedCves = [...new Set(news.flatMap((n) => n.entities.cves))];
    vulns = await collectVulns(mentionedCves, vulns);
    console.log(
      `KEV ${vulns.kev.length}건 · 고위험 CVE ${vulns.cves.length}건 · 기사 속 CVE EPSS ${Object.keys(vulns.mentioned).length}건`,
    );
    meta.kevCount = vulns.kev.length;
    meta.cveCount = vulns.cves.length;
    if (!dry) await writeJson(VULNS_PATH, vulns);
  }
  if (vulns && !dry) {
    await writeJson(VULNS_CORE_PATH, {
      ...vulns,
      cves: [],
      criticalCount: vulns.cves.filter((c) => (c.cvss ?? 0) >= 9).length,
    });
    await writeJson(CVES_PATH, vulns.cves);
  }

  // 토픽(まとめ): 기사 묶기, 통합 요약, 중요도
  const prevTopics = await readJson<Topic[]>(TOPICS_PATH, []);
  linkDuplicateTopics(prevTopics, dropped);
  // 다시 요약한 기사가 든 토픽은 통합 요약도 다시 만든다 (예전 요약의 틀린 연도 등이 남지 않게)
  for (const t of prevTopics) if (t.articleIds.length > 1 && t.articleIds.some((id) => resummarized.has(id))) t.summarizedCount = 0;
  const checkedPairs = new Set(await readJson<string[]>(MERGE_CHECKED_PATH, []));
  const { topics, stats } = await updateTopics(news, prevTopics, vulns, {
    useLlm: hasKey(),
    isConfigError,
    checkedPairs,
  });
  console.log(
    `토픽 ${topics.length}개 · 기존 토픽에 배정 ${stats.assigned} · 새 토픽 ${stats.created} · 다시 합침 ${stats.merged} · 통합 요약 ${stats.synthesized} · 실패 ${stats.failed}`,
  );
  // 지금 있는 토픽의 쌍만 기억한다 (파일이 끝없이 커지지 않게)
  const liveTopics = new Set(topics.map((t) => t.id));
  const keepPairs = [...checkedPairs].filter((k) => checkedTopicIds(k).every((id) => liveTopics.has(id)));
  if (!dry) await writeJson(MERGE_CHECKED_PATH, keepPairs);
  // 언어 점검 2: 토픽 통합 요약의 일본어·한국어·영어 필드 (영어가 비어 있는 이전 토픽은 먼저 채운다)
  if (hasKey()) {
    // 기사 1건짜리 토픽은 기사의 영어를 그대로 쓰므로 (기사를 채우면 같이 채워진다) 2건 이상인 토픽만
    const order = topics
      .filter((t) => t.articleIds.length > 1)
      .sort((a, b) => b.lastUpdated.localeCompare(a.lastUpdated));
    const fill = await fillEnglish(order, () => "", EN_FILL_TOPICS);
    if (fill.missing) console.log(`영어 채우기(토픽): ${fill.filled}/${fill.missing}`);
    const f = await auditTopics(topics);
    console.log(`언어 점검(토픽): 일본어 ${fmt(f.ja)} · 한국어 ${fmt(f.ko)} · 영어 ${fmt(f.en)}`);
  }
  // 배포 전 마지막 확인: 위 단계가 다 고쳤다면 0
  const gateTopics = enforceLanguage("topic", topics);
  if (gateTopics) console.warn(`  !  마지막 확인(토픽)에서 기계 변환 ${gateTopics}건`);
  meta.topicCount = topics.length;
  if (!dry) {
    await writeJson(TOPICS_PATH, topics);
    await writeTopicFiles(topics);
    for (const p of RETIRED_PATHS) await rm(p, { force: true });
  }

  // 오늘의 브리핑 (일본 시간 아침, 하루 한 번)
  if (hasKey()) {
    try {
      const prev = prevBriefings;
      if (briefingWanted) {
        run.briefingTriedAt = new Date().toISOString();
        run.briefingAttempts = { date: jstDate(), n: attempts + 1 };
      }
      const { briefings, made, note } = briefingWanted
        ? await maybeBriefing(topics, prev, forceBriefing, news)
        : { briefings: prev, made: false, note: undefined };
      if (made) {
        console.log(`브리핑 생성: ${briefings[0].date} · ${briefings[0].items.length}건`);
        delete run.briefingError;
        if (note) run.briefingNote = `${new Date().toISOString()} ${note.slice(0, 600)}`;
        else delete run.briefingNote;
      }
      // 언어 점검 3: 브리핑의 일본어·한국어 문장
      const f = await auditBriefings(briefings);
      const total = sumCount(f.ja, f.ko, f.en);
      console.log(`언어 점검(브리핑): 일본어 ${fmt(f.ja)} · 한국어 ${fmt(f.ko)} · 영어 ${fmt(f.en)}`);
      const gate = enforceBriefings(briefings);
      if (gate) console.warn(`  !  마지막 확인(브리핑)에서 기계 변환 ${gate}건`);
      if (!dry && (made || total.fixed || total.forced || gate)) await writeJson(BRIEFINGS_PATH, briefings);
    } catch (e) {
      run.briefingError = `${new Date().toISOString()} ${describeError(e).slice(0, 600)}`;
      console.warn(`  !  브리핑 실패: ${describeError(e).slice(0, 600)}`);
    }
  }

  const gateNews = enforceLanguage("article", news);
  if (gateNews) {
    console.warn(`  !  마지막 확인(기사)에서 기계 변환 ${gateNews}건`);
    if (!dry) await writeJson(NEWS_PATH, news);
  }
  const refs: ArticleRef[] = news.map((n) => ({
    id: n.id,
    url: n.url,
    title: n.title,
    titleKo: n.titleKo,
    titleJa: n.titleJa,
    titleEn: n.titleEn,
    sourceName: n.sourceName,
    sourceKind: n.sourceKind,
    publishedAt: n.publishedAt,
    basis: n.basis,
  }));
  if (!dry) await writeJson(ARTICLES_PATH, refs);

  const forced = forcedStore();
  if (Object.keys(forced).length) console.log(`기계 변환으로 마무리한 필드 ${Object.keys(forced).length}개 (다음 실행에서 모델로 다시 고침)`);
  if (!dry) await writeJson(LANG_FORCED_PATH, forced);

  meta.newsCount = news.length;
  meta.updatedAt = new Date().toISOString();
  if (!dry) {
    await writeJson(META_PATH, meta);
    if (process.env.GITHUB_SHA) run.codeSha = process.env.GITHUB_SHA;
    await writeJson(RUN_PATH, full ? { ...run, fullAt: meta.updatedAt } : run);
  }
  // 마지막에 적는다: 언어 점검과 브리핑까지 이번 실행의 호출이 모두 들어가게
  const day = jstDate();
  const usage = flushUsage(await readJson<UsageLog>(USAGE_PATH, {}), day);
  for (const [k, u] of Object.entries(usage.run))
    console.log(
      `  API ${k}: ${u.calls}번 · 입력 ${u.input} · 캐시 쓰기 ${u.cacheWrite} · 캐시 읽기 ${u.cacheRead} · 출력 ${u.output} · 약 $${u.usd.toFixed(4)}`,
    );
  const today = total(usage.log[day] ?? {}).usd;
  console.log(`API 사용량: 이번 실행 약 $${total(usage.run).usd.toFixed(4)} · 오늘 약 $${today.toFixed(3)}`);
  if (today > DAILY_USD_WARN)
    console.warn(`::warning::오늘 API 요금 어림이 $${today.toFixed(2)}로 평소보다 많습니다 (data/usage.json)`);
  if (!dry) await writeJson(USAGE_PATH, usage.log);
  await setOutput("changed", "true");
}

/** 화면용 토픽 파일 쓰기 (최근·지난 × 언어와 무관한 부분·언어별 글). onlyIfMissing이면 이미 지금 형식일 때 아무것도 안 함 */
async function writeTopicFiles(topics: Topic[], onlyIfMissing = false) {
  if (onlyIfMissing && (existsSync(`public/data/${topicFile("recent", "core")}`) || !topics.length)) return;
  const recentCut = Date.now() - RECENT_DAYS * 86400_000;
  const isRecent = (t: Topic) => Date.parse(t.lastUpdated) >= recentCut;
  for (const [part, list] of [
    ["recent", topics.filter(isRecent)],
    ["archive", topics.filter((t) => !isRecent(t))],
  ] as const) {
    const { core, texts } = splitTopics(list);
    await writeJson(`public/data/${topicFile(part, "core")}`, core);
    for (const l of TEXT_LANGS) await writeJson(`public/data/${topicFile(part, l)}`, texts[l]);
  }
  for (const p of LEGACY_TOPIC_PATHS) await rm(p, { force: true });
}

/** 고친 수 표시: "고침 3" 또는 "고침 3 · 기계 변환 1" */
function fmt(c: FixCount): string {
  return c.forced ? `고침 ${c.fixed} · 기계 변환 ${c.forced}` : `고침 ${c.fixed}`;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
