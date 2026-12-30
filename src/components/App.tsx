// 앱 셸: 상단 띠 + 가로 메뉴(휴대폰은 서랍) + 가운데 본문 + 오른쪽 상세 패널
import {
  FluentProvider,
  Button,
  MessageBar,
  MessageBarActions,
  MessageBarBody,
  Skeleton,
  SkeletonItem,
  Toast,
  ToastTitle,
  Toaster,
  makeStyles,
  tokens,
  useId,
  useToastController,
} from "@fluentui/react-components";
import { CheckmarkCircleFilled } from "@fluentui/react-icons";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
// 라틴 글자(영문·로마자 장음 기호 ō 등)는 IBM Plex Sans, 한글·일본어는 KR·JP가 맡는다
import "@fontsource/ibm-plex-sans/latin-400.css";
import "@fontsource/ibm-plex-sans/latin-600.css";
import "@fontsource/ibm-plex-sans/latin-700.css";
import "@fontsource/ibm-plex-sans/latin-ext-400.css";
import "@fontsource/ibm-plex-sans/latin-ext-600.css";
import "@fontsource/ibm-plex-sans/latin-ext-700.css";
import "@fontsource/ibm-plex-sans-kr/400.css";
import "@fontsource/ibm-plex-sans-kr/600.css";
import "@fontsource/ibm-plex-sans-kr/700.css";
import "@fontsource/ibm-plex-sans-jp/400.css";
import "@fontsource/ibm-plex-sans-jp/600.css";
import "@fontsource/ibm-plex-sans-jp/700.css";
import type { Region } from "../../shared/taxonomy";
import { joinTopics, topicFile, type TopicCore, type TopicPart, type TopicTexts } from "../../shared/topic-files";
import type { ArticleRef, Briefing, CveEntry, Meta, VulnData } from "../../shared/types";
import { FONT_STACK, LOCALE, REGION_LABELS, STRINGS, detectLang, saveLang, type Lang } from "../i18n";
import { AppHeader } from "./AppHeader";
import { MenuDrawer, TopNav, VIEWS, type View } from "./AppNav";
import { CollectStatus } from "./CollectStatus";
import { DetailPanel, type Selection } from "./DetailPanel";
import { useNarrow } from "./hooks";
import { THEMES, type ThemeId } from "./palette";
import { loadThemeId, makeTheme, PAGE_WIDTH, saveThemeId } from "./theme";
import { BriefingPage } from "./BriefingPage";
import { dayStart, relativeTime } from "./format";
import { setNameEnglish, setNameReadings, sourceLabel } from "./text";
import { useMotion } from "./motion";
import { DEFAULT_FILTERS, TopicsPage, type NewsFilters, type SortMode } from "./TopicsPage";
import { isFresh, useLastVisit } from "./visit";
import { useVisitors } from "./visitors";

// 첫 화면(브리핑)에 필요 없는 화면은 열 때 받는다
const IncidentsPage = lazy(() => import("./IncidentsPage").then((m) => ({ default: m.IncidentsPage })));
const VulnPage = lazy(() => import("./VulnPage").then((m) => ({ default: m.VulnPage })));

const useStyles = makeStyles({
  // FluentProvider의 className은 툴팁·팝오버 포털에도 복사된다. 배경·높이 같은 레이아웃 스타일은
  // 반드시 이 안쪽 div에 둔다 (Provider에 두면 포털마다 화면을 덮는 판이 생긴다).
  root: {
    height: "100dvh",
    display: "flex",
    flexDirection: "column",
    backgroundColor: tokens.colorNeutralBackground1,
    color: tokens.colorNeutralForeground1,
  },
  // 상단 띠만 고정하고, 가로 메뉴부터 아래는 함께 스크롤한다 (읽는 자리를 넓게)
  scroll: { flex: 1, minHeight: 0, overflowY: "auto", display: "flex", flexDirection: "column" },
  main: { flexGrow: 1, ":focus": { outline: "none" } },
  // 방문자 수 (데스크톱만): 맨 아래 한 줄
  visitors: {
    boxSizing: "border-box",
    width: "100%",
    maxWidth: PAGE_WIDTH,
    margin: "0 auto",
    padding: "0 32px 28px",
    fontSize: tokens.fontSizeBase200,
    color: tokens.colorNeutralForeground3,
    fontVariantNumeric: "tabular-nums",
  },
  skip: {
    position: "absolute",
    top: "-100px",
    left: "8px",
    zIndex: 1000,
    padding: "8px 12px",
    borderRadius: tokens.borderRadiusMedium,
    backgroundColor: tokens.colorNeutralBackground1,
    color: tokens.colorBrandForegroundLink,
    boxShadow: tokens.shadow8,
    ":focus": { top: "8px" },
  },
  center: { display: "flex", justifyContent: "center", padding: "96px 0" },
  skeleton: { display: "flex", flexDirection: "column", gap: "12px", padding: "32px", boxSizing: "border-box", width: "100%", maxWidth: PAGE_WIDTH, margin: "0 auto" },
  skTitle: { width: "220px", height: "32px", marginBottom: "16px" },
  skRow: { display: "grid", gridTemplateColumns: "48px 1fr", gap: "16px", padding: "12px 0" },
  skLines: { display: "flex", flexDirection: "column", gap: "8px" },
  toastIcon: { color: tokens.colorPaletteGreenForeground1 },
  bar: { boxSizing: "border-box", width: "calc(100% - 32px)", maxWidth: `calc(${PAGE_WIDTH} - 64px)`, margin: "16px auto 0" },
});

declare global {
  interface Window {
    /** index.astro가 앱 코드보다 먼저 시작해 둔 첫 화면 데이터 요청 (파일 이름 → 결과, 실패하면 null) */
    __sgPrefetch?: Record<string, Promise<unknown>>;
  }
}

/** 느린 회선·데이터 절약 모드인가 (그러면 당장 안 쓰는 큰 파일을 미리 받지 않는다) */
function slowNetwork(): boolean {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return !!c && (!!c.saveData || /(^|-)(2g|3g)$/.test(c.effectiveType ?? ""));
}

/** v: 주소 끝에 붙여 CDN 캐시(최대 10분)를 건너뛴다. 열어 둔 화면이 새 데이터를 받을 때 쓴다 */
async function load<T>(name: string, v?: string): Promise<T | null> {
  // 첫 화면 데이터는 index.astro가 이미 받기 시작했으면 그것을 쓴다 (한 번만. 다시 시도할 때는 새로 받는다)
  const early = v ? undefined : window.__sgPrefetch?.[name];
  if (early) {
    delete window.__sgPrefetch![name];
    return (await early) as T | null;
  }
  try {
    const q = v ? `?v=${encodeURIComponent(v)}` : "";
    const res = await fetch(`${import.meta.env.BASE_URL.replace(/\/?$/, "/")}data/${name}${q}`, { cache: "no-cache" });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

/** 일본어로 적힌 조직·위협 그룹 이름의 화면용 표기 사전 (한국어 읽기·영어 표기). 일본어 화면은 필요 없다 */
const NAME_FILES: Partial<Record<Lang, string>> = { ko: "names-ko.json", en: "names-en.json" };

async function loadNames(lang: Lang, v?: string): Promise<void> {
  const file = NAME_FILES[lang];
  if (!file) return;
  const m = await load<Record<string, string>>(file, v);
  if (lang === "ko") setNameReadings(m);
  else setNameEnglish(m);
}

/** 한 언어의 토픽 제목·요약 (여러 부분을 합쳐서). 하나라도 못 받으면 null */
async function loadTexts(lang: Lang, parts: TopicPart[], v?: string): Promise<TopicTexts | null> {
  const maps = await Promise.all(parts.map((part) => load<TopicTexts>(topicFile(part, lang), v)));
  return maps.some((m) => m === null) ? null : Object.assign({}, ...maps);
}

// ── 주소창 상태: 보기·검색·필터·선택 항목을 URL에 남겨 북마크·공유할 수 있게 한다 (Defender처럼) ──
interface UrlState {
  view: View;
  sort: SortMode;
  q: string;
  filters: NewsFilters;
  sel: string | null;
  lang: Lang | null;
}

function readUrl(): UrlState {
  const p = new URLSearchParams(location.search);
  // 처음 열면 오늘의 브리핑부터
  const view = (VIEWS as string[]).includes(p.get("view") ?? "") ? (p.get("view") as View) : "briefing";
  const list = (k: string) => (p.get(k) ? p.get(k)!.split(",").filter(Boolean) : []);
  const days = p.get("days");
  const lang = p.get("lang");
  return {
    view,
    sort: p.get("sort") === "important" ? "important" : "latest",
    q: p.get("q") ?? "",
    filters: {
      attack: list("attack"),
      sector: list("sector"),
      nature: list("nature"),
      days: days != null && !isNaN(Number(days)) ? Number(days) : DEFAULT_FILTERS.days,
    },
    sel: p.get("sel"),
    lang: lang === "ko" || lang === "ja" || lang === "en" ? lang : null,
  };
}

function writeUrl(
  st: { view: View; sort: SortMode; q: string; filters: NewsFilters; sel: string | null; lang: Lang },
  mode: "push" | "replace",
) {
  const p = new URLSearchParams();
  if (st.view !== "briefing") p.set("view", st.view);
  if (st.q) p.set("q", st.q);
  if (isTopicView(st.view)) {
    if (st.sort !== "latest") p.set("sort", st.sort);
    if (st.filters.days !== DEFAULT_FILTERS.days) p.set("days", String(st.filters.days));
    if (st.filters.attack.length) p.set("attack", st.filters.attack.join(","));
    if (st.filters.sector.length) p.set("sector", st.filters.sector.join(","));
    if (st.filters.nature.length) p.set("nature", st.filters.nature.join(","));
  }
  if (st.sel) p.set("sel", st.sel);
  p.set("lang", st.lang);
  const url = `?${p.toString()}`;
  if (url === location.search) return;
  if (mode === "push") history.pushState(null, "", url);
  else history.replaceState(null, "", url);
}

/** 새 기사가 있으면 몇 분 안에 갱신되고, 없어도 전체 실행은 6시간마다 한다. 두 번 연속 빠지면(+GitHub 예약 실행 지연 여유) 데이터가 멈췄다고 알린다. */
const STALE_MS = 13 * 3600_000;

const isVulnView = (v: View): v is "kev" | "cve" => v === "kev" || v === "cve";
const isTopicView = (v: View) => v === "all" || v === "INTL" || v === "JP";

/** 데이터를 불러오는 동안 보여줄 뼈대 (스피너 대신 실제 화면 모양으로) */
function LoadingSkeleton({ label }: { label: string }) {
  const s = useStyles();
  return (
    <Skeleton className={s.skeleton} aria-label={label}>
      <SkeletonItem className={s.skTitle} />
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className={s.skRow}>
          <SkeletonItem size={16} />
          <div className={s.skLines}>
            <SkeletonItem size={20} style={{ width: `${70 + ((i * 13) % 25)}%` }} />
            <SkeletonItem size={12} />
            <SkeletonItem size={12} style={{ width: "40%" }} />
          </div>
        </div>
      ))}
    </Skeleton>
  );
}

const isEditable = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));

export default function App() {
  const s = useStyles();
  const m = useMotion();
  const toasterId = useId("toaster");
  const { dispatchToast } = useToastController(toasterId);
  const narrow = useNarrow();
  const initial = useMemo(readUrl, []);

  const [lang, setLangState] = useState<Lang>(() => initial.lang ?? detectLang());
  const [themeId, setThemeId] = useState<ThemeId>(loadThemeId);
  const theme = useMemo(() => makeTheme(themeId, FONT_STACK[lang]), [themeId, lang]);
  const [view, setViewState] = useState<View>(initial.view);
  const [newsQuery, setNewsQuery] = useState(isVulnView(initial.view) ? "" : initial.q);
  const [vulnQuery, setVulnQuery] = useState(isVulnView(initial.view) ? initial.q : "");
  const [filters, setFilters] = useState<NewsFilters>(initial.filters);
  const [sort, setSort] = useState<SortMode>(initial.sort);
  const [selection, setSelection] = useState<Selection | null>(
    initial.sel ? { kind: isVulnView(initial.view) ? initial.view : "topic", id: initial.sel } : null,
  );
  const [order, setOrder] = useState<string[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);

  // 기사 목록은 상세 패널의 '흐름'에만 필요해서 첫 화면이 뜬 뒤에 불러온다
  const [articles, setArticles] = useState<ArticleRef[] | null>(null);
  // 토픽은 언어와 무관한 부분(core)과 언어별 제목·요약(texts)을 따로 받아 합친다. 지금 언어의 글이 오기 전에는 null
  const [core, setCore] = useState<TopicCore[] | null>(null);
  const [texts, setTexts] = useState<Partial<Record<Lang, TopicTexts>>>({});
  const [loadError, setLoadError] = useState(false);
  // null: 아직 받는 중 (빈 목록과 구분해야 '아직 브리핑이 없어요'가 잠깐 떴다가 바뀌지 않는다)
  const [briefings, setBriefings] = useState<Briefing[] | null>(null);
  const [vulns, setVulns] = useState<VulnData | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const lastVisit = useLastVisit();
  // 휴대폰에서는 보여주지 않지만 방문은 센다
  const visits = useVisitors();

  const t = STRINGS[lang];
  const topics = useMemo(() => (core && texts[lang] ? joinTopics(core, texts) : null), [core, texts, lang]);
  const langRef = useRef(lang);
  langRef.current = lang;

  // 토픽은 최근 31일치만 먼저 받고, 오래된 것은 첫 화면이 뜬 뒤에 붙인다 (기사를 90일 보관해서 전체는 무겁다)
  const archiveRequested = useRef(false);
  const archiveLoadedRef = useRef(false);
  const reload = useCallback(() => {
    setLoadError(false);
    archiveRequested.current = false;
    archiveLoadedRef.current = false;
    const l = langRef.current;
    // 이름 사전을 먼저 넣어 두고 토픽을 그린다 (한국어·영어 화면에서 일본어 이름을 읽기·영어 표기로 보여주려고)
    Promise.all([load<TopicCore[]>(topicFile("recent", "core")), loadTexts(l, ["recent"]), loadNames(l)]).then(
      ([c, tx]) => {
        if (c === null || tx === null) setLoadError(true);
        setTexts({ [l]: tx ?? {} });
        setCore(c ?? []);
      },
    );
    load<Briefing[]>("briefings.json").then((d) => setBriefings(d ?? []));
    cvesRequested.current = false;
    load<VulnData>("vulns-core.json").then(setVulns);
    load<Meta>("meta.json").then(setMeta);
  }, []);
  useEffect(reload, [reload]);

  // 고위험 CVE 목록은 CVE 화면이나 CVE 상세를 열 때 바로, 아니면 첫 화면이 뜨고 잠시 뒤에 붙인다
  const cvesRequested = useRef(false);
  const loadCves = useCallback(() => {
    if (cvesRequested.current) return;
    cvesRequested.current = true;
    load<CveEntry[]>("cves.json").then((d) => d && setVulns((v) => (v ? { ...v, cves: d } : v)));
  }, []);
  useEffect(() => {
    if (!vulns) return;
    if (view === "cve" || selection?.kind === "cve") {
      loadCves();
      return;
    }
    if (slowNetwork()) return; // 느린 회선에서는 CVE 화면을 열 때 받는다
    const timer = window.setTimeout(loadCves, 3000);
    return () => window.clearTimeout(timer);
  }, [vulns, view, selection, loadCves]);

  const [archiveLoaded, setArchiveLoaded] = useState(false);
  const loadArchive = useCallback(() => {
    if (archiveRequested.current) return;
    archiveRequested.current = true;
    const l = langRef.current;
    Promise.all([load<TopicCore[]>(topicFile("archive", "core")), loadTexts(l, ["archive"])]).then(([d, tx]) => {
      archiveLoadedRef.current = true;
      setArchiveLoaded(true);
      if (!d?.length) return;
      // 다른 언어로 받아 둔 글에는 지난 토픽이 없으므로 버린다 (그 언어로 바꾸면 최근·지난 것을 같이 다시 받는다)
      setTexts((prev) => ({ [l]: { ...prev[l], ...tx } }));
      setCore((prev) => {
        const have = new Set((prev ?? []).map((x) => x.id));
        return [...(prev ?? []), ...d.filter((x) => !have.has(x.id))];
      });
    });
  }, []);

  // 언어를 바꾸면 그 언어의 글(이미 받은 부분 모두)과 이름 사전을 받는다. 받는 동안은 잠깐 불러오는 중 화면
  useEffect(() => {
    if (!core || texts[lang]) return;
    const parts: TopicPart[] = archiveLoadedRef.current ? ["recent", "archive"] : ["recent"];
    Promise.all([loadTexts(lang, parts), loadNames(lang)]).then(([tx]) => {
      if (tx === null) setLoadError(true);
      setTexts((prev) => ({ ...prev, [lang]: tx ?? {} }));
    });
  }, [lang, core, texts]);
  useEffect(() => {
    if (!topics) return;
    // 링크로 연 토픽이 최근 목록에 없으면 바로, 아니면 잠시 뒤에
    if (selection?.kind === "topic" && !topics.some((x) => x.id === selection.id)) {
      loadArchive();
      return;
    }
    const timer = window.setTimeout(loadArchive, 1500);
    return () => window.clearTimeout(timer);
  }, [topics, selection, loadArchive]);

  // 링크로 연 토픽이 없을 때: 다른 토픽에 합쳐졌으면 그쪽으로, 정말 없으면(보관 기간 지남 등) 안내하고 닫는다
  useEffect(() => {
    if (!topics || !archiveLoaded || selection?.kind !== "topic") return;
    if (topics.some((x) => x.id === selection.id)) return;
    const merged = topics.find((x) => x.aliases?.includes(selection.id));
    if (merged) {
      setSelection({ kind: "topic", id: merged.id });
      return;
    }
    setSelection(null);
    dispatchToast(
      <Toast>
        <ToastTitle>{STRINGS[lang].topicGone}</ToastTitle>
      </Toast>,
      { intent: "info", timeout: 5000, position: "bottom" },
    );
  }, [topics, archiveLoaded, selection]); // eslint-disable-line react-hooks/exhaustive-deps

  const articlesRequested = useRef(false);
  const loadArticles = useCallback(() => {
    if (articlesRequested.current) return;
    articlesRequested.current = true;
    load<ArticleRef[]>("articles.json").then((d) => setArticles(d ?? []));
  }, []);
  // 상세 패널을 열면 바로, 아니면 첫 화면이 뜨고 잠시 뒤에 미리 불러둔다
  useEffect(() => {
    if (selection?.kind === "topic") loadArticles();
  }, [selection, loadArticles]);
  useEffect(() => {
    // 느린 회선에서는 미리 받지 않고 상세 패널을 열 때 받는다 (기사 목록은 첫 화면 데이터만큼 크다)
    if (!topics || slowNetwork()) return;
    const timer = window.setTimeout(loadArticles, 1500);
    return () => window.clearTimeout(timer);
  }, [topics, loadArticles]);

  // Safari 상단 바 색을 고른 테마의 상단 띠와 맞춘다 (첫 화면은 index.astro가 미리 맞춰 둔다)
  useEffect(() => {
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEMES[themeId].header);
  }, [themeId]);

  // 상세 패널을 닫으면 연 곳(목록 항목 등)으로 포커스를 돌려준다 (키보드·화면 낭독기 사용자가 목록에서 위치를 잃지 않게).
  // 패널은 열리자마자 포커스를 가져가므로, 패널 밖에서 마지막으로 포커스를 받은 요소를 계속 기억해 둔다
  const lastOutside = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const onFocus = (e: FocusEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && el !== document.body && !el.closest?.('[role="dialog"]')) lastOutside.current = el;
    };
    document.addEventListener("focusin", onFocus);
    return () => document.removeEventListener("focusin", onFocus);
  }, []);
  const wasOpen = useRef(false);
  useEffect(() => {
    if (!selection && wasOpen.current) {
      // 패널이 닫히는 처리가 끝난 뒤에 (그 사이 포커스가 body로 가 있으면)
      const timer = window.setTimeout(() => {
        const el = lastOutside.current;
        const active = document.activeElement;
        const lost = !active || active === document.body || !!active.closest?.('[role="dialog"]');
        if (el && lost && document.contains(el)) el.focus({ preventScroll: true });
      }, 50);
      wasOpen.current = false;
      return () => window.clearTimeout(timer);
    }
    wasOpen.current = !!selection;
  }, [selection]);

  useEffect(() => {
    // 줄바꿈 규칙은 <html lang>을 보고 index.astro의 전역 CSS가 정한다 (포털로 그리는 패널·메뉴도 상속)
    document.documentElement.lang = lang;
    document.title = STRINGS[lang].docTitle;
  }, [lang]);

  const query = isVulnView(view) ? vulnQuery : newsQuery;

  // ── 방문 기록 (뒤로 가기) ──
  // 화면 이동과 '패널 열기'는 기록에 남기고(push), 검색·필터·패널 안에서 다음 항목 넘기기는 덮어쓴다(replace).
  // 그래서 뒤로 가기 한 번이면 패널이 닫히고, 한 번 더 누르면 이전 화면으로 간다.
  const fromPop = useRef(false);
  const panelPushed = useRef(false);
  const prevNav = useRef<{ view: View; sel: string | null }>({ view, sel: selection?.id ?? null });
  useEffect(() => {
    const sel = selection?.id ?? null;
    const prev = prevNav.current;
    let mode: "push" | "replace" = "replace";
    if (fromPop.current) {
      fromPop.current = false;
    } else if (prev.view !== view) {
      mode = "push";
      panelPushed.current = false;
    } else if (prev.sel === null && sel !== null) {
      mode = "push";
      panelPushed.current = true;
    }
    if (sel === null) panelPushed.current = false;
    writeUrl({ view, sort, q: query, filters, sel, lang }, mode);
    prevNav.current = { view, sel };
  }, [view, sort, query, filters, selection, lang]);

  useEffect(() => {
    const onPop = () => {
      const u = readUrl();
      fromPop.current = true;
      panelPushed.current = false;
      setViewState(u.view);
      setSelection(u.sel ? { kind: isVulnView(u.view) ? u.view : "topic", id: u.sel } : null);
      setFilters(u.filters);
      setSort(u.sort);
      if (isVulnView(u.view)) setVulnQuery(u.q);
      else setNewsQuery(u.q);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  /** 패널 닫기: 패널을 열 때 기록을 남겼으면 기록도 한 칸 되돌린다 (뒤로 가기와 같은 결과) */
  const closePanel = useCallback(() => {
    if (panelPushed.current) history.back();
    else setSelection(null);
  }, []);
  const select = useCallback(
    (sel: Selection | null) => (sel === null ? closePanel() : setSelection(sel)),
    [closePanel],
  );

  // 브리핑 화면에서 검색하면 토픽 전체로 넘어간다
  const setTopicQuery = (q: string) => {
    if (view === "briefing") setViewState("all");
    setNewsQuery(q);
  };

  // ── 열어 둔 화면도 새 소식을 받는다 ──
  // 1분마다(화면이 보일 때만) 갱신 시각을 보고, 바뀌었으면 화면을 비우지 않고 데이터만 바꿔 끼운다.
  // 이미 받아 둔 지난 토픽·기사·CVE 목록은 그대로 두고, 바뀐 것만 다시 받는다.
  const live = useRef({ updatedAt: "", core: null as TopicCore[] | null, lang });
  live.current.core = core;
  live.current.lang = lang;
  useEffect(() => {
    if (meta && !live.current.updatedAt) live.current.updatedAt = meta.updatedAt;
  }, [meta]);
  const refresh = useCallback(async () => {
    const m = await load<Meta>("meta.json", String(Date.now()));
    if (!m || !live.current.updatedAt || m.updatedAt === live.current.updatedAt) return;
    live.current.updatedAt = m.updatedAt;
    const v = m.updatedAt;
    const l = live.current.lang;
    const [recent, tx, , b, vcore] = await Promise.all([
      load<TopicCore[]>(topicFile("recent", "core"), v),
      loadTexts(l, ["recent"], v),
      loadNames(l, v),
      load<Briefing[]>("briefings.json", v),
      load<VulnData>("vulns-core.json", v),
    ]);
    if (!recent || !tx) return;
    const [arts, cves] = await Promise.all([
      articlesRequested.current ? load<ArticleRef[]>("articles.json", v) : null,
      cvesRequested.current ? load<CveEntry[]>("cves.json", v) : null,
    ]);
    const prev = live.current.core ?? [];
    const before = new Set(prev.map((x) => x.id));
    const added = recent.filter((x) => !before.has(x.id)).length;
    // 최근 목록에 없는 지난 토픽(보관분)은 남긴다. 최근 범위 안인데 빠진 것은 합쳐지거나 정리된 것이라 뺀다
    const recentIds = new Set(recent.map((x) => x.id));
    const cut = Date.now() - 31 * 86400_000;
    const kept = prev.filter((x) => !recentIds.has(x.id) && Date.parse(x.lastUpdated) < cut);
    // 다른 언어로 받아 둔 글은 낡았으므로 버린다 (그 언어로 바꾸면 다시 받는다)
    setTexts((old) => ({ [l]: { ...old[l], ...tx } }));
    setCore([...recent, ...kept]);
    if (b) setBriefings(b);
    if (vcore) setVulns((old) => ({ ...vcore, cves: cves ?? old?.cves ?? vcore.cves }));
    if (arts) setArticles(arts);
    setMeta(m);
    if (added > 0)
      dispatchToast(
        <Toast>
          <ToastTitle>{STRINGS[live.current.lang].liveNew(added)}</ToastTitle>
        </Toast>,
        { intent: "info", timeout: 6000, position: "bottom" },
      );
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const tick = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    const timer = window.setInterval(tick, 60_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [refresh]);

  const notifyCopied = () =>
    dispatchToast(
      <Toast>
        <ToastTitle media={<CheckmarkCircleFilled className={s.toastIcon} />}>{STRINGS[lang].linkCopied}</ToastTitle>
      </Toast>,
      { intent: "success", timeout: 2000, position: "bottom" },
    );

  // 키보드 단축키: / 검색, j·k 이전·다음 항목, Esc 닫기 (Outlook·Gmail과 같은 감각)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "Escape") {
        if (selection) closePanel();
        return;
      }
      if (isEditable(e.target)) return;
      if (e.key === "/") {
        const input = document.querySelector<HTMLInputElement>("header input, main input[type='search']");
        if (input) {
          e.preventDefault();
          input.focus();
        }
        return;
      }
      if (e.key === "j" || e.key === "k") {
        if (order.length === 0) return;
        const i = selection ? order.indexOf(selection.id) : -1;
        const next = e.key === "j" ? Math.min(order.length - 1, i + 1) : Math.max(0, i - 1);
        const kind = isVulnView(view) ? view : "topic";
        setSelection({ kind, id: order[i < 0 ? 0 : next] });
        // 고른 항목이 보이게 스크롤
        requestAnimationFrame(() =>
          document
            .querySelector("main [aria-current='true']")
            ?.scrollIntoView({ block: "nearest" }),
        );
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selection, order, view]);

  /** 위협 그룹 이름 등으로 토픽 전체를 검색 (기간 제한 없이) */
  const searchAll = (q: string) => {
    setSelection(null);
    setViewState("all");
    setFilters({ ...DEFAULT_FILTERS, days: 0 });
    setNewsQuery(q);
  };

  const setLang = (l: Lang) => {
    setLangState(l);
    saveLang(l);
  };

  const setView = (v: View) => {
    setViewState(v);
    setSelection(null);
    scroller.current?.scrollTo({ top: 0 });
  };

  const setTheme = (id: ThemeId) => {
    setThemeId(id);
    saveThemeId(id);
  };

  /** 휴대폰의 검색 버튼: 검색칸이 없는 화면(브리핑)이면 토픽 전체로 가서 검색칸에 커서를 둔다 */
  const focusSearch = () => {
    if (view === "briefing") setView("all");
    // 화면이 바뀐 뒤에 찾는다 (취약점·인시던트 화면은 처음 열 때 코드를 받는 시간이 있지만, 그 화면에 이미 있을 때만 이 길로 온다)
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const input = document.querySelector<HTMLInputElement>("main input[type='search']");
        input?.scrollIntoView({ block: "center" });
        input?.focus({ preventScroll: true });
      }),
    );
  };

  const counts = useMemo(() => {
    const c: Record<View, number | null> = {
      briefing: null,
      incidents: null,
      all: null,
      INTL: null,
      JP: null,
      kev: null,
      cve: null,
    };
    if (topics) {
      c.all = topics.length;
      // 인시던트 화면의 '최근 7일'과 같은 기준 (오늘 포함 달력 7일)
      const week = dayStart(6).getTime();
      c.incidents = topics.filter((n) => n.nature === "사건" && Date.parse(n.firstSeen) >= week).length;
      for (const r of ["INTL", "JP"] as Region[]) c[r] = topics.filter((n) => n.regions.includes(r)).length;
    }
    if (vulns) {
      c.kev = vulns.kev.length;
      c.cve = vulns.cves.length || meta?.cveCount || null;
    }
    return c;
  }, [topics, vulns, meta]);

  // 지난 방문 이후 새 소식 (탐색 메뉴의 +N)
  const fresh = useMemo(() => {
    const out: Partial<Record<View, number>> = {};
    if (!topics || lastVisit == null) return out;
    const xs = topics.filter((x) => isFresh(x, lastVisit));
    out.all = xs.length;
    out.incidents = xs.filter((x) => x.nature === "사건").length;
    for (const r of ["INTL", "JP"] as Region[]) out[r] = xs.filter((x) => x.regions.includes(r)).length;
    return out;
  }, [topics, lastVisit]);

  const regionItems = useMemo(
    () => (topics ?? []).filter((n) => view === "all" || !isTopicView(view) || n.regions.includes(view as Region)),
    [topics, view],
  );

  const failed = meta?.sources.filter((x) => !x.ok) ?? [];
  const pageTitle = view === "all" ? t.navAll : view === "INTL" || view === "JP" ? REGION_LABELS[lang][view] : "";

  return (
    <FluentProvider theme={theme}>
      <div className={s.root}>
        {/* 키보드 사용자를 위한 본문 바로가기: Tab을 처음 누를 때만 보인다 */}
        <a
          href="#main"
          className={s.skip}
          onClick={(e) => {
            e.preventDefault(); // 주소에 #main을 남기지 않는다 (popstate로 화면 상태를 다시 읽지 않게)
            document.getElementById("main")?.focus();
          }}
        >
          {t.skipToContent}
        </a>
        <AppHeader
          lang={lang}
          setLang={setLang}
          theme={themeId}
          setTheme={setTheme}
          narrow={narrow}
          menuOpen={menuOpen}
          openMenu={() => setMenuOpen(true)}
          onSearch={focusSearch}
          query={query}
          setQuery={isVulnView(view) ? setVulnQuery : setTopicQuery}
          searchPlaceholder={isVulnView(view) ? t.vulnSearch : t.search}
          meta={meta}
          onHome={() => {
            setNewsQuery("");
            setVulnQuery("");
            setView("briefing");
          }}
        />
        {narrow && (
          <MenuDrawer
            lang={lang}
            view={view}
            setView={setView}
            fresh={fresh}
            open={menuOpen}
            onClose={() => setMenuOpen(false)}
            counts={counts}
            footer={meta?.updatedAt && <CollectStatus lang={lang} meta={meta} compact={false} />}
          />
        )}
        <div className={s.scroll} ref={scroller}>
          {!narrow && <TopNav lang={lang} view={view} setView={setView} fresh={fresh} />}
          <main id="main" tabIndex={-1} className={s.main}>
            {failed.length > 0 && isTopicView(view) && (
              <MessageBar intent="warning" className={s.bar}>
                <MessageBarBody>{t.sourcesFailed(failed.map((x) => sourceLabel(lang, x.name)).join(", "))}</MessageBarBody>
              </MessageBar>
            )}
            {loadError && (
              <MessageBar intent="error" className={s.bar}>
                <MessageBarBody>{t.loadFailed}</MessageBarBody>
                <MessageBarActions>
                  <Button size="small" onClick={reload}>
                    {t.retry}
                  </Button>
                </MessageBarActions>
              </MessageBar>
            )}
            {meta?.updatedAt && Date.now() - Date.parse(meta.updatedAt) > STALE_MS && (
              <MessageBar intent="warning" className={s.bar}>
                <MessageBarBody>{t.staleData(relativeTime(lang, meta.updatedAt))}</MessageBarBody>
              </MessageBar>
            )}
            {topics === null || (view === "briefing" && briefings === null) ? (
              <LoadingSkeleton label={t.loading} />
            ) : (
              <div key={view} className={m.fade}>
                <Suspense fallback={<LoadingSkeleton label={t.loading} />}>
                {view === "briefing" ? (
                  <BriefingPage
                    lang={lang}
                    narrow={narrow}
                    briefings={briefings ?? []}
                    topics={topics}
                    vulns={vulns}
                    onOpen={(id) => setSelection({ kind: "topic", id })}
                    onVuln={(id) => setSelection({ kind: "kev", id })}
                    onSearch={searchAll}
                    onGo={setView}
                    onOrder={setOrder}
                  />
                ) : view === "incidents" ? (
                  <IncidentsPage
                    lang={lang}
                    topics={topics}
                    lastVisit={lastVisit}
                    query={newsQuery}
                    setQuery={setNewsQuery}
                    narrow={narrow}
                    selectedId={selection?.kind === "topic" ? selection.id : null}
                    onSelect={(id) => setSelection({ kind: "topic", id })}
                    onOrder={setOrder}
                  />
                ) : isVulnView(view) ? (
                  <VulnPage
                    lang={lang}
                    kind={view}
                    data={vulns}
                    topics={topics}
                    query={vulnQuery}
                    setQuery={setVulnQuery}
                    narrow={narrow}
                    selectedId={selection && selection.kind !== "topic" ? selection.id : null}
                    onSelect={(id) => setSelection({ kind: view, id })}
                    onOrder={setOrder}
                  />
                ) : (
                  <TopicsPage
                    lang={lang}
                    title={pageTitle}
                    showRegion={view === "all"}
                    items={regionItems}
                    vulns={vulns}
                    lastVisit={lastVisit}
                    filters={filters}
                    setFilters={setFilters}
                    sort={sort}
                    setSort={setSort}
                    query={newsQuery}
                    setQuery={setNewsQuery}
                    narrow={narrow}
                    selectedId={selection?.kind === "topic" ? selection.id : null}
                    onSelect={(id) => setSelection({ kind: "topic", id })}
                    onOrder={setOrder}
                    onReload={reload}
                    onCopied={notifyCopied}
                    onGo={setView}
                  />
                )}
                </Suspense>
              </div>
            )}
          </main>
          {!narrow && visits && (
            <footer className={s.visitors}>
              {t.visitors} · {t.visitorsToday} {visits.today.toLocaleString(LOCALE[lang])} · {t.visitorsTotal}{" "}
              {visits.total.toLocaleString(LOCALE[lang])}
            </footer>
          )}
          <DetailPanel
            lang={lang}
            narrow={narrow}
            selection={selection}
            topics={topics ?? []}
            news={articles}
            vulns={vulns}
            order={order}
            onCopied={notifyCopied}
            onSelect={select}
            onSearch={searchAll}
          />
        </div>
      </div>
      <Toaster toasterId={toasterId} />
    </FluentProvider>
  );
}
