// 왼쪽 탐색: Fluent 2 Nav (기본 260px, 640px 이하에서는 오버레이)
// 모양: 터미널 메뉴. 고정폭 글꼴, 선택 항목은 초록 글자 + 앞에 프롬프트(>). 선택되면 속이 찬(Filled) 아이콘으로 바뀐다.
import {
  NavDivider,
  NavDrawer,
  NavDrawerBody,
  NavDrawerFooter,
  NavItem,
  NavSectionHeader,
  makeStyles,
  mergeClasses,
  tokens,
} from "@fluentui/react-components";
import {
  AlertUrgentFilled,
  AlertUrgentRegular,
  BugFilled,
  BugRegular,
  bundleIcon,
  GlobeFilled,
  GlobeRegular,
  LayerFilled,
  LayerRegular,
  PeopleRegular,
  ShieldErrorFilled,
  ShieldErrorRegular,
  WeatherSunnyFilled,
  WeatherSunnyRegular,
} from "@fluentui/react-icons";
import { LOCALE, REGION_LABELS, STRINGS, type Lang } from "../i18n";
import { RegionMonogram } from "./marks";
import { useVisitors } from "./visitors";

export type View = "briefing" | "incidents" | "all" | "INTL" | "JP" | "kev" | "cve";
export const VIEWS: View[] = ["briefing", "incidents", "all", "INTL", "JP", "kev", "cve"];

// 선택되면 속이 찬 아이콘 (NavItem이 선택 상태에서 Filled 쪽을 보여준다)
const Briefing = bundleIcon(WeatherSunnyFilled, WeatherSunnyRegular);
const Incidents = bundleIcon(AlertUrgentFilled, AlertUrgentRegular);
const AllTopics = bundleIcon(LayerFilled, LayerRegular);
const Intl = bundleIcon(GlobeFilled, GlobeRegular);
const Kev = bundleIcon(ShieldErrorFilled, ShieldErrorRegular);
const Cve = bundleIcon(BugFilled, BugRegular);

const useStyles = makeStyles({
  drawer: {
    height: "100%",
    backgroundColor: tokens.colorNeutralBackground3,
    borderRight: `1px solid ${tokens.colorNeutralStroke2}`,
  },
  body: { paddingTop: "12px", paddingLeft: "8px", paddingRight: "8px" },
  // 터미널 메뉴: 선택 항목은 초록 글자 + 앞에 프롬프트(>)
  navItem: {
    backgroundColor: "transparent",
    borderRadius: tokens.borderRadiusMedium,
    paddingLeft: "28px",
    position: "relative",
    fontSize: tokens.fontSizeBase200,
    color: tokens.colorNeutralForeground2,
    ":hover": { backgroundColor: tokens.colorSubtleBackgroundHover, color: tokens.colorNeutralForeground1Hover },
    "& .fui-NavItem__icon": { width: "16px", height: "16px", fontSize: "16px", color: tokens.colorNeutralForeground4 },
    '&[aria-current="page"]': {
      backgroundColor: tokens.colorSubtleBackgroundSelected,
      color: tokens.colorBrandForeground1,
      fontWeight: tokens.fontWeightBold,
    },
    '&[aria-current="page"] .fui-NavItem__icon': { color: tokens.colorBrandForeground1 },
    '&[aria-current="page"]::before': {
      content: '">"',
      fontFamily: tokens.fontFamilyMonospace,
      position: "absolute",
      left: "10px",
      color: tokens.colorBrandForeground1,
    },
    // Fluent의 선택 막대는 쓰지 않는다 (프롬프트가 대신한다)
    '&[aria-current="page"]::after': { display: "none" },
  },
  section: {
    paddingLeft: "10px",
    color: tokens.colorNeutralForeground4,
    fontSize: tokens.fontSizeBase100,
    letterSpacing: "0.04em",
    "::before": { content: '"# "', fontFamily: tokens.fontFamilyMonospace },
  },
  item: { display: "flex", alignItems: "center", width: "100%", gap: "8px" },
  // 지난 방문 이후 새 소식 수
  fresh: {
    marginLeft: "auto",
    padding: "0 6px",
    borderRadius: tokens.borderRadiusSmall,
    backgroundColor: tokens.colorBrandBackground2,
    color: tokens.colorBrandForeground2,
    fontSize: tokens.fontSizeBase100,
    fontWeight: tokens.fontWeightSemibold,
    lineHeight: "16px",
    fontFamily: tokens.fontFamilyMonospace,
  },
  freshThenCount: { marginLeft: "6px" },
  count: {
    marginLeft: "auto",
    fontFamily: tokens.fontFamilyMonospace,
    color: tokens.colorNeutralForeground3,
    fontSize: tokens.fontSizeBase200,
    fontVariantNumeric: "tabular-nums",
  },
  // 방문자 수 (데스크톱만): 메뉴 맨 아래 한 줄
  visitors: {
    display: "flex",
    // Fluent 기본은 세로 쌓기라 한 줄로 되돌린다
    flexDirection: "row",
    alignItems: "center",
    columnGap: "8px",
    padding: "14px 18px 16px",
    borderTop: `1px solid ${tokens.colorNeutralStroke2}`,
    color: tokens.colorNeutralForeground3,
    fontSize: tokens.fontSizeBase200,
    fontVariantNumeric: "tabular-nums",
  },
  visitorsIcon: { fontSize: "16px", flexShrink: 0 },
  visitorsToday: { marginLeft: "auto" },
  visitorsDot: { color: tokens.colorNeutralForeground4 },
  visitorsNum: { fontFamily: tokens.fontFamilyMonospace, color: tokens.colorNeutralForeground1, fontWeight: tokens.fontWeightSemibold },
});

interface Props {
  lang: Lang;
  view: View;
  setView: (v: View) => void;
  open: boolean;
  overlay: boolean;
  onClose: () => void;
  counts: Record<View, number | null>;
  /** 지난 방문 이후 새 소식 수 */
  fresh: Partial<Record<View, number>>;
}

export function AppNav({ lang, view, setView, open, overlay, onClose, counts, fresh }: Props) {
  const s = useStyles();
  const item = s.navItem;
  const t = STRINGS[lang];
  const regions = REGION_LABELS[lang];
  const visits = useVisitors();

  const label = (text: string, v: View) => (
    <span className={s.item}>
      {text}
      {!!fresh[v] && (
        <span className={s.fresh} title={t.newSince(fresh[v]!)}>
          +{fresh[v]}
        </span>
      )}
      {counts[v] != null && (
        <span className={fresh[v] ? mergeClasses(s.count, s.freshThenCount) : s.count}>
          {counts[v]!.toLocaleString(LOCALE[lang])}
        </span>
      )}
    </span>
  );

  return (
    <NavDrawer
      className={s.drawer}
      open={open}
      type={overlay ? "overlay" : "inline"}
      onOpenChange={(_, d) => !d.open && onClose()}
      selectedValue={view}
      onNavItemSelect={(_, d) => {
        setView(d.value as View);
        if (overlay) onClose();
      }}
    >
      <NavDrawerBody className={s.body} style={{ overscrollBehavior: "contain" }}>
        <NavItem className={item} value="briefing" icon={<Briefing />}>
          {t.navBriefing}
        </NavItem>
        <NavItem className={item} value="incidents" icon={<Incidents />}>
          {label(t.navIncidents, "incidents")}
        </NavItem>

        <NavDivider />
        <NavSectionHeader className={s.section}>{t.navArticles}</NavSectionHeader>
        <NavItem className={item} value="all" icon={<AllTopics />}>
          {label(t.navAll, "all")}
        </NavItem>
        <NavItem className={item} value="JP" icon={<RegionMonogram region="JP" filled={view === "JP"} />}>
          {label(regions.JP, "JP")}
        </NavItem>
        <NavItem className={item} value="INTL" icon={<Intl />}>
          {label(regions.INTL, "INTL")}
        </NavItem>

        <NavDivider />
        <NavSectionHeader className={s.section}>{t.navVulns}</NavSectionHeader>
        <NavItem className={item} value="kev" icon={<Kev />}>
          {label(t.navKev, "kev")}
        </NavItem>
        <NavItem className={item} value="cve" icon={<Cve />}>
          {label(t.navCve, "cve")}
        </NavItem>
      </NavDrawerBody>
      {!overlay && visits && (
        <NavDrawerFooter className={s.visitors}>
          <PeopleRegular className={s.visitorsIcon} aria-hidden />
          <span>{t.visitors}</span>
          <span className={s.visitorsToday}>
            {t.visitorsToday} <span className={s.visitorsNum}>{visits.today.toLocaleString(LOCALE[lang])}</span>
          </span>
          <span className={s.visitorsDot} aria-hidden>
            ·
          </span>
          <span>
            {t.visitorsTotal} <span className={s.visitorsNum}>{visits.total.toLocaleString(LOCALE[lang])}</span>
          </span>
        </NavDrawerFooter>
      )}
    </NavDrawer>
  );
}
