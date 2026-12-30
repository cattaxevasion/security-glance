// 상단 띠: 사이트 이름 · 검색 · 수집 상태 · 설정(테마·언어). 휴대폰은 검색 버튼 · 설정 · 메뉴
import { Button, SearchBox, Tooltip, makeStyles, tokens } from "@fluentui/react-components";
import { ChevronDownRegular, SearchRegular, ShieldRegular } from "@fluentui/react-icons";
import type { Meta } from "../../shared/types";
import { STRINGS, type Lang } from "../i18n";
import { CollectStatus } from "./CollectStatus";
import type { ThemeId } from "./palette";
import { Settings } from "./Settings";
import { HEADER_HEIGHT, PAGE_WIDTH, sg } from "./theme";

const useStyles = makeStyles({
  // Safari 상단 바 색(theme-color)도 이 바탕색과 맞춘다 (App.tsx, index.astro)
  bar: { flexShrink: 0, position: "relative", zIndex: 2, backgroundColor: sg.header, color: sg.onHeader },
  inner: {
    boxSizing: "border-box",
    height: HEADER_HEIGHT,
    maxWidth: PAGE_WIDTH,
    margin: "0 auto",
    padding: "0 20px 0 32px",
    display: "flex",
    alignItems: "center",
    gap: "4px",
    "@media (max-width: 640px)": { padding: "0 4px 0 12px", gap: 0 },
  },
  brand: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    // 나머지(검색·설정)는 오른쪽 끝으로
    marginRight: "auto",
    padding: "4px",
    marginLeft: "-6px",
    fontSize: "23px",
    lineHeight: "32px",
    fontWeight: tokens.fontWeightBold,
    whiteSpace: "nowrap",
    // 사이트 이름을 누르면 첫 화면(오늘의 브리핑)으로
    color: "inherit",
    textDecorationLine: "none",
    ":hover": { textDecorationLine: "underline", textUnderlineOffset: "4px" },
    ":focus-visible": { outline: `3px solid ${tokens.colorStrokeFocus2}` },
    "@media (max-width: 640px)": { fontSize: "18px", gap: "6px" },
  },
  brandIcon: { fontSize: "28px", "@media (max-width: 640px)": { fontSize: "24px" } },
  search: {
    width: "360px",
    maxWidth: "none",
    flexShrink: 1,
    minWidth: "160px",
    marginRight: "8px",
    backgroundColor: tokens.colorNeutralBackground1,
    "& input::placeholder": { color: tokens.colorNeutralForeground3 },
  },
  button: {
    minWidth: "44px",
    minHeight: "44px",
    paddingLeft: "10px",
    paddingRight: "10px",
    color: "inherit",
    whiteSpace: "nowrap",
    ":hover": { color: "inherit", textDecorationLine: "underline", textUnderlineOffset: "4px" },
    ":hover:active": { color: "inherit" },
    "& .fui-Button__icon": { color: "inherit" },
    ":hover .fui-Button__icon": { color: "inherit" },
  },
  menuText: { "@media (max-width: 349px)": { display: "none" } },
});

interface Props {
  lang: Lang;
  setLang: (l: Lang) => void;
  theme: ThemeId;
  setTheme: (id: ThemeId) => void;
  narrow: boolean;
  menuOpen: boolean;
  openMenu: () => void;
  query: string;
  setQuery: (q: string) => void;
  searchPlaceholder: string;
  meta: Meta | null;
  /** 사이트 이름을 눌렀을 때: 오늘의 브리핑으로 */
  onHome: () => void;
  /** 휴대폰의 검색 버튼: 검색칸이 있는 화면으로 */
  onSearch: () => void;
}

export function AppHeader(p: Props) {
  const { lang, narrow, meta } = p;
  const s = useStyles();
  const t = STRINGS[lang];

  return (
    <header className={s.bar}>
      <div className={s.inner}>
        <a
          className={s.brand}
          href={`${import.meta.env.BASE_URL.replace(/\/?$/, "/")}?lang=${lang}`}
          onClick={(e) => {
            // 새 탭으로 열기(가운데·Ctrl 클릭)는 그대로 두고, 그냥 클릭은 페이지를 다시 읽지 않고 이동
            if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
            e.preventDefault();
            p.onHome();
          }}
        >
          <ShieldRegular className={s.brandIcon} aria-hidden />
          Security Glance
        </a>

        {narrow ? (
          <Button appearance="transparent" className={s.button} icon={<SearchRegular />} aria-label={p.searchPlaceholder} onClick={p.onSearch} />
        ) : (
          <Tooltip content={t.shortcuts} relationship="description" positioning="below">
            <SearchBox
              className={s.search}
              size="medium"
              placeholder={p.searchPlaceholder}
              aria-label={p.searchPlaceholder}
              value={p.query}
              onChange={(_, d) => p.setQuery(d.value)}
            />
          </Tooltip>
        )}
        {!narrow && meta?.updatedAt && <CollectStatus lang={lang} meta={meta} compact className={s.button} />}
        <Settings lang={lang} setLang={p.setLang} theme={p.theme} setTheme={p.setTheme} narrow={narrow} className={s.button} />
        {narrow && (
          <Button
            appearance="transparent"
            className={s.button}
            icon={<ChevronDownRegular />}
            iconPosition="after"
            aria-label={t.menu}
            aria-expanded={p.menuOpen}
            onClick={p.openMenu}
          >
            <span className={s.menuText}>{t.menu}</span>
          </Button>
        )}
      </div>
    </header>
  );
}
