// 메뉴. 넓은 화면은 상단 띠 아래 가로 한 줄(TopNav), 휴대폰은 '메뉴'를 누르면 옆에서 나오는 서랍(MenuDrawer).
import {
  Button,
  NavDivider,
  NavDrawer,
  NavDrawerBody,
  NavDrawerFooter,
  NavDrawerHeader,
  NavItem,
  NavSectionHeader,
  Subtitle2,
  makeStyles,
  tokens,
} from "@fluentui/react-components";
import { DismissRegular } from "@fluentui/react-icons";
import type { ReactNode } from "react";
import { LOCALE, REGION_LABELS, STRINGS, type Lang } from "../i18n";
import { PAGE_WIDTH } from "./theme";

export type View = "briefing" | "incidents" | "all" | "INTL" | "JP" | "kev" | "cve";
/** 메뉴에 보이는 순서 */
export const VIEWS: View[] = ["briefing", "incidents", "all", "JP", "INTL", "kev", "cve"];

const viewName = (lang: Lang, v: View): string => {
  const t = STRINGS[lang];
  const names: Record<View, string> = {
    briefing: t.navBriefing,
    incidents: t.navIncidents,
    all: t.navAll,
    JP: REGION_LABELS[lang].JP,
    INTL: REGION_LABELS[lang].INTL,
    kev: t.navKev,
    cve: t.navCve,
  };
  return names[v];
};

const useStyles = makeStyles({
  // ── 가로 메뉴 ──
  top: { backgroundColor: tokens.colorNeutralBackground2, borderBottom: `1px solid ${tokens.colorNeutralStroke2}` },
  topInner: {
    boxSizing: "border-box",
    maxWidth: PAGE_WIDTH,
    margin: "0 auto",
    padding: "0 32px",
    display: "flex",
    flexWrap: "wrap",
    gap: "0 26px",
  },
  link: {
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
    minHeight: "48px",
    fontSize: "17px",
    lineHeight: "24px",
    fontWeight: tokens.fontWeightSemibold,
    whiteSpace: "nowrap",
    color: tokens.colorBrandForegroundLink,
    textDecorationLine: "none",
    ":hover": { color: tokens.colorBrandForegroundLinkHover, boxShadow: `inset 0 -4px 0 ${tokens.colorBrandStroke2}` },
    ":focus-visible": { outline: `3px solid ${tokens.colorStrokeFocus2}`, outlineOffset: "-3px" },
    '&[aria-current="page"]': { boxShadow: `inset 0 -4px 0 ${tokens.colorBrandStroke1}` },
  },
  // 지난 방문 이후 새 소식 수
  fresh: {
    padding: "0 6px",
    backgroundColor: tokens.colorBrandBackground2,
    color: tokens.colorBrandForeground2,
    fontSize: tokens.fontSizeBase100,
    lineHeight: "20px",
    fontWeight: tokens.fontWeightSemibold,
    fontVariantNumeric: "tabular-nums",
  },
  // ── 서랍 ──
  drawer: { backgroundColor: tokens.colorNeutralBackground1 },
  head: { display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: "8px 8px 4px 18px" },
  body: { padding: "0 8px" },
  item: {
    minHeight: "48px",
    alignItems: "center",
    paddingLeft: "14px",
    fontSize: tokens.fontSizeBase300,
    backgroundColor: "transparent",
    ":hover": { backgroundColor: tokens.colorSubtleBackgroundHover },
    '&[aria-current="page"]': {
      backgroundColor: tokens.colorSubtleBackgroundSelected,
      color: tokens.colorBrandForeground2,
      fontWeight: tokens.fontWeightBold,
    },
    // Fluent의 선택 막대는 쓰지 않는다 (바탕색으로 충분하다)
    '&[aria-current="page"]::after': { display: "none" },
  },
  section: { paddingLeft: "14px", color: tokens.colorNeutralForeground3, fontSize: tokens.fontSizeBase200 },
  itemRow: { display: "flex", alignItems: "center", width: "100%", gap: "8px" },
  count: { marginLeft: "auto", color: tokens.colorNeutralForeground3, fontVariantNumeric: "tabular-nums" },
  foot: { padding: "8px 8px 12px", "& .fui-Button": { width: "100%", maxWidth: "none", minHeight: "44px", justifyContent: "flex-start", textAlign: "left", paddingLeft: "10px" }, borderTop: `1px solid ${tokens.colorNeutralStroke2}` },
});

interface Props {
  lang: Lang;
  view: View;
  setView: (v: View) => void;
  /** 지난 방문 이후 새 소식 수 */
  fresh: Partial<Record<View, number>>;
}

function Fresh({ lang, n }: { lang: Lang; n?: number }) {
  const s = useStyles();
  if (!n) return null;
  return (
    <span className={s.fresh} title={STRINGS[lang].newSince(n)}>
      +{n.toLocaleString(LOCALE[lang])}
    </span>
  );
}

export function TopNav({ lang, view, setView, fresh }: Props) {
  const s = useStyles();
  return (
    <nav className={s.top} aria-label={STRINGS[lang].menu}>
      <div className={s.topInner}>
        {VIEWS.map((v) => (
          <a
            key={v}
            className={s.link}
            href={`?${v === "briefing" ? "" : `view=${v}&`}lang=${lang}`}
            aria-current={v === view ? "page" : undefined}
            onClick={(e) => {
              // 새 탭으로 열기는 그대로 두고, 그냥 클릭은 페이지를 다시 읽지 않고 이동
              if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
              e.preventDefault();
              setView(v);
            }}
          >
            {viewName(lang, v)}
            <Fresh lang={lang} n={fresh[v]} />
          </a>
        ))}
      </div>
    </nav>
  );
}

export function MenuDrawer({
  lang,
  view,
  setView,
  fresh,
  open,
  onClose,
  counts,
  footer,
}: Props & {
  open: boolean;
  onClose: () => void;
  counts: Record<View, number | null>;
  /** 맨 아래 한 줄 (수집 상태) */
  footer: ReactNode;
}) {
  const s = useStyles();
  const t = STRINGS[lang];
  const item = (v: View) => (
    <NavItem className={s.item} value={v}>
      <span className={s.itemRow}>
        {viewName(lang, v)}
        <Fresh lang={lang} n={fresh[v]} />
        {counts[v] != null && <span className={s.count}>{counts[v]!.toLocaleString(LOCALE[lang])}</span>}
      </span>
    </NavItem>
  );
  return (
    <NavDrawer
      className={s.drawer}
      open={open}
      type="overlay"
      position="end"
      onOpenChange={(_, d) => !d.open && onClose()}
      selectedValue={view}
      onNavItemSelect={(_, d) => {
        setView(d.value as View);
        onClose();
      }}
    >
      <NavDrawerHeader className={s.head}>
        <Subtitle2 as="h2" style={{ margin: 0 }}>
          {t.menu}
        </Subtitle2>
        <Button appearance="subtle" icon={<DismissRegular />} aria-label={t.close} onClick={onClose} />
      </NavDrawerHeader>
      <NavDrawerBody className={s.body} style={{ overscrollBehavior: "contain" }}>
        {item("briefing")}
        {item("incidents")}
        <NavDivider />
        <NavSectionHeader className={s.section}>{t.navArticles}</NavSectionHeader>
        {item("all")}
        {item("JP")}
        {item("INTL")}
        <NavDivider />
        <NavSectionHeader className={s.section}>{t.navVulns}</NavSectionHeader>
        {item("kev")}
        {item("cve")}
      </NavDrawerBody>
      <NavDrawerFooter className={s.foot}>{footer}</NavDrawerFooter>
    </NavDrawer>
  );
}
