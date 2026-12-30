// 오늘의 브리핑: 첫 화면. 왼쪽은 읽는 글(헤드라인 → 차례 → 소식별 본문), 오른쪽은 조치 기한·주목 인시던트·위협 그룹 위젯.
// 휴대폰은 스토리 카드가 본문을 대신하고, 아래에 소식 제목 목록과 위젯이 이어진다.
import {
  Button,
  Caption1,
  Menu,
  MenuItemRadio,
  MenuList,
  MenuPopover,
  MenuTrigger,
  makeStyles,
  mergeClasses,
  tokens,
} from "@fluentui/react-components";
import { ChevronDownRegular, HistoryRegular } from "@fluentui/react-icons";
import { lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Briefing, Topic, VulnData } from "../../shared/types";
import { LOCALE, REGION_LABELS, STRINGS, tagLabel, type Lang } from "../i18n";
import type { View } from "./AppNav";
import { BreakingBar } from "./Breaking";
import { daysLeft, relativeTime, timeOfDay } from "./format";
import { NATURE_ICON } from "./marks";
import { NATURE_TEXT, WARN } from "./palette";
import { stagger, useMotion } from "./motion";
import { usePageStyles } from "./page";
import { namesOf, pendingEn, textOf, titleOf } from "./text";
import { PRIORITY_THRESHOLD, rankScore } from "./TopicsPage";
import { nb } from "./NoBreak";
import { Typewriter } from "./Typewriter";

// 휴대폰에서만 쓰는 스토리 카드는 그때 받는다
const BriefingStories = lazy(() => import("./BriefingStories").then((m) => ({ default: m.BriefingStories })));

const useStyles = makeStyles({
  // 휴대폰: 속보 띠·스토리가 헤더 바로 아래부터 화면 폭 전체로
  pageFlush: { paddingTop: 0 },
  // ── 본문 2단: 왼쪽 글, 오른쪽 위젯 ──
  grid: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr)",
    gap: "32px 56px",
    "@media (min-width: 1000px)": { gridTemplateColumns: "minmax(0, 1fr) 320px", alignItems: "start" },
    "@media (max-width: 640px)": { marginTop: "28px" },
  },
  // ── 머리: 날짜 · 제목 · 헤드라인 · 차례 ──
  dateRow: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "0 12px",
    fontSize: "17px",
    lineHeight: "28px",
    color: tokens.colorNeutralForeground3,
  },
  archive: { marginRight: "-12px" },
  heroTitle: { margin: "0 0 12px", fontSize: "clamp(32px, 3.6vw, 42px)", lineHeight: 1.25, fontWeight: tokens.fontWeightBold },
  heroText: { margin: "0 0 20px", fontSize: "21px", lineHeight: "34px" },
  toc: {
    margin: "0 0 32px",
    padding: "14px 20px 14px 44px",
    backgroundColor: tokens.colorNeutralBackground2,
    fontSize: "17px",
    lineHeight: "28px",
    "& li": { padding: "3px 0" },
  },
  link: {
    color: tokens.colorBrandForegroundLink,
    textDecorationLine: "underline",
    textDecorationThickness: "1px",
    textUnderlineOffset: "4px",
    ":hover": { color: tokens.colorBrandForegroundLinkHover, textDecorationThickness: "2px" },
    ":focus-visible": { outline: `3px solid ${tokens.colorStrokeFocus2}` },
  },
  items: { margin: 0, padding: 0, listStyle: "none" },
  item: { padding: "26px 0 10px", borderTop: `1px solid ${tokens.colorNeutralStroke2}` },
  band: { display: "flex", flexWrap: "wrap", gap: "0 14px", marginBottom: "6px", fontSize: "16px", lineHeight: "26px", color: tokens.colorNeutralForeground3 },
  nature: { display: "inline-flex", alignItems: "center", gap: "5px", fontWeight: tokens.fontWeightBold },
  natureIcon: { fontSize: "18px", display: "inline-flex" },
  title: { margin: "0 0 12px", fontSize: "26px", lineHeight: "36px", fontWeight: tokens.fontWeightBold, ":focus": { outline: "none" } },
  body: { margin: "0 0 18px", fontSize: "18px", lineHeight: "32px" },
  why: { margin: "0 0 10px", padding: "2px 0 2px 18px", borderLeft: `6px solid ${tokens.colorBrandStroke2}`, fontSize: "17px", lineHeight: "29px" },
  whyLabel: { display: "block", fontWeight: tokens.fontWeightBold },
  // 글 속 링크처럼 보이는 버튼 (상세 패널을 연다)
  more: { minHeight: "44px", padding: 0, border: "none", background: "none", font: "inherit", fontSize: "17px", cursor: "pointer", textAlign: "left" },
  // ── 위젯 ──
  rail: { display: "flex", flexDirection: "column", gap: "36px", minWidth: 0 },
  widget: { paddingTop: "12px", borderTop: `3px solid ${tokens.colorBrandStroke2}` },
  widgetHead: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", marginBottom: "6px" },
  widgetTitle: { margin: 0, fontSize: "20px", lineHeight: "28px", fontWeight: tokens.fontWeightBold },
  widgetSub: { display: "block", color: tokens.colorNeutralForeground3 },
  widgetAction: { flexShrink: 0, marginRight: "-8px", color: tokens.colorBrandForegroundLink },
  wList: { margin: 0, padding: 0, listStyle: "none", "& > li": { borderTop: `1px solid ${tokens.colorNeutralStroke2}` } },
  wItem: {
    display: "block",
    width: "100%",
    padding: "12px 0",
    border: "none",
    background: "none",
    font: "inherit",
    textAlign: "left",
    color: "inherit",
    cursor: "pointer",
    // 휴대폰은 누른 뒤에도 hover가 남아서 마우스가 있을 때만
    "@media (hover: hover)": {
      ":hover": { backgroundColor: tokens.colorSubtleBackgroundHover },
      ":hover .sg-title": { textDecorationLine: "underline", textDecorationThickness: "1px", textUnderlineOffset: "4px" },
    },
    ":focus-visible": { outline: `3px solid ${tokens.colorStrokeFocus2}` },
  },
  // 이름 왼쪽, 남은 날 오른쪽
  wSplit: { display: "flex", justifyContent: "space-between", gap: "12px" },
  wTitle: { display: "block", fontSize: "17px", lineHeight: "26px", fontWeight: tokens.fontWeightSemibold },
  wName: { display: "block", fontSize: "16px", lineHeight: "25px" },
  wCve: { fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200, fontVariantNumeric: "tabular-nums" },
  wDue: { flexShrink: 0, fontSize: "16px", lineHeight: "25px", fontWeight: tokens.fontWeightBold, color: WARN },
  wMeta: { display: "block", marginTop: "2px", fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200, color: tokens.colorNeutralForeground3 },
  // 휴대폰의 '오늘의 소식' 목록: 번호 + 제목
  numbered: { display: "grid", gridTemplateColumns: "26px minmax(0, 1fr)" },
  number: { fontSize: "18px", lineHeight: "26px", fontWeight: tokens.fontWeightBold, color: tokens.colorBrandForeground1 },
  wBand: { display: "flex", flexWrap: "wrap", gap: "0 10px", marginTop: "2px", fontSize: tokens.fontSizeBase200, lineHeight: "24px", color: tokens.colorNeutralForeground3 },
  chips: { display: "flex", flexWrap: "wrap", gap: "8px", paddingTop: "4px" },
  chip: {
    display: "inline-flex",
    alignItems: "center",
    gap: "8px",
    minHeight: "36px",
    padding: "0 12px",
    // 손가락으로 누르기 좋게
    "@media (max-width: 640px)": { minHeight: "44px" },
    border: `1px solid ${tokens.colorNeutralStroke1}`,
    backgroundColor: tokens.colorNeutralBackground1,
    font: "inherit",
    fontSize: tokens.fontSizeBase200,
    color: tokens.colorNeutralForeground1,
    cursor: "pointer",
    ":hover": { backgroundColor: tokens.colorNeutralBackground1Hover },
    ":focus-visible": { outline: `3px solid ${tokens.colorStrokeFocus2}` },
  },
  chipCount: { color: tokens.colorNeutralForeground3, fontVariantNumeric: "tabular-nums" },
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

/** 조치 기한이 이 안에 든 KEV를 '조치 기한 임박'에 올린다 (취약점 화면과 같은 기준) */
const DUE_DAYS = 7;

function Widget(p: {
  title: string;
  sub?: string;
  action?: { label: string; onClick: () => void };
  index: number;
  children: ReactNode;
}) {
  const s = useStyles();
  const m = useMotion();
  return (
    <section className={mergeClasses(s.widget, m.enter)} style={stagger(p.index + 1, 80)}>
      <div className={s.widgetHead}>
        <div>
          <h2 className={s.widgetTitle}>{p.title}</h2>
          {p.sub && <Caption1 className={s.widgetSub}>{p.sub}</Caption1>}
        </div>
        {p.action && (
          <Button appearance="transparent" className={s.widgetAction} onClick={p.action.onClick}>
            {p.action.label}
          </Button>
        )}
      </div>
      {p.children}
    </section>
  );
}

/** 성격 · 지역 · 출처 수 */
function Band({ lang, topic }: { lang: Lang; topic: Topic }) {
  const s = useStyles();
  const Icon = NATURE_ICON[topic.nature];
  return (
    <>
      <span className={s.nature} style={{ color: NATURE_TEXT[topic.nature] }}>
        <span className={s.natureIcon} aria-hidden>
          <Icon />
        </span>
        {tagLabel(lang, topic.nature)}
      </span>
      <span>
        {topic.regions.map((r) => REGION_LABELS[lang][r]).join(" · ")} · {STRINGS[lang].sourcesCount(topic.sources.length)}
      </span>
    </>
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
    const due = kevAll
      .filter((k) => daysLeft(k.dueDate) >= 0 && daysLeft(k.dueDate) <= DUE_DAYS)
      .sort((a, b2) => a.dueDate.localeCompare(b2.dueDate));
    // 기한이 가까운 것이 없는 주에는 새로 등록된 것을 대신 보여준다
    const kev = (due.length ? due : kevAll).slice(0, 5);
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
    return { incidents, kev, isDue: due.length > 0, actors, sinceBriefing };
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
  const itemTitle = (it: Briefing["items"][number]) => pendingEn(lang, textOf(lang, it.titleKo, it.titleJa, it.titleEn));

  /** 차례에서 고른 소식으로 이동. 주소에 #을 남기면 뒤로 가기 처리(App)와 섞이므로 직접 옮긴다 */
  const jump = (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    const el = document.getElementById(id);
    el?.focus({ preventScroll: true });
    el?.closest("li")?.scrollIntoView({ block: "start" });
  };

  return (
    <div className={mergeClasses(ps.page, p.narrow && b && s.pageFlush)}>
      {p.narrow && b ? (
        <Suspense fallback={null}>
          <BreakingBar lang={lang} topics={topics} onOpen={p.onOpen} variant="strip" />
          <BriefingStories lang={lang} briefing={b} topics={byId} dateLabel={fmtDate(b.date)} onOpen={p.onOpen} />
        </Suspense>
      ) : (
        <BreakingBar lang={lang} topics={topics} onOpen={p.onOpen} variant="banner" />
      )}

      <div className={s.grid}>
        {p.narrow && b ? (
          // 휴대폰: 스토리를 넘겨 보지 않아도 무슨 소식이 있는지 한눈에
          <Widget index={0} title={t.briefingList(b.items.length)}>
            <ol className={s.wList}>
              {b.items.map((it, i) => {
                const topic = byId.get(it.topicId);
                return (
                  <li key={it.topicId}>
                    <button className={mergeClasses(s.wItem, s.numbered)} disabled={!topic} onClick={() => topic && p.onOpen(topic.id)}>
                      <span className={s.number}>{i + 1}</span>
                      <span>
                        <span className={mergeClasses(s.wTitle, "sg-title")}>{nb(itemTitle(it))}</span>
                        {topic && (
                          <span className={s.wBand}>
                            <Band lang={lang} topic={topic} />
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </Widget>
        ) : (
          <div key={b?.date ?? "none"} className={m.enter}>
            <div className={s.dateRow}>
              {b && (
                <span>
                  {fmtDate(b.date)} · {t.aiGenerated}
                </span>
              )}
              {briefings.length > 1 && (
                <Menu checkedValues={{ date: [b?.date ?? ""] }} onCheckedValueChange={(_, d) => setDate(d.checkedItems[0])}>
                  <MenuTrigger disableButtonEnhancement>
                    <Button appearance="transparent" className={s.archive} icon={<HistoryRegular />}>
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
                `${t.briefingEmpty} ${t.briefingSub}`
              )}
            </p>
            {b && (
              <>
                <ol className={s.toc} aria-label={t.briefingList(b.items.length)}>
                  {b.items.map((it, i) => (
                    <li key={it.topicId}>
                      <a className={s.link} href={`#story-${i + 1}`} onClick={(e) => jump(e, `story-${i + 1}`)}>
                        {nb(itemTitle(it))}
                      </a>
                    </li>
                  ))}
                </ol>
                <ol className={s.items}>
                  {b.items.map((it, i) => {
                    const topic = byId.get(it.topicId);
                    return (
                      <li key={it.topicId} className={s.item}>
                        {topic && (
                          <div className={s.band}>
                            <Band lang={lang} topic={topic} />
                          </div>
                        )}
                        <h2 className={s.title} id={`story-${i + 1}`} tabIndex={-1}>
                          {i + 1}. {nb(itemTitle(it))}
                        </h2>
                        <p className={s.body}>{nb(pendingEn(lang, textOf(lang, it.bodyKo, it.bodyJa, it.bodyEn)))}</p>
                        <p className={s.why}>
                          <span className={s.whyLabel}>{t.briefingWhy}</span>
                          {nb(pendingEn(lang, textOf(lang, it.whyKo, it.whyJa, it.whyEn)))}
                        </p>
                        {topic && (
                          <button className={mergeClasses(s.more, s.link)} onClick={() => p.onOpen(topic.id)}>
                            {t.briefingMoreSources(topic.sources.length)}
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </>
            )}
          </div>
        )}

        {/* 오른쪽 위젯 (좁은 화면에서는 아래로) */}
        <aside className={s.rail}>
          {rail.sinceBriefing.length > 0 && b && (
            <Widget index={0} title={t.railSinceBriefing} sub={t.railSinceBriefingSub(timeOfDay(lang, b.generatedAt))}>
              <ul className={s.wList}>
                {rail.sinceBriefing.map((x) => (
                  <li key={x.id}>
                    <button className={s.wItem} onClick={() => p.onOpen(x.id)}>
                      <span className={mergeClasses(s.wTitle, "sg-title")}>{nb(topicTitle(x))}</span>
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

          {rail.kev.length > 0 && (
            <Widget
              index={0}
              title={rail.isDue ? t.railDue : t.railKev}
              sub="CISA KEV"
              action={{ label: t.viewAll, onClick: () => p.onGo("kev") }}
            >
              <ul className={s.wList}>
                {rail.kev.map((k) => (
                  <li key={k.cveID}>
                    <button className={mergeClasses(s.wItem, s.wSplit)} onClick={() => p.onVuln(k.cveID)}>
                      <span>
                        <span className={s.wName} translate="no">
                          {k.vendorProject} · {k.product}
                        </span>
                        <span className={mergeClasses(s.link, s.wCve)} translate="no">
                          {k.cveID}
                        </span>
                      </span>
                      {rail.isDue && <span className={s.wDue}>{t.dueSoon(daysLeft(k.dueDate))}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </Widget>
          )}

          <Widget index={1} title={t.railIncidents} sub={t.railWindow} action={{ label: t.viewAll, onClick: () => p.onGo("incidents") }}>
            {rail.incidents.length === 0 ? (
              <Caption1 className={s.empty}>{t.noneYet}</Caption1>
            ) : (
              <ul className={s.wList}>
                {rail.incidents.map((x) => (
                  <li key={x.id}>
                    <button className={s.wItem} onClick={() => p.onOpen(x.id)}>
                      <span className={mergeClasses(s.wTitle, "sg-title")}>{nb(topicTitle(x))}</span>
                      <span className={s.wMeta}>
                        {x.regions.map((r) => REGION_LABELS[lang][r]).join(" · ")} · {relativeTime(lang, x.lastUpdated)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Widget>

          <Widget index={2} title={t.railActors} sub={t.railWindow}>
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
