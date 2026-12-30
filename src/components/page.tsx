// 페이지 공통 틀: 제목, 명령 줄, 표 스타일
import { Title2, makeStyles, tokens } from "@fluentui/react-components";
import type { ReactNode } from "react";

export const usePageStyles = makeStyles({
  page: {
    padding: "24px 16px 48px",
    "@media (min-width: 641px)": { padding: "28px 32px 48px" },
    // 모든 화면이 같은 폭: 메뉴를 옮겨 다녀도 오른쪽 끝이 들쭉날쭉하지 않게 (긴 글은 각 목록에서 따로 줄인다)
    maxWidth: "1280px",
  },
  /** 캔버스 위에 올리는 카드 면. 휴대폰에서는 모서리·그림자 없이 화면 폭 전체를 쓰는 띠 (회색 틈으로 구분) */
  surface: {
    backgroundColor: tokens.colorNeutralBackground1,
    borderRadius: tokens.borderRadiusXLarge,
    boxShadow: tokens.shadow4,
    "@media (max-width: 640px)": { borderRadius: 0, boxShadow: "none", marginLeft: "-16px", marginRight: "-16px" },
  },
  /** 목록을 담는 카드: 좌우 여백 안에서 행이 hover 배경을 가진다 */
  listSurface: {
    backgroundColor: tokens.colorNeutralBackground1,
    borderRadius: tokens.borderRadiusXLarge,
    boxShadow: tokens.shadow4,
    padding: "4px 20px 8px",
    "@media (max-width: 640px)": {
      padding: "4px 16px 8px",
      borderRadius: 0,
      boxShadow: "none",
      marginLeft: "-16px",
      marginRight: "-16px",
    },
  },
  titleRow: { display: "flex", alignItems: "baseline", gap: "12px", marginBottom: "4px" },
  // 제목 앞에 프롬프트
  title: {
    margin: 0,
    fontSize: tokens.fontSizeBase600,
    lineHeight: tokens.lineHeightBase600,
    color: tokens.colorNeutralForeground1Hover,
    "::before": { content: '"> "', color: tokens.colorBrandForeground1, fontFamily: tokens.fontFamilyMonospace },
  },
  desc: { color: tokens.colorNeutralForeground3, maxWidth: "760px", marginTop: "4px", display: "block" },
  command: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "8px",
    marginTop: "12px",
    paddingBottom: "4px",
  },
  commandGroup: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "4px" },
  count: {
    color: tokens.colorNeutralForeground3,
    paddingLeft: "4px",
    whiteSpace: "nowrap",
    fontVariantNumeric: "tabular-nums",
  },
  // 휴대폰에서만 쓰는 검색칸이라 손가락으로 누르기 좋은 높이로
  pageSearch: { width: "100%", maxWidth: "none", minHeight: "40px", marginTop: "12px" },
  filters: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px", marginBottom: "12px" },
  tableWrap: {
    overflowX: "auto",
    backgroundColor: tokens.colorNeutralBackground1,
    borderRadius: tokens.borderRadiusXLarge,
    boxShadow: tokens.shadow4,
    padding: "4px 8px",
    // 표 머리는 작은 라벨
    "& .fui-TableHeaderCell": {
      fontSize: tokens.fontSizeBase200,
      color: tokens.colorNeutralForeground4,
    },
    "@media (max-width: 640px)": {
      padding: "4px 16px",
      borderRadius: 0,
      boxShadow: "none",
      marginLeft: "-16px",
      marginRight: "-16px",
    },
  },
  row: {
    cursor: "pointer",
    ":focus-visible": { outline: `2px solid ${tokens.colorStrokeFocus2}`, outlineOffset: "-2px" },
  },
  groupRow: {
    backgroundColor: tokens.colorNeutralBackground2,
    ":hover": { backgroundColor: tokens.colorNeutralBackground2 },
  },
  groupCell: {
    height: "32px",
    fontWeight: tokens.fontWeightSemibold,
    color: tokens.colorNeutralForeground2,
  },
  groupCount: { fontWeight: tokens.fontWeightRegular, color: tokens.colorNeutralForeground3, marginLeft: "8px" },
  muted: { color: tokens.colorNeutralForeground3 },
  nowrap: { whiteSpace: "nowrap" },
  mono: { fontFamily: tokens.fontFamilyMonospace, whiteSpace: "nowrap" },
  clamp1: {
    display: "block",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  empty: {
    padding: "56px 16px",
    textAlign: "center",
    display: "flex",
    flexDirection: "column",
    gap: "4px",
    alignItems: "center",
    color: tokens.colorNeutralForeground3,
  },
  more: { display: "flex", justifyContent: "center", padding: "16px 0" },
  footer: { display: "block", marginTop: "24px", color: tokens.colorNeutralForeground3, maxWidth: "760px" },
});

export function PageTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  const s = usePageStyles();
  return (
    <div className={s.titleRow}>
      <Title2 as="h1" className={s.title}>
        {children}
      </Title2>
      {aside}
    </div>
  );
}
