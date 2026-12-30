// 설정: 화면 테마와 언어. 고르는 즉시 바뀌고 브라우저에 저장된다.
import {
  Button,
  Popover,
  PopoverSurface,
  PopoverTrigger,
  Radio,
  RadioGroup,
  Subtitle2,
  makeStyles,
  tokens,
  useId,
} from "@fluentui/react-components";
import { SettingsRegular } from "@fluentui/react-icons";
import { LANG_NAMES, STRINGS, type Lang } from "../i18n";
import { THEME_IDS, THEMES, type ThemeId } from "./palette";

const LANGS = Object.keys(LANG_NAMES) as Lang[];

const useStyles = makeStyles({
  surface: { display: "flex", flexDirection: "column", gap: "20px", width: "264px", maxWidth: "calc(100vw - 24px)", boxSizing: "border-box" },
  title: { display: "block", margin: "0 0 4px", padding: 0 },
  group: { width: "100%" },
  // 줄 전체를 누를 수 있게. 손가락으로 누르기 좋은 높이로
  option: {
    display: "flex",
    width: "100%",
    minHeight: "44px",
    alignItems: "center",
    ":hover": { backgroundColor: tokens.colorSubtleBackgroundHover },
    "& .fui-Radio__label": { flexGrow: 1 },
  },
  // Fluent는 고르지 않은 항목을 회색으로 쓰는데, 고를 수 없는 것처럼 보여 같은 검정으로
  name: { color: tokens.colorNeutralForeground1 },
  theme: { color: tokens.colorNeutralForeground1, display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px" },
  // 테마 견본: 상단 띠 · 선 · 버튼 색
  swatch: { display: "flex", flexShrink: 0, width: "72px", height: "24px", border: `1px solid ${tokens.colorNeutralStroke1}`, boxSizing: "border-box" },
  swatchHeader: { flex: 2 },
  swatchPart: { flex: 1 },
});

interface Props {
  lang: Lang;
  setLang: (l: Lang) => void;
  theme: ThemeId;
  setTheme: (id: ThemeId) => void;
  narrow: boolean;
  className?: string;
}

export function Settings({ lang, setLang, theme, setTheme, narrow, className }: Props) {
  const s = useStyles();
  const t = STRINGS[lang];
  const id = useId("settings");
  return (
    <Popover positioning="below-end" trapFocus>
      <PopoverTrigger disableButtonEnhancement>
        <Button appearance="transparent" className={className} icon={<SettingsRegular />} aria-label={narrow ? t.settings : undefined}>
          {narrow ? null : t.settings}
        </Button>
      </PopoverTrigger>
      <PopoverSurface className={s.surface} aria-label={t.settings}>
        <section>
          <Subtitle2 as="h2" id={`${id}-theme`} className={s.title}>
            {t.theme}
          </Subtitle2>
          <RadioGroup className={s.group} aria-labelledby={`${id}-theme`} value={theme} onChange={(_, d) => setTheme(d.value as ThemeId)}>
            {THEME_IDS.map((x) => (
              <Radio
                key={x}
                value={x}
                className={s.option}
                label={
                  <span className={s.theme}>
                    {t.themes[x]}
                    <span className={s.swatch} aria-hidden>
                      <span className={s.swatchHeader} style={{ backgroundColor: THEMES[x].header }} />
                      <span className={s.swatchPart} style={{ backgroundColor: THEMES[x].bar }} />
                      <span className={s.swatchPart} style={{ backgroundColor: THEMES[x].accent }} />
                    </span>
                  </span>
                }
              />
            ))}
          </RadioGroup>
        </section>
        <section>
          <Subtitle2 as="h2" id={`${id}-lang`} className={s.title}>
            {t.language}
          </Subtitle2>
          <RadioGroup className={s.group} aria-labelledby={`${id}-lang`} value={lang} onChange={(_, d) => setLang(d.value as Lang)}>
            {LANGS.map((x) => (
              <Radio key={x} value={x} className={s.option} label={<span lang={x} className={s.name}>{LANG_NAMES[x]}</span>} />
            ))}
          </RadioGroup>
        </section>
      </PopoverSurface>
    </Popover>
  );
}
