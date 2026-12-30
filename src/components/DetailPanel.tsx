// 오른쪽 상세 패널. 넓은 화면에서는 목록 옆 읽기 창, 좁은 화면에서는 덮는 패널.
// Defender처럼 위·아래 화살표로 목록의 이전·다음 항목으로 이동한다.
import {
  Body1,
  Button,
  Caption1,
  DrawerBody,
  DrawerFooter,
  DrawerHeader,
  Link,
  OverlayDrawer,
  Spinner,
  Subtitle1,
  Subtitle2,
  Tag,
  Toolbar,
  ToolbarButton,
  Tooltip,
  makeStyles,
  mergeClasses,
  tokens,
} from "@fluentui/react-components";
import {
  ArrowDownRegular,
  ArrowUpRegular,
  BugRegular,
  DismissRegular,
  CheckmarkRegular,
  LinkRegular,
  OpenRegular,
  ShieldErrorRegular,
  SparkleRegular,
} from "@fluentui/react-icons";
import { useState, type ReactNode } from "react";
import type { Nature } from "../../shared/taxonomy";
import type { ArticleRef, CveEntry, KevEntry, Topic, VulnData } from "../../shared/types";
import { REGION_LABELS, STRINGS, tagLabel, type Lang } from "../i18n";
import { fullDateTime, pct, relativeTime, shortDate } from "./format";
import { EpssMark, NATURE_ICON, NatureMark } from "./marks";
import { ALERT, ALERT_SOFT, VIOLET, WARN, NATURE_TEXT, SCENE_TONE } from "./palette";
import { useMotion } from "./motion";
import { namesOf, safeUrl, sourceLabel, summaryOf, titleOf, vulnTypeOf } from "./text";
import { shareUrl } from "./share";
import { HEADER_HEIGHT } from "./theme";
import { PRIORITY_THRESHOLD } from "./TopicsPage";
import { nb } from "./NoBreak";

export type Selection = { kind: "topic"; id: string } | { kind: "kev" | "cve"; id: string };

/** 패널 제목 id: 패널(대화 상자)의 이름으로 쓴다. 한 번에 패널 하나만 열린다 */
const PANEL_TITLE_ID = "sg-panel-title";

const useStyles = makeStyles({
  surface: { boxShadow: tokens.shadow64 },
  // 넓은 화면: 상단 띠 아래부터 열어서 설정·수집 상태 버튼을 가리지 않는다
  belowHeader: { top: HEADER_HEIGHT, height: `calc(100% - ${HEADER_HEIGHT})`, maxHeight: `calc(100% - ${HEADER_HEIGHT})` },
  // 머리: 흰 바탕에 검은 글자. 맨 위 굵은 띠와 아이콘이 토픽 성격 색이다 (KEV는 사건 색, CVE는 취약점 공지 색)
  band: {
    borderTop: "8px solid transparent",
    paddingBottom: "12px",
    borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
    // 휴대폰: 아이콘을 버튼 줄로 올리고 대표 출처 버튼 줄은 빼서(아래 버튼과 같음) 머리가 화면 절반을 차지하지 않게
    "@media (max-width: 640px)": { paddingTop: "10px", paddingBottom: "14px" },
  },
  topBar: {
    display: "flex",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: "2px",
    marginRight: "-8px",
    marginTop: "-8px",
    "@media (max-width: 640px)": { marginTop: "-4px" },
  },
  // 버튼 줄의 성격 아이콘 (휴대폰에서만)
  barIcon: {
    display: "none",
    "@media (max-width: 640px)": {
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      width: "32px",
      height: "32px",
      marginRight: "auto",
      fontSize: "20px",
    },
  },
  mobileOnly: { display: "none", "@media (max-width: 640px)": { display: "inline-flex" } },
  heading: {
    display: "flex",
    gap: "16px",
    alignItems: "flex-start",
    marginTop: "4px",
    "@media (max-width: 640px)": { marginTop: "6px" },
  },
  headIcon: {
    display: "flex",
    alignItems: "center",
    height: "28px",
    flexShrink: 0,
    fontSize: "26px",
    "@media (max-width: 640px)": { display: "none" },
  },
  headText: { display: "flex", flexDirection: "column", gap: "8px", minWidth: 0 },
  title: {
    // h2의 브라우저 기본 위아래 여백을 지워 아이콘과 첫 줄을 맞춘다
    margin: 0,
    overflowWrap: "anywhere",
    fontSize: "23px",
    lineHeight: "32px",
    fontWeight: tokens.fontWeightBold,
    "@media (max-width: 640px)": { fontSize: "21px", lineHeight: "30px" },
  },
  metaRow: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: "4px 14px",
  },
  priority: {
    display: "inline-flex",
    alignItems: "center",
    height: "24px",
    padding: "0 8px",
    border: `1px solid ${ALERT}`,
    boxSizing: "border-box",
    backgroundColor: ALERT_SOFT,
    color: ALERT,
    fontWeight: tokens.fontWeightSemibold,
  },
  actions: {
    marginTop: "12px",
    marginLeft: "-8px",
    paddingTop: "6px",
    borderTop: "1px solid rgba(22,25,26,0.18)",
    "@media (max-width: 640px)": { display: "none" },
  },
  body: { display: "flex", flexDirection: "column", paddingBottom: "16px", overscrollBehavior: "contain" },
  section: { padding: "18px 0", borderTop: `1px solid ${tokens.colorNeutralStroke2}`, ":first-child": { borderTop: "none" } },
  sectionTitle: { display: "block", margin: "0 0 12px" },
  summary: {
    margin: 0,
    paddingLeft: "20px",
    display: "flex",
    flexDirection: "column",
    gap: "10px",
    fontSize: "17px",
    lineHeight: "29px",
    color: tokens.colorNeutralForeground1,
    overflowWrap: "anywhere",
  },
  grid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "14px 24px" },
  field: { display: "flex", flexDirection: "column", gap: "4px", minWidth: 0 },
  full: { gridColumn: "1 / -1" },
  label: { color: tokens.colorNeutralForeground3 },
  value: { lineHeight: "26px", overflowWrap: "anywhere" },
  tags: { display: "flex", flexWrap: "wrap", gap: "6px" },
  technique: { fontWeight: tokens.fontWeightSemibold, marginRight: "6px" },
  // ATT&CK 기법 칩: 누르면 MITRE 페이지로 간다
  techChip: {
    display: "inline-flex",
    alignItems: "center",
    minHeight: "28px",
    padding: "2px 10px",
    backgroundColor: tokens.colorBrandBackground2,
    color: tokens.colorBrandForeground2,
    fontSize: tokens.fontSizeBase200,
    lineHeight: "22px",
    textDecorationLine: "none",
    ":hover": { backgroundColor: tokens.colorBrandBackground2Hover, textDecorationLine: "underline" },
    ":focus-visible": { outline: `2px solid ${tokens.colorStrokeFocus2}` },
  },
  // 흐름: 세로 선과 점으로 이은 시간순 목록
  timeline: { listStyle: "none", margin: 0, padding: 0, position: "relative" },
  tlItem: {
    position: "relative",
    paddingLeft: "22px",
    paddingBottom: "14px",
    "::before": {
      content: '""',
      position: "absolute",
      left: "5px",
      top: "8px",
      bottom: "-8px",
      width: "2px",
      backgroundColor: tokens.colorNeutralStroke2,
    },
    ":last-child::before": { display: "none" },
  },
  tlDot: {
    position: "absolute",
    left: 0,
    top: "5px",
    width: "12px",
    height: "12px",
    borderRadius: "50%",
    border: `2px solid ${tokens.colorNeutralBackground1}`,
    boxSizing: "border-box",
  },
  tlMeta: {
    display: "flex",
    flexWrap: "wrap",
    gap: "2px 10px",
    color: tokens.colorNeutralForeground3,
    fontSize: tokens.fontSizeBase200,
  },
  tlKind: { fontWeight: tokens.fontWeightSemibold },
  tlTitle: { display: "block", marginTop: "2px", lineHeight: "26px" },
  cveRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "12px",
    padding: "6px 0",
    borderBottom: `1px solid ${tokens.colorNeutralStroke3}`,
  },
  cveId: { fontVariantNumeric: "tabular-nums" },
  notice: {
    display: "flex",
    gap: "6px",
    alignItems: "flex-start",
    color: tokens.colorNeutralForeground3,
    paddingTop: "12px",
  },
  related: { display: "flex", flexDirection: "column", gap: "12px" },
  relatedItem: { display: "flex", flexDirection: "column", gap: "2px" },
  footer: { borderTop: `1px solid ${tokens.colorNeutralStroke2}`, paddingTop: "12px" },
});

const KIND_COLOR: Record<string, string> = {
  vendor: VIOLET,
  cert: WARN,
  news: tokens.colorBrandForeground1,
};

type Styles = ReturnType<typeof useStyles>;

function Field({ s, label, children, full }: { s: Styles; label: string; children: ReactNode; full?: boolean }) {
  return (
    <div className={mergeClasses(s.field, full && s.full)}>
      <Caption1 className={s.label}>{label}</Caption1>
      <Body1 className={s.value}>{children}</Body1>
    </div>
  );
}

function Section({ s, title, children }: { s: Styles; title: string; children: ReactNode }) {
  return (
    <section className={s.section}>
      <Subtitle2 as="h3" className={s.sectionTitle}>
        {title}
      </Subtitle2>
      {children}
    </section>
  );
}

interface Props {
  lang: Lang;
  narrow: boolean;
  selection: Selection | null;
  topics: Topic[];
  /** 상세 패널의 흐름에 쓰는 기사 목록. 아직 불러오는 중이면 null */
  news: ArticleRef[] | null;
  vulns: VulnData | null;
  order: string[];
  onCopied: () => void;
  onSelect: (sel: Selection | null) => void;
  onSearch: (q: string) => void;
}

export function DetailPanel(p: Props) {
  const s = useStyles();
  const m = useMotion();
  const t = STRINGS[p.lang];
  const sel = p.selection;
  const [copied, setCopied] = useState(false);

  const idx = sel ? p.order.indexOf(sel.id) : -1;
  const go = (delta: number) => {
    const next = p.order[idx + delta];
    if (sel && next) p.onSelect({ ...sel, id: next });
  };

  const copy = async () => {
    try {
      // 토픽은 공유용 주소(링크 미리보기에 제목·요약이 뜬다), 취약점은 지금 주소
      await navigator.clipboard.writeText(sel?.kind === "topic" ? shareUrl(p.lang, sel.id) : location.href);
      p.onCopied();
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // 클립보드 권한이 없으면 조용히 넘어간다
    }
  };

  let content: {
    head: ReactNode;
    body: ReactNode;
    footer: ReactNode;
    /** 머리의 띠와 아이콘 색을 정하는 성격 */
    band: Nature;
    /** 휴대폰 버튼 줄에 보일 성격 아이콘 */
    icon: ReactNode;
    /** 링크 복사 가능 (토픽만) */
    share: boolean;
  } | null = null;
  if (sel?.kind === "topic") {
    const topic = p.topics.find((x) => x.id === sel.id);
    if (topic) content = topicContent(topic, p, s, { copied, copy });
  } else if (sel) {
    const v =
      sel.kind === "kev" ? p.vulns?.kev.find((k) => k.cveID === sel.id) : p.vulns?.cves.find((c) => c.id === sel.id);
    if (v) content = vulnContent(sel.kind, v, p, s);
  }

  const inner = content && (
    <>
      <DrawerHeader className={s.band} style={{ borderTopColor: SCENE_TONE[content.band].floor }}>
        <div className={s.topBar}>
          <span className={s.barIcon} style={{ color: NATURE_TEXT[content.band] }} aria-hidden>
            {content.icon}
          </span>
          {content.share && (
            <Tooltip content={copied ? t.copied : t.copyLink} relationship="label">
              <Button
                appearance="subtle"
                className={s.mobileOnly}
                icon={copied ? <CheckmarkRegular /> : <LinkRegular />}
                onClick={copy}
              />
            </Tooltip>
          )}
          <Tooltip content={t.prevItem} relationship="label">
            <Button appearance="subtle" icon={<ArrowUpRegular />} disabled={idx <= 0} onClick={() => go(-1)} />
          </Tooltip>
          <Tooltip content={t.nextItem} relationship="label">
            <Button
              appearance="subtle"
              icon={<ArrowDownRegular />}
              disabled={idx < 0 || idx >= p.order.length - 1}
              onClick={() => go(1)}
            />
          </Tooltip>
          <Tooltip content={t.close} relationship="label">
            <Button appearance="subtle" icon={<DismissRegular />} onClick={() => p.onSelect(null)} />
          </Tooltip>
        </div>
        {content.head}
      </DrawerHeader>
      {/* 항목이 바뀔 때 내용이 부드럽게 바뀌도록 선택 id로 다시 그린다 */}
      <DrawerBody key={sel?.id} className={mergeClasses(s.body, m.fade)}>
        {content.body}
      </DrawerBody>
      <DrawerFooter className={s.footer}>{content.footer}</DrawerFooter>
    </>
  );

  // 본문 옆에 끼워 넣으면 본문 폭이 줄어 카드·목록이 찌부러진다. 폭과 상관없이 본문 위에 띄우고,
  // 넓은 화면에서는 뒤의 목록을 계속 누를 수 있게 둔다(non-modal).
  return (
    <OverlayDrawer
      className={mergeClasses(s.surface, !p.narrow && s.belowHeader)}
      open={!!content}
      onOpenChange={(_, d) => !d.open && p.onSelect(null)}
      position="end"
      size={p.narrow ? "full" : "medium"}
      modalType={p.narrow ? "modal" : "non-modal"}
      aria-labelledby={PANEL_TITLE_ID}
    >
      {inner}
    </OverlayDrawer>
  );
}

/** 대표 출처: 벤더 분석 글이 있으면 그것(가장 자세함), 없으면 최신 기사 */
function representative(articles: ArticleRef[]): ArticleRef | undefined {
  return articles.find((n) => n.sourceKind === "vendor") ?? articles[0];
}

function topicContent(topic: Topic, p: Props, s: Styles, clip: { copied: boolean; copy: () => void }) {
  const L = p.lang;
  const t = STRINGS[L];
  const Icon = NATURE_ICON[topic.nature];
  const byId = new Map((p.news ?? []).map((n) => [n.id, n]));
  const articles = topic.articleIds.map((id) => byId.get(id)).filter((n): n is ArticleRef => !!n);
  const main = representative(articles);
  const title = titleOf(L, topic);
  const summary = summaryOf(L, topic);
  const actors = namesOf(L, topic.entities.actors, true);
  const orgs = namesOf(L, topic.entities.orgs, true);
  const epss = p.vulns?.mentioned ?? {};
  const articleTitle = (n: ArticleRef) => titleOf(L, n, n.title);

  const head = (
    <>
      <div className={s.heading}>
        <span className={s.headIcon} style={{ color: NATURE_TEXT[topic.nature] }} aria-hidden>
          <Icon />
        </span>
        <div className={s.headText}>
          <Subtitle1 as="h2" id={PANEL_TITLE_ID} className={s.title}>
            {nb(title)}
          </Subtitle1>
          <Caption1 className={s.metaRow}>
            {topic.importance >= PRIORITY_THRESHOLD && <span className={s.priority}>{t.priority}</span>}
            <NatureMark nature={topic.nature} lang={L} />
            <span>{topic.regions.map((r) => REGION_LABELS[L][r]).join(" · ")}</span>
            <span>{t.sourcesCount(topic.sources.length)}</span>
            <span>{relativeTime(L, topic.lastUpdated)}</span>
          </Caption1>
        </div>
      </div>
      <Toolbar size="small" className={s.actions}>
        {main && (
          <ToolbarButton
            as="a"
            href={safeUrl(main.url)}
            target="_blank"
            rel="noopener noreferrer"
            icon={<OpenRegular />}
          >
            {t.openSource}
          </ToolbarButton>
        )}
        <ToolbarButton icon={<LinkRegular />} onClick={clip.copy}>
          {clip.copied ? t.copied : t.copyLink}
        </ToolbarButton>
      </Toolbar>
    </>
  );

  const tagList = (values: string[]) =>
    values.length ? (
      <div className={s.tags}>
        {values.map((v) => (
          <Tag key={v} size="small" appearance="outline">
            {tagLabel(L, v)}
          </Tag>
        ))}
      </div>
    ) : (
      <span className={s.label}>{t.none}</span>
    );

  const hasAnalysis = topic.techniques.length > 0 || topic.iocTypes.length > 0;

  const body = (
    <>
      <Section s={s} title={t.summary}>
        <ul className={s.summary}>
          {summary.map((line, i) => (
            <li key={i}>{nb(line)}</li>
          ))}
        </ul>
      </Section>

      {hasAnalysis && (
        <Section s={s} title={t.analysis}>
          <div className={s.grid}>
            {topic.techniques.length > 0 && (
              <Field s={s} label={t.techniques} full>
                <div className={s.tags}>
                  {topic.techniques.map((x) => (
                    <a
                      key={x.id}
                      className={s.techChip}
                      href={`https://attack.mitre.org/techniques/${x.id.replace(".", "/")}/`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <span className={s.technique}>{x.id}</span>
                      {x.name}
                    </a>
                  ))}
                </div>
              </Field>
            )}
            <Field s={s} label={t.iocTypes} full>
              {topic.iocTypes.length ? tagList(topic.iocTypes) : <span className={s.label}>{t.noIoc}</span>}
            </Field>
          </div>
        </Section>
      )}

      <Section s={s} title={`${t.timeline} · ${t.articles(articles.length)}`}>
        {p.news === null && <Spinner size="tiny" />}
        <ol className={s.timeline}>
          {[...articles].reverse().map((n) => (
            <li key={n.id} className={s.tlItem}>
              <span
                className={s.tlDot}
                style={{ backgroundColor: KIND_COLOR[n.sourceKind] ?? KIND_COLOR.news }}
                aria-hidden
              />
              <div className={s.tlMeta}>
                <span>{shortDate(L, n.publishedAt)}</span>
                <span className={s.tlKind}>{sourceLabel(L, n.sourceName)}</span>
                <span>{t.kind[n.sourceKind]}</span>
              </div>
              <Link className={s.tlTitle} href={safeUrl(n.url)} target="_blank" rel="noopener noreferrer">
                {nb(articleTitle(n))}
              </Link>
            </li>
          ))}
        </ol>
      </Section>

      <Section s={s} title={t.classification}>
        <div className={s.grid}>
          <Field s={s} label={t.attackTypes}>
            {tagList(topic.attackTypes)}
          </Field>
          <Field s={s} label={t.sectors}>
            {tagList(topic.sectors)}
          </Field>
        </div>
      </Section>

      {(topic.entities.cves.length > 0 || actors.length > 0 || orgs.length > 0) && (
        <Section s={s} title={t.entities}>
          <div className={s.grid}>
            {topic.entities.cves.length > 0 && (
              <Field s={s} label={t.cves} full>
                {topic.entities.cves.map((cve) => (
                  <div key={cve} className={s.cveRow}>
                    <Link
                      className={s.cveId}
                      onClick={() => {
                        const inKev = p.vulns?.kev.some((k) => k.cveID === cve);
                        const inCve = p.vulns?.cves.some((c) => c.id === cve);
                        if (inKev) p.onSelect({ kind: "kev", id: cve });
                        else if (inCve) p.onSelect({ kind: "cve", id: cve });
                        else window.open(`https://nvd.nist.gov/vuln/detail/${cve}`, "_blank", "noopener");
                      }}
                    >
                      {cve}
                    </Link>
                    <Caption1>
                      <EpssMark
                        epss={epss[cve]?.epss ?? null}
                        percentile={epss[cve]?.percentile ?? null}
                        tip={t.epssTip}
                      />
                    </Caption1>
                  </div>
                ))}
              </Field>
            )}
            {actors.length > 0 && (
              <Field s={s} label={t.actors}>
                <div className={s.tags}>
                  {actors.map((a) => (
                    <Tag key={a} size="small" appearance="brand" as="button" onClick={() => p.onSearch(a)}>
                      {a}
                    </Tag>
                  ))}
                </div>
              </Field>
            )}
            {orgs.length > 0 && (
              <Field s={s} label={t.orgs}>
                {orgs.join(", ")}
              </Field>
            )}
          </div>
        </Section>
      )}

      <Section s={s} title={t.details}>
        <div className={s.grid}>
          <Field s={s} label={t.firstSeen}>
            {fullDateTime(L, topic.firstSeen)}
          </Field>
          <Field s={s} label={t.lastUpdated}>
            {fullDateTime(L, topic.lastUpdated)}
          </Field>
        </div>
        <Caption1 className={s.notice}>
          <SparkleRegular aria-hidden />
          {t.aiNotice}
        </Caption1>
      </Section>
    </>
  );

  const footer = main ? (
    <Button
      appearance="primary"
      as="a"
      href={safeUrl(main.url)}
      target="_blank"
      rel="noopener noreferrer"
      icon={<OpenRegular />}
    >
      {t.openSource}
    </Button>
  ) : null;

  return { head, body, footer, band: topic.nature, icon: <Icon />, share: true };
}

function vulnContent(kind: "kev" | "cve", v: KevEntry | CveEntry, p: Props, s: Styles) {
  const L = p.lang;
  const t = STRINGS[L];
  const id = kind === "kev" ? (v as KevEntry).cveID : (v as CveEntry).id;
  const kev = kind === "kev" ? (v as KevEntry) : p.vulns?.kev.find((k) => k.cveID === id);
  const cve = kind === "cve" ? (v as CveEntry) : p.vulns?.cves.find((c) => c.id === id);
  const related = p.topics.filter((x) => x.entities.cves.includes(id));
  const nvd = `https://nvd.nist.gov/vuln/detail/${id}`;

  const head = (
    <div className={s.heading}>
      <span className={s.headIcon} style={{ color: kev ? ALERT : WARN }} aria-hidden>
        {kev ? <ShieldErrorRegular /> : <BugRegular />}
      </span>
      <div className={s.headText}>
        <Subtitle1 as="h2" id={PANEL_TITLE_ID} translate="no" className={mergeClasses(s.title, s.cveId)}>
          {id}
        </Subtitle1>
        {kev && (
          <Body1>
            {vulnTypeOf(L, kev.vulnerabilityName) && <b>{vulnTypeOf(L, kev.vulnerabilityName)} · </b>}
            {kev.vulnerabilityName}
          </Body1>
        )}
        {!kev && cve && vulnTypeOf(L, cve.description) && <Body1>{vulnTypeOf(L, cve.description)}</Body1>}
        <Caption1 className={s.metaRow}>
          {kev && <span>{t.inKev}</span>}
          {kev?.ransomware && <span className={s.priority}>{t.ransomware}</span>}
          {cve?.cvss != null && (
            <span>
              CVSS {cve.cvss.toFixed(1)} {cve.severity ? `· ${cve.severity}` : ""}
            </span>
          )}
          <span>EPSS {pct(kev?.epss ?? cve?.epss ?? null)}</span>
        </Caption1>
      </div>
    </div>
  );

  const body = (
    <>
      <Section s={s} title={t.description}>
        <Body1 className={s.value}>{kev?.shortDescription ?? cve?.description}</Body1>
      </Section>
      {kev && (
        <Section s={s} title={t.requiredAction}>
          <Body1 className={s.value}>{kev.requiredAction}</Body1>
        </Section>
      )}
      <Section s={s} title={t.details}>
        <div className={s.grid}>
          {kev && <Field s={s} label={t.colVendor}>{`${kev.vendorProject} · ${kev.product}`}</Field>}
          {kev && (
            <Field s={s} label={t.colAdded}>
              {kev.dateAdded}
            </Field>
          )}
          {kev && (
            <Field s={s} label={t.colDue}>
              {kev.dueDate}
            </Field>
          )}
          {cve && (
            <Field s={s} label={t.colPublished}>
              {cve.published.slice(0, 10)}
            </Field>
          )}
          <Field s={s} label={t.colEpss}>
            <EpssMark
              epss={kev?.epss ?? cve?.epss ?? null}
              percentile={kev?.epssPercentile ?? cve?.epssPercentile ?? null}
              tip={t.epssTip}
            />
          </Field>
        </div>
      </Section>
      <Section s={s} title={`${t.relatedTopics} (${related.length})`}>
        {related.length === 0 ? (
          <Caption1 className={s.label}>{t.noRelatedTopics}</Caption1>
        ) : (
          <div className={s.related}>
            {related.map((x) => (
              <div key={x.id} className={s.relatedItem}>
                <Link onClick={() => p.onSelect({ kind: "topic", id: x.id })}>{titleOf(L, x)}</Link>
                <Caption1 className={s.label}>
                  {t.sourcesCount(x.sources.length)} · {relativeTime(L, x.lastUpdated)}
                </Caption1>
              </div>
            ))}
          </div>
        )}
      </Section>
    </>
  );

  const footer = (
    <Button appearance="primary" as="a" href={nvd} target="_blank" rel="noopener noreferrer" icon={<OpenRegular />}>
      {t.openNvd}
    </Button>
  );

  // KEV(실제 악용)는 사건 색, CVE는 취약점 공지 색
  return {
    head,
    body,
    footer,
    band: (kev ? "사건" : "취약점 공지") as Nature,
    icon: kev ? <ShieldErrorRegular /> : <BugRegular />,
    share: false,
  };
}
