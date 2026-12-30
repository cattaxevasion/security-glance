// 오늘의 브리핑: 첫 화면. 위쪽 머리 패널에 AI 헤드라인, 왼쪽에 오늘의 항목,
// 오른쪽에 주목 인시던트·새 KEV·많이 언급된 위협 그룹 위젯 (넓은 화면에서 빈 공간을 정보로 채운다).
import {
  Button,
  Caption1,
  Menu,
  MenuItemRadio,
  MenuList,
  MenuPopover,
  MenuTrigger,
  Subtitle1,
  Subtitle2,
  Text,
  makeStyles,
  mergeClasses,
  tokens,
} from "@fluentui/react-components";
import {
  ArrowRightRegular,
  ChevronDownRegular,
  HistoryRegular,
} from "@fluentui/react-icons";
import { lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Nature } from "../../shared/taxonomy";
import type { Briefing, Topic, VulnData } from "../../shared/types";
import { LOCALE, REGION_LABELS, STRINGS, tagLabel, type Lang } from "../i18n";
import type { View } from "./AppNav";
import { relativeTime, timeOfDay } from "./format";
import { NATURE_ICON } from "./marks";
import { ACCENT, ALERT, NATURE_TEXT, VIOLET, WARN } from "./palette";
import { stagger, useMotion } from "./motion";
import { usePageStyles } from "./page";
import { namesOf, pendingEn, textOf, titleOf } from "./text";
import { PRIORITY_THRESHOLD, rankScore } from "./TopicsPage";
import { nb } from "./NoBreak";
import { Typewriter } from "./Typewriter";

// 휴대폰에서만 쓰는 스토리 카드는 그때 받는다
import { BreakingBar } from "./Breaking";
const BriefingStories = lazy(() => import("./BriefingStories").then((m) => ({ default: m.BriefingStories })));

const useStyles = makeStyles({
  // 휴대폰: 속보 띠·스토리가 헤더 바로 아래부터 화면 폭 전체로
  pageFlush: { paddingTop: 0 },
  // ── 머리 패널: 속보 줄 + 파일 경로 모양 라벨 + 큰 헤드라인 ──
  hero: {
    position: "relative",
    overflow: "hidden",
    padding: "28px 32px 30px",
    borderRadius: tokens.borderRadiusXLarge,
    color: tokens.colorNeutralForeground1,
    backgroundColor: tokens.colorNeutralBackground1,
    boxShadow: tokens.shadow4,
    "@media (max-width: 640px)": { padding: "20px 18px 22px" },
  },
  heroTop: {
    position: "relative",
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "8px",
    fontSize: tokens.fontSizeBase200,
    color: tokens.colorNeutralForeground3,
    "& .fui-Button": { fontWeight: tokens.fontWeightRegular },
  },
  aiChip: { display: "inline-flex", alignItems: "center", gap: "8px" },
  path: { fontFamily: tokens.fontFamilyMonospace },
  led: { width: "8px", height: "8px", borderRadius: "50%", backgroundColor: tokens.colorBrandForeground1 },
  heroDate: { marginLeft: "10px" },
  // 화면 제목은 작은 프롬프트 줄로, 헤드라인이 가장 크게
  heroTitle: {
    position: "relative",
    margin: "18px 0 8px",
    fontSize: tokens.fontSizeBase300,
    lineHeight: tokens.lineHeightBase300,
    fontWeight: tokens.fontWeightBold,
    color: tokens.colorBrandForeground1,
    "::before": { content: '"> "', fontFamily: tokens.fontFamilyMonospace },
  },
  heroText: {
    position: "relative",
    margin: 0,
    maxWidth: "980px",
    fontSize: "clamp(20px, 2.3vw, 30px)",
    lineHeight: 1.45,
    fontWeight: tokens.fontWeightBold,
    color: tokens.colorNeutralForeground1Hover,
  },
  heroBtn: { color: tokens.colorNeutralForeground2 },
  // ── 본문 2단 ──
  grid: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr)",
    gap: "20px",
    marginTop: "20px",
    "@media (min-width: 1180px)": { gridTemplateColumns: "minmax(0, 1fr) 340px", alignItems: "start" },
  },
  items: { display: "flex", flexDirection: "column", gap: "12px", margin: 0, padding: 0, listStyle: "none" },
  // 항목: 위에 [번호] 성격 · 지역 · 출처 수 한 줄, 그 아래 제목·본문 (왼쪽 칸으로 빼면 두 줄뿐이라 카드 아래가 텅 빈다)
  card: {
    padding: "18px 24px 20px",
    "@media (max-width: 640px)": { padding: "16px" },
  },
  band: {
    display: "flex",
    flexWrap: "wrap",
    gap: "0 12px",
    marginBottom: "8px",
    fontSize: tokens.fontSizeBase200,
    lineHeight: "22px",
    color: tokens.colorNeutralForeground3,
  },
  bandNature: { display: "flex", alignItems: "center", gap: "6px", fontWeight: tokens.fontWeightBold },
  bandIcon: { fontSize: "14px", display: "inline-flex" },
  bandNum: { fontFamily: tokens.fontFamilyMonospace },
  cardBody: { minWidth: 0 },
  title: {
    margin: "0 0 8px",
    fontSize: "20px",
    lineHeight: "29px",
    fontWeight: tokens.fontWeightBold,
    color: tokens.colorNeutralForeground1Hover,
  },
  body: { fontSize: "15px", lineHeight: "26px", color: tokens.colorNeutralForeground2, margin: 0 },
  why: {
    margin: "12px 0 0",
    padding: "10px 14px",
    borderRadius: tokens.borderRadiusMedium,
    border: `1px dashed ${tokens.colorBrandStroke2}`,
    color: tokens.colorNeutralForeground2,
    fontSize: tokens.fontSizeBase300,
    lineHeight: "22px",
  },
  whyLabel: {
    fontSize: tokens.fontSizeBase200,
    fontWeight: tokens.fontWeightBold,
    color: tokens.colorBrandForeground1,
    marginRight: "10px",
    "::before": { content: '"// "', fontFamily: tokens.fontFamilyMonospace },
  },
  more: { marginTop: "8px", marginLeft: "-8px" },
  // ── 오른쪽 위젯 ──
  rail: { display: "flex", flexDirection: "column", gap: "12px" },
  // 위젯: 패널 머리줄에 위젯별 색 표시등 + 고정폭 제목
  widget: { overflow: "hidden", padding: "0 18px 12px", "@media (max-width: 640px)": { padding: "0 16px 10px" } },
  widgetHead: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    margin: "0 -18px 8px",
    padding: "8px 18px",
    borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
    "& .fui-Button": { fontWeight: tokens.fontWeightRegular },
  },
  widgetLed: { width: "8px", height: "8px", borderRadius: "50%", flexShrink: 0, backgroundColor: "var(--widget-accent)" },
  widgetTitle: {
    flex: 1,
    minWidth: 0,
    "& .fui-Subtitle2": {
      margin: 0,
      fontSize: tokens.fontSizeBase200,
      lineHeight: tokens.lineHeightBase200,
      fontWeight: tokens.fontWeightBold,
      color: tokens.colorNeutralForeground1,
    },
  },
  widgetSub: { display: "block", color: tokens.colorNeutralForeground3 },
  wList: { margin: 0, padding: 0, listStyle: "none" },
  // 순서가 있는 목록: 01·02… 회색 번호
  wNumbered: {
    counterReset: "w",
    "& > li": { counterIncrement: "w", display: "grid", gridTemplateColumns: "28px minmax(0, 1fr)", alignItems: "start" },
    "& > li::before": {
      content: "counter(w, decimal-leading-zero)",
      paddingTop: "10px",
      fontSize: tokens.fontSizeBase200,
      lineHeight: tokens.lineHeightBase300,
      fontFamily: tokens.fontFamilyMonospace,
      color: tokens.colorNeutralForeground4,
      fontVariantNumeric: "tabular-nums",
    },
  },
  wItem: {
    display: "block",
    width: "100%",
    padding: "8px 8px",
    margin: "0 -8px",
    border: "none",
    borderRadius: tokens.borderRadiusMedium,
    background: "none",
    font: "inherit",
    textAlign: "left",
    color: "inherit",
    cursor: "pointer",
    transitionProperty: "background-color",
    transitionDuration: tokens.durationFaster,
    ":hover": { backgroundColor: tokens.colorSubtleBackgroundHover },
    ":focus-visible": { outline: `2px solid ${tokens.colorStrokeFocus2}` },
  },
  wOrg: {
    display: "block",
    fontSize: tokens.fontSizeBase200,
    lineHeight: "16px",
    fontWeight: tokens.fontWeightSemibold,
    color: tokens.colorNeutralForeground3,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  wTitle: {
    display: "-webkit-box",
    WebkitLineClamp: "2",
    WebkitBoxOrient: "vertical",
    overflow: "hidden",
    fontSize: tokens.fontSizeBase300,
    lineHeight: "20px",
    color: tokens.colorNeutralForeground1,
  },
  wMeta: {
    display: "block",
    marginTop: "2px",
    fontSize: tokens.fontSizeBase200,
    color: tokens.colorNeutralForeground3,
  },
  wCve: {
    fontFamily: tokens.fontFamilyMonospace,
    fontSize: tokens.fontSizeBase300,
    color: tokens.colorNeutralForeground1,
  },
  chips: { display: "flex", flexWrap: "wrap", gap: "6px" },
  chip: {
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
    height: "28px",
    padding: "0 10px",
    // 손가락으로 누르기 좋게
    "@media (max-width: 640px)": { height: "40px", padding: "0 14px" },
    borderRadius: tokens.borderRadiusMedium,
    border: `1px solid ${tokens.colorNeutralStroke1}`,
    backgroundColor: tokens.colorNeutralBackground1,
    font: "inherit",
    fontSize: tokens.fontSizeBase200,
    color: tokens.colorNeutralForeground1,
    cursor: "pointer",
    transitionProperty: "background-color, border-color",
    transitionDuration: tokens.durationFaster,
    ":hover": { backgroundColor: tokens.colorNeutralBackground1Hover },
    ":focus-visible": { outline: `2px solid ${tokens.colorStrokeFocus2}` },
  },
  chipCount: { fontFamily: tokens.fontFamilyMonospace, color: tokens.colorNeutralForeground3, fontVariantNumeric: "tabular-nums" },
  empty: { color: tokens.colorNeutralForeground3 },
});

interface Props {
  lang: Lang;
  /** 휴대폰 폭이면 브리핑을 스토리 카드로 보여준다 */
  narrow: boolean;
  briefings: Briefing[];
  topics: Topic[];
  vulns: VulnData | null;
  onOpen: (topicId: string) => void;
  onVuln: (cve: string) => void;
  onSearch: (q: string) => void;
  onGo: (view: View) => void;
  onOrder: (ids: string[]) => void;
}

/** 위젯 머리줄 표시등 색 */
const WIDGET_LED = { brand: ACCENT, incident: ALERT, kev: WARN, actor: VIOLET };

function Widget(p: {
  accent: keyof typeof WIDGET_LED;
  title: string;
  sub: string;
  action?: { label: string; onClick: () => void };
  index: number;
  children: ReactNode;
}) {
  const s = useStyles();
  const ps = usePageStyles();
  const m = useMotion();
  return (
    <section
      className={mergeClasses(ps.surface, s.widget, m.enter)}
      style={{ ...stagger(p.index + 2, 80), ["--widget-accent" as string]: WIDGET_LED[p.accent] }}
    >
      <div className={s.widgetHead}>
        <span className={s.widgetLed} aria-hidden />
        <div className={s.widgetTitle}>
          <Subtitle2 as="h2">{p.title}</Subtitle2>
          <Caption1 className={s.widgetSub}>{p.sub}</Caption1>
        </div>
        {p.action && (
          <Button size="small" appearance="transparent" onClick={p.action.onClick}>
            {p.action.label}
          </Button>
        )}
      </div>
      {p.children}
    </section>
  );
}

function BandIcon({ nature }: { nature: Nature }) {
  const s = useStyles();
  const Icon = NATURE_ICON[nature];
  return (
    <span className={s.bandIcon} aria-hidden>
      <Icon />
    </span>
  );
}

export function BriefingPage(p: Props) {
  const { lang, briefings, topics } = p;
  const s = useStyles();
  const ps = usePageStyles();
  const m = useMotion();
  const t = STRINGS[lang];
  const [date, setDate] = useState<string | null>(null);
  const b = briefings.find((x) => x.date === date) ?? briefings[0];
  // 브리핑 뒤에 다른 토픽에 합쳐진 항목도 찾아가도록 예전 id(aliases)도 함께
  const byId = useMemo(
    () => new Map(topics.flatMap((x) => [[x.id, x] as const, ...(x.aliases ?? []).map((a) => [a, x] as const)])),
    [topics],
  );

  const ids = useMemo(() => (b ? b.items.map((i) => i.topicId).filter((id) => byId.has(id)) : []), [b, byId]);
  useEffect(() => p.onOrder(ids), [ids]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── 오른쪽 위젯 데이터 (최근 7일) ──
  const rail = useMemo(() => {
    const since = Date.now() - 7 * 86400_000;
    const recent = topics.filter((x) => Date.parse(x.lastUpdated) >= since);
    const now = Date.now();
    const kevAll = p.vulns?.kev ?? [];
    const kevWeek = kevAll.filter((k) => Date.parse(k.dateAdded) >= since);
    const kev = (kevWeek.length ? kevWeek : kevAll).slice(0, 5);
    const actorCount = new Map<string, number>();
    for (const x of recent)
      for (const a of namesOf(lang, x.entities.actors)) actorCount.set(a, (actorCount.get(a) ?? 0) + 1);
    const actors = [...actorCount.entries()].sort((a, b2) => b2[1] - a[1]).slice(0, 12);
    // 브리핑(일본 시간 아침) 뒤에 새로 수집된 주목 토픽. 최신 브리핑을 볼 때만.
    const latest = b && b === briefings[0];
    const inBriefing = new Set(b?.items.map((i) => byId.get(i.topicId)?.id ?? i.topicId) ?? []);
    const after = latest ? Date.parse(b.generatedAt) : Infinity;
    const sinceBriefing = topics
      .filter(
        (x) =>
          !inBriefing.has(x.id) &&
          x.importance >= PRIORITY_THRESHOLD &&
          Date.parse(x.collectedAt ?? x.firstSeen) > after,
      )
      .sort((a, b2) => b2.importance - a.importance)
      .slice(0, 5);
    const above = new Set(sinceBriefing.map((x) => x.id));
    const incidents = recent
      // 브리핑과 바로 위 위젯에 이미 나온 사건은 빼서 같은 제목이 한 화면에 두 번 나오지 않게
      .filter((x) => x.nature === "사건" && !inBriefing.has(x.id) && !above.has(x.id))
      .sort((a, b2) => rankScore(b2, now) - rankScore(a, now))
      .slice(0, 5);
    return { incidents, kev, actors, sinceBriefing };
  }, [topics, byId, p.vulns, lang, b, briefings]);

  // 브리핑 날짜는 일본 시간의 날짜다. 보는 곳의 시간대로 바꾸면 유럽·미주에서 하루 전으로 나온다
  const fmtDate = (d: string) =>
    new Intl.DateTimeFormat(LOCALE[lang], {
      year: "numeric",
      month: "long",
      day: "numeric",
      weekday: "long",
      timeZone: "Asia/Tokyo",
    }).format(new Date(`${d}T00:00:00+09:00`));
  const topicTitle = (x: Topic) => titleOf(lang, x);

  return (
    <div className={mergeClasses(ps.page, p.narrow && b && s.pageFlush)}>
      {p.narrow && b ? (
        <Suspense fallback={null}>
          <BreakingBar lang={lang} topics={topics} onOpen={p.onOpen} variant="strip" />
          <BriefingStories lang={lang} briefing={b} topics={byId} dateLabel={fmtDate(b.date)} onOpen={p.onOpen} />
        </Suspense>
      ) : (
        <>
          {/* 배너 */}
          <header className={mergeClasses(s.hero, m.enter)} key={b?.date ?? "none"}>
            <BreakingBar lang={lang} topics={topics} onOpen={p.onOpen} variant="banner" />
            <div className={s.heroTop}>
              <span>
                <span className={s.aiChip}>
                  <span className={s.led} aria-hidden />
                  <span className={s.path}>{b ? `briefing/${b.date}` : "briefing"}</span> {t.aiGenerated}
                </span>
                {b && <span className={s.heroDate}>{fmtDate(b.date)}</span>}
              </span>
              {briefings.length > 1 && (
                <Menu
                  checkedValues={{ date: [b?.date ?? ""] }}
                  onCheckedValueChange={(_, d) => setDate(d.checkedItems[0])}
                >
                  <MenuTrigger disableButtonEnhancement>
                    <Button appearance="transparent" className={s.heroBtn} icon={<HistoryRegular />}>
                      {t.briefingArchive}
                      <ChevronDownRegular style={{ marginLeft: 4 }} />
                    </Button>
                  </MenuTrigger>
                  <MenuPopover>
                    <MenuList>
                      {briefings.map((x) => (
                        <MenuItemRadio key={x.date} name="date" value={x.date}>
                          {fmtDate(x.date)}
                        </MenuItemRadio>
                      ))}
                    </MenuList>
                  </MenuPopover>
                </Menu>
              )}
            </div>
            <h1 className={s.heroTitle}>{t.briefingTitle}</h1>
            <p className={s.heroText}>
              {b ? (
                <Typewriter text={pendingEn(lang, textOf(lang, b.headlineKo, b.headlineJa, b.headlineEn))} />
              ) : (
                t.briefingEmpty
              )}
            </p>
          </header>
        </>
      )}

      <div className={s.grid}>
        {/* 오늘의 항목 (모바일에서는 위의 스토리 카드가 대신한다) */}
        {p.narrow && b ? null : b ? (
          <ol className={s.items} key={`list-${b.date}`}>
            {b.items.map((it, i) => {
              const topic = byId.get(it.topicId);
              return (
                <li key={it.topicId} className={mergeClasses(ps.surface, s.card, m.enter)} style={stagger(i + 1, 90)}>
                  {/* 왼쪽 칸: [번호] 성격 · 지역 · 출처 수 */}
                  <div className={s.band}>
                    <span className={s.bandNature} style={{ color: topic ? NATURE_TEXT[topic.nature] : undefined }}>
                      <span className={s.bandNum}>[{String(i + 1).padStart(2, "0")}]</span>
                      {topic && (
                        <>
                          <BandIcon nature={topic.nature} />
                          {tagLabel(lang, topic.nature)}
                        </>
                      )}
                    </span>
                    {topic && (
                      <span>
                        {topic.regions.map((r) => REGION_LABELS[lang][r]).join(" · ")} ·{" "}
                        {t.sourcesCount(topic.sources.length)}
                      </span>
                    )}
                  </div>
                  <div className={s.cardBody}>
                    <h2 className={s.title}>{nb(pendingEn(lang, textOf(lang, it.titleKo, it.titleJa, it.titleEn)))}</h2>
                    <p className={s.body}>{nb(pendingEn(lang, textOf(lang, it.bodyKo, it.bodyJa, it.bodyEn)))}</p>
                    <p className={s.why}>
                      <span className={s.whyLabel}>{t.briefingWhy}</span>
                      {nb(pendingEn(lang, textOf(lang, it.whyKo, it.whyJa, it.whyEn)))}
                    </p>
                    {topic && (
                      <Button
                        className={s.more}
                        appearance="transparent"
                        icon={<ArrowRightRegular />}
                        iconPosition="after"
                        onClick={() => p.onOpen(topic.id)}
                      >
                        {t.briefingMore}
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        ) : (
          <div className={mergeClasses(ps.surface, ps.empty)}>
            <Subtitle1>{t.briefingEmpty}</Subtitle1>
            <Text>{t.briefingSub}</Text>
          </div>
        )}

        {/* 오른쪽 위젯 */}
        <aside className={s.rail}>
          {rail.sinceBriefing.length > 0 && b && (
            <Widget
              index={0}
              accent="brand"
              title={t.railSinceBriefing}
              sub={t.railSinceBriefingSub(timeOfDay(lang, b.generatedAt))}
            >
              <ul className={mergeClasses(s.wList, s.wNumbered)}>
                {rail.sinceBriefing.map((x) => (
                  <li key={x.id}>
                    <button className={s.wItem} onClick={() => p.onOpen(x.id)}>
                      <span className={s.wTitle}>{nb(topicTitle(x))}</span>
                      <span className={s.wMeta}>
                        {tagLabel(lang, x.nature)} · {x.regions.map((r) => REGION_LABELS[lang][r]).join(" · ")} ·{" "}
                        {relativeTime(lang, x.collectedAt ?? x.firstSeen)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </Widget>
          )}
          <Widget
            index={0}
            accent="incident"
            title={t.railIncidents}
            sub={t.railWindow}
            action={{ label: t.viewAll, onClick: () => p.onGo("incidents") }}
          >
            {rail.incidents.length === 0 ? (
              <Caption1 className={s.empty}>{t.noneYet}</Caption1>
            ) : (
              <ul className={mergeClasses(s.wList, s.wNumbered)}>
                {rail.incidents.map((x) => (
                  <li key={x.id}>
                    <button className={s.wItem} onClick={() => p.onOpen(x.id)}>
                      {namesOf(lang, x.entities.orgs).length > 0 && (
                        <span className={s.wOrg}>{namesOf(lang, x.entities.orgs).slice(0, 2).join(", ")}</span>
                      )}
                      <span className={s.wTitle}>{nb(topicTitle(x))}</span>
                      <span className={s.wMeta}>
                        {x.regions.map((r) => REGION_LABELS[lang][r]).join(" · ")} · {relativeTime(lang, x.lastUpdated)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Widget>

          <Widget
            index={1}
            accent="kev"
            title={t.railKev}
            sub="CISA KEV"
            action={{ label: t.viewAll, onClick: () => p.onGo("kev") }}
          >
            <ul className={mergeClasses(s.wList, s.wNumbered)}>
              {rail.kev.map((k) => (
                <li key={k.cveID}>
                  <button className={s.wItem} onClick={() => p.onVuln(k.cveID)}>
                    <span className={s.wCve}>{k.cveID}</span>
                    <span className={s.wMeta}>
                      {k.vendorProject} · {k.product} · {k.dateAdded}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </Widget>

          <Widget
            index={2}
            accent="actor"
            title={t.railActors}
            sub={t.railWindow}
          >
            {rail.actors.length === 0 ? (
              <Caption1 className={s.empty}>{t.noneYet}</Caption1>
            ) : (
              <div className={s.chips}>
                {rail.actors.map(([name, n]) => (
                  <button key={name} className={s.chip} onClick={() => p.onSearch(name)}>
                    {name}
                    <span className={s.chipCount}>{n}</span>
                  </button>
                ))}
              </div>
            )}
          </Widget>
        </aside>
      </div>

      {b && <Caption1 className={ps.footer}>{t.aiNotice}</Caption1>}
    </div>
  );
}
