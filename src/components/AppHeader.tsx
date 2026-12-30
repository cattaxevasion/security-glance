// 상단 앱 바: 터미널 상태 줄 (사이트 이름 · 검색 프롬프트 · 언어 · 수집 상태)
import {
  Body1,
  Button,
  Caption1,
  Divider,
  Hamburger,
  Menu,
  MenuItemRadio,
  MenuList,
  MenuPopover,
  MenuTrigger,
  Popover,
  PopoverSurface,
  PopoverTrigger,
  SearchBox,
  Tooltip,
  makeStyles,
  mergeClasses,
  tokens,
} from "@fluentui/react-components";
import {
  CheckmarkCircleFilled,
  ErrorCircleFilled,
  LocalLanguageRegular,
  ShieldRegular,
} from "@fluentui/react-icons";
import type { Meta } from "../../shared/types";
import { LANG_NAMES, REGION_LABELS, STRINGS, type Lang } from "../i18n";
import { fullDateTime, relativeTime } from "./format";
import { WARN } from "./palette";
import { sourceLabel } from "./text";

const useStyles = makeStyles({
  // 터미널 상태 줄: 검은 바. Safari 상단 바 색(theme-color)도 이 바탕색과 맞춰 index.astro에 둔다.
  bar: {
    height: "48px",
    flexShrink: 0,
    display: "grid",
    gridTemplateColumns: "auto 1fr auto",
    alignItems: "center",
    gap: "12px",
    paddingLeft: "4px",
    paddingRight: "8px",
    position: "relative",
    backgroundColor: tokens.colorNeutralBackground1,
    color: tokens.colorNeutralForeground1,
    borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
    zIndex: 2,
    "& .fui-Button": { fontWeight: tokens.fontWeightRegular },
  },
  left: { display: "flex", alignItems: "center", gap: "4px", minWidth: 0 },
  onBrand: {
    color: tokens.colorNeutralForeground2,
    ":hover": { color: tokens.colorNeutralForeground1Hover, backgroundColor: tokens.colorSubtleBackgroundHover },
    ":hover:active": { color: tokens.colorNeutralForeground1Hover, backgroundColor: tokens.colorSubtleBackgroundPressed },
  },
  brand: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    fontFamily: tokens.fontFamilyMonospace,
    fontSize: tokens.fontSizeBase300,
    fontWeight: tokens.fontWeightBold,
    whiteSpace: "nowrap",
    paddingLeft: "4px",
    // 사이트 이름을 누르면 첫 화면(오늘의 브리핑)으로
    color: tokens.colorBrandForeground1,
    textDecorationLine: "none",
    borderRadius: tokens.borderRadiusMedium,
    paddingRight: "6px",
    ":hover": { backgroundColor: tokens.colorSubtleBackgroundHover },
    ":focus-visible": { outline: `2px solid ${tokens.colorStrokeFocus2}`, outlineOffset: "2px" },
  },
  brandIcon: { fontSize: "18px" },
  center: { display: "flex", justifyContent: "center", minWidth: 0 },
  // 검색: 프롬프트($)가 붙은 입력 줄
  search: {
    width: "100%",
    maxWidth: "520px",
    backgroundColor: tokens.colorNeutralBackground5,
    border: `1px solid ${tokens.colorNeutralStroke1}`,
    borderRadius: tokens.borderRadiusMedium,
    "& input": { fontSize: tokens.fontSizeBase200 },
    "& input::placeholder": { color: tokens.colorNeutralForeground3 },
  },
  prompt: { fontFamily: tokens.fontFamilyMonospace, color: tokens.colorBrandForeground1, fontWeight: tokens.fontWeightBold },
  right: { display: "flex", alignItems: "center", gap: "2px" },
  // 수집 상태 표시등 (정상: 초록, 실패한 출처 있음: 빨강, 새 글이 끊긴 출처 있음: 노랑)
  led: { width: "8px", height: "8px", borderRadius: "50%", flexShrink: 0, backgroundColor: tokens.colorBrandForeground1 },
  ledBad: { backgroundColor: tokens.colorPaletteRedForeground1 },
  ledQuiet: { backgroundColor: WARN },
  // 표시등이 초록이 아닐 때 그 이유. 폭이 모자라면 숨기고, 눌러서 여는 목록 맨 위에서 알려준다
  ledNote: { marginLeft: "10px", fontSize: tokens.fontSizeBase200, "@media (max-width: 1023px)": { display: "none" } },
  status: { display: "flex", flexDirection: "column", gap: "8px", minWidth: "260px" },
  statusRow: { display: "flex", alignItems: "center", gap: "8px" },
  ok: { color: tokens.colorBrandForeground1, flexShrink: 0 },
  bad: { color: tokens.colorPaletteRedForeground1, flexShrink: 0 },
  muted: { color: tokens.colorNeutralForeground3 },
  stale: { color: WARN },
});

interface Props {
  lang: Lang;
  setLang: (l: Lang) => void;
  narrow: boolean;
  navOpen: boolean;
  toggleNav: () => void;
  query: string;
  setQuery: (q: string) => void;
  searchPlaceholder: string;
  meta: Meta | null;
  /** 사이트 이름을 눌렀을 때: 오늘의 브리핑으로 */
  onHome: () => void;
}

export function AppHeader({
  lang,
  setLang,
  narrow,
  navOpen,
  toggleNav,
  query,
  setQuery,
  searchPlaceholder,
  meta,
  onHome,
}: Props) {
  const s = useStyles();
  const t = STRINGS[lang];
  const failed = meta?.sources.filter((x) => !x.ok) ?? [];
  // 읽히기는 하는데 새 글이 끊긴 출처. 수집 상태를 열어 보지 않아도 알 수 있게 표시등 색도 바꾼다
  const quiet = meta?.sources.filter((x) => x.ok && x.quiet) ?? [];

  return (
    <header className={s.bar}>
      <div className={s.left}>
        <Tooltip content={navOpen ? t.collapseNav : t.expandNav} relationship="label">
          <Hamburger className={s.onBrand} onClick={toggleNav} aria-expanded={navOpen} />
        </Tooltip>
        <a
          className={s.brand}
          href={`${import.meta.env.BASE_URL.replace(/\/?$/, "/")}?lang=${lang}`}
          onClick={(e) => {
            // 새 탭으로 열기(가운데·Ctrl 클릭)는 그대로 두고, 그냥 클릭은 페이지를 다시 읽지 않고 이동
            if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
            e.preventDefault();
            onHome();
          }}
        >
          <ShieldRegular className={s.brandIcon} aria-hidden />
          security-glance
        </a>
      </div>

      <div className={s.center}>
        {!narrow && (
          <Tooltip content={t.shortcuts} relationship="description" positioning="below">
            <SearchBox
              className={s.search}
              size="medium"
              appearance="filled-darker"
              contentBefore={
                <span className={s.prompt} aria-hidden>
                  $
                </span>
              }
              placeholder={`${searchPlaceholder}  ( / )`}
              aria-label={searchPlaceholder}
              value={query}
              onChange={(_, d) => setQuery(d.value)}
            />
          </Tooltip>
        )}
      </div>

      <div className={s.right}>
        <Menu checkedValues={{ lang: [lang] }} onCheckedValueChange={(_, d) => setLang(d.checkedItems[0] as Lang)}>
          <MenuTrigger disableButtonEnhancement>
            <Tooltip content={t.language} relationship={narrow ? "label" : "description"}>
              <Button appearance="transparent" className={s.onBrand} icon={<LocalLanguageRegular />}>
                {narrow ? null : LANG_NAMES[lang]}
              </Button>
            </Tooltip>
          </MenuTrigger>
          <MenuPopover>
            <MenuList>
              <MenuItemRadio name="lang" value="ko">
                {LANG_NAMES.ko}
              </MenuItemRadio>
              <MenuItemRadio name="lang" value="ja">
                {LANG_NAMES.ja}
              </MenuItemRadio>
              <MenuItemRadio name="lang" value="en">
                {LANG_NAMES.en}
              </MenuItemRadio>
            </MenuList>
          </MenuPopover>
        </Menu>

        {meta?.updatedAt && (
          <Popover withArrow positioning="below-end">
            <PopoverTrigger disableButtonEnhancement>
              <Button
                appearance="transparent"
                className={s.onBrand}
                icon={<span className={mergeClasses(s.led, quiet.length > 0 && s.ledQuiet, failed.length > 0 && s.ledBad)} aria-hidden />}
                aria-label={[
                  t.navStatus,
                  t.updated(relativeTime(lang, meta.updatedAt)),
                  failed.length > 0 && t.sourcesFailed(failed.map((x) => sourceLabel(lang, x.name)).join(", ")),
                  quiet.length > 0 && t.sourcesQuiet(quiet.map((x) => sourceLabel(lang, x.name)).join(", ")),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              >
                {narrow ? null : t.updated(relativeTime(lang, meta.updatedAt))}
                {!narrow && failed.length > 0 ? (
                  <span className={mergeClasses(s.bad, s.ledNote)}>{t.failedShort(failed.length)}</span>
                ) : !narrow && quiet.length > 0 ? (
                  <span className={mergeClasses(s.stale, s.ledNote)}>{t.quietShort(quiet.length)}</span>
                ) : null}
              </Button>
            </PopoverTrigger>
            <PopoverSurface aria-label={t.navStatus}>
              <div className={s.status}>
                <Body1>
                  <b>{t.lastCollected}</b> {fullDateTime(lang, meta.updatedAt)}
                </Body1>
                {failed.length > 0 && (
                  <Caption1 className={s.bad}>
                    {t.sourcesFailed(failed.map((x) => sourceLabel(lang, x.name)).join(", "))}
                  </Caption1>
                )}
                {quiet.length > 0 && (
                  <Caption1 className={s.stale}>
                    {t.sourcesQuiet(quiet.map((x) => sourceLabel(lang, x.name)).join(", "))}
                  </Caption1>
                )}
                <Divider />
                {meta.sources.map((src) => (
                  <div key={src.id} className={s.statusRow}>
                    {src.ok ? <CheckmarkCircleFilled className={s.ok} /> : <ErrorCircleFilled className={s.bad} />}
                    <Caption1>
                      <span className={s.muted}>{REGION_LABELS[lang][src.region]}</span> {sourceLabel(lang, src.name)}
                      {!src.ok && <span className={s.muted}> · {t.sourceFailed}</span>}
                      {src.ok && src.quiet && src.latestAt ? (
                        <span className={s.stale}> · {t.sourceQuiet(relativeTime(lang, src.latestAt))}</span>
                      ) : (
                        src.ok && (
                          <span className={s.muted}>
                            {" "}
                            · {src.lastAddedAt ? t.lastAdded(relativeTime(lang, src.lastAddedAt)) : t.neverAdded}
                          </span>
                        )
                      )}
                    </Caption1>
                  </div>
                ))}
              </div>
            </PopoverSurface>
          </Popover>
        )}
      </div>
    </header>
  );
}
