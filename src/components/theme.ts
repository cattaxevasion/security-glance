// GOV.UK 디자인 시스템을 따른 밝은 화면: 흰 바탕에 큰 글씨, 상자 대신 선으로 구역을 나눈다.
// Fluent 토큰을 덮어써서 모든 컴포넌트가 같은 색·글자 크기·모서리·선을 쓴다. 색 자체는 palette.ts에서 정한다.
import { createLightTheme, type BrandVariants, type Theme } from "@fluentui/react-components";
import { FONT_STACK, type Lang } from "../i18n";
import { INK, MUTED, PAPER, THEME } from "./palette";

/** 상단 띠 높이. 상세 패널이 이 아래에서 열린다 */
export const HEADER_HEIGHT = "56px";
/** 본문·메뉴·상단 띠가 같이 쓰는 폭 */
export const PAGE_WIDTH = "1160px";

const mix = (hex: string, to: string, ratio: number): string => {
  const ch = (h: string, i: number) => parseInt(h.slice(i, i + 2), 16);
  return `#${[1, 3, 5].map((i) => Math.round(ch(hex, i) * (1 - ratio) + ch(to, i) * ratio).toString(16).padStart(2, "0")).join("")}`;
};

/** Fluent가 요구하는 16단계. 80이 강조색이고, 위아래는 검정·흰색을 섞어 만든다 */
function brandOf(accent: string): BrandVariants {
  const steps = Array.from({ length: 16 }, (_, i) => {
    const step = (i + 1) * 10;
    const color = step <= 80 ? mix(accent, "#000000", ((80 - step) / 70) * 0.8) : mix(accent, PAPER, ((step - 80) / 80) * 0.92);
    return [step, color] as const;
  });
  return Object.fromEntries(steps) as unknown as BrandVariants;
}

export function makeTheme(lang: Lang): Theme {
  const c = THEME;
  const fontFamilyBase = FONT_STACK[lang];
  const floating = `0 0 0 1px ${c.line}, 0 8px 28px rgba(11, 12, 12, 0.18)`;
  return {
    ...createLightTheme(brandOf(c.accent)),
    fontFamilyBase,
    // 고정폭 글꼴은 쓰지 않는다. 숫자 자리 맞춤은 각 칸의 tabular-nums가 한다
    fontFamilyMonospace: fontFamilyBase,
    fontFamilyNumeric: fontFamilyBase,
    // 굵기: Fluent 기본(600·700)은 한글과 한자가 뭉쳐 두꺼워 보여서 낮춘다.
    // 일본어 450은 Murecho에 없는 한자를 채우는 Noto Sans JP 500과 진하기가 같은 값이다 (500이면 脆만 옅어 보인다)
    fontWeightSemibold: lang === "ja" ? 450 : 500,
    fontWeightBold: lang === "ja" ? 450 : 600,
    // 글자: Fluent 기본(본문 14px)보다 한 단계 크게
    fontSizeBase100: "13px",
    fontSizeBase200: "15px",
    fontSizeBase300: "16px",
    fontSizeBase400: "19px",
    fontSizeBase500: "22px",
    fontSizeBase600: "30px",
    fontSizeHero700: "32px",
    lineHeightBase100: "18px",
    lineHeightBase200: "22px",
    lineHeightBase300: "24px",
    lineHeightBase400: "28px",
    lineHeightBase500: "30px",
    lineHeightBase600: "40px",
    lineHeightHero700: "42px",
    // 면: 모두 흰색이고, 올렸거나 고른 곳만 옅은 파랑
    colorNeutralBackground1: PAPER,
    colorNeutralBackground1Hover: c.soft,
    colorNeutralBackground1Pressed: c.tint,
    colorNeutralBackground1Selected: c.tint,
    colorNeutralBackground2: c.soft,
    colorNeutralBackground2Hover: c.tint,
    colorNeutralBackground3: PAPER,
    colorNeutralBackground3Hover: c.soft,
    colorNeutralBackground6: c.soft,
    colorSubtleBackgroundHover: c.soft,
    colorSubtleBackgroundPressed: c.tint,
    colorSubtleBackgroundSelected: c.tint,
    // 글자
    colorNeutralForeground1: INK,
    colorNeutralForeground1Hover: INK,
    colorNeutralForeground1Pressed: INK,
    colorNeutralForeground2: "#2c2d2d",
    colorNeutralForeground2Hover: INK,
    colorNeutralForeground2Pressed: INK,
    colorNeutralForeground3: MUTED,
    colorNeutralForeground4: MUTED,
    // 선. 누르거나 적는 칸의 테두리는 눈에 보이게 진하게 (3:1)
    colorNeutralStroke1: "#858686",
    colorNeutralStroke1Hover: MUTED,
    colorNeutralStroke2: c.line,
    colorNeutralStroke3: c.line,
    colorNeutralStrokeAccessible: MUTED,
    // 강조
    colorBrandForeground1: c.accent,
    colorBrandForeground2: c.accentHover,
    colorBrandForegroundLink: c.accent,
    colorBrandForegroundLinkHover: c.accentHover,
    colorBrandForegroundLinkPressed: c.accentHover,
    colorBrandBackground: c.accent,
    colorBrandBackgroundHover: c.accentHover,
    colorBrandBackgroundPressed: c.accentHover,
    colorBrandBackground2: c.tint,
    colorBrandBackground2Hover: c.tint,
    colorBrandStroke1: c.accent,
    colorBrandStroke2: c.bar,
    colorCompoundBrandForeground1: c.accent,
    colorCompoundBrandForeground1Hover: c.accentHover,
    colorCompoundBrandForeground1Pressed: c.accentHover,
    colorCompoundBrandStroke: c.accent,
    colorCompoundBrandStrokeHover: c.accentHover,
    colorNeutralForeground2BrandSelected: c.accent,
    colorNeutralForeground2BrandHover: c.accent,
    colorNeutralForeground2BrandPressed: c.accentHover,
    colorNeutralForeground3BrandSelected: c.accent,
    colorNeutralForeground3BrandHover: c.accent,
    // 초점 테두리는 어디서나 또렷하게 검정으로
    colorStrokeFocus2: INK,
    // 모서리는 각지게, 상자 그림자는 떠 있는 것(메뉴·패널)에만
    borderRadiusSmall: "0",
    borderRadiusMedium: "0",
    borderRadiusLarge: "0",
    borderRadiusXLarge: "0",
    shadow2: "none",
    shadow4: "none",
    shadow8: floating,
    shadow16: floating,
    shadow28: floating,
    shadow64: floating,
  };
}
