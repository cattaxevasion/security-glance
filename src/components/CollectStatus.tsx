// 수집 상태: 마지막으로 모은 시각과 출처별 상태. 넓은 화면은 상단 띠, 휴대폰은 메뉴 맨 아래에 있다.
import {
  Body1,
  Button,
  Caption1,
  Divider,
  Popover,
  PopoverSurface,
  PopoverTrigger,
  makeStyles,
  mergeClasses,
  tokens,
} from "@fluentui/react-components";
import { CheckmarkCircleFilled, ErrorCircleFilled } from "@fluentui/react-icons";
import type { Meta } from "../../shared/types";
import { REGION_LABELS, STRINGS, type Lang } from "../i18n";
import { fullDateTime, relativeTime } from "./format";
import { ALERT, ON_HEADER_OK, ON_HEADER_WARN, WARN } from "./palette";
import { sourceLabel } from "./text";

const useStyles = makeStyles({
  // 표시등 (정상: 파랑, 실패한 출처 있음: 빨강, 새 글이 끊긴 출처 있음: 갈색. 상단 띠에서는 흰색·노랑)
  led: { width: "10px", height: "10px", borderRadius: "50%", flexShrink: 0, backgroundColor: tokens.colorBrandForeground1 },
  ledBad: { backgroundColor: ALERT },
  ledQuiet: { backgroundColor: WARN },
  ledOnHeader: { backgroundColor: ON_HEADER_OK },
  ledOnHeaderWarn: { backgroundColor: ON_HEADER_WARN },
  // 띠에서 폭이 모자라면 표시등만 남긴다 (이름은 aria-label, 자세한 내용은 눌러서)
  text: { "@media (max-width: 1023px)": { display: "none" } },
  note: { marginLeft: "10px" },
  status: { display: "flex", flexDirection: "column", gap: "8px", minWidth: "260px", maxWidth: "min(420px, calc(100vw - 48px))" },
  // 출처가 많아 화면보다 길어지면 목록 안에서 밀어 본다
  surface: { maxHeight: "calc(100dvh - 88px)", overflowY: "auto", boxSizing: "border-box" },
  row: { display: "flex", alignItems: "flex-start", gap: "8px" },
  icon: { flexShrink: 0, marginTop: "3px" },
  ok: { color: tokens.colorBrandForeground1 },
  bad: { color: ALERT },
  stale: { color: WARN },
  muted: { color: tokens.colorNeutralForeground3 },
});

export function CollectStatus({ lang, meta, onHeader, className }: { lang: Lang; meta: Meta; /** 파란 상단 띠 위에 놓이는가 */ onHeader?: boolean; className?: string }) {
  const s = useStyles();
  const t = STRINGS[lang];
  const failed = meta.sources.filter((x) => !x.ok);
  // 읽히기는 하는데 새 글이 끊긴 출처. 수집 상태를 열어 보지 않아도 알 수 있게 표시등 색도 바꾼다
  const quiet = meta.sources.filter((x) => x.ok && x.quiet);
  const names = (xs: Meta["sources"]) => xs.map((x) => sourceLabel(lang, x.name)).join(", ");
  const updated = t.updated(relativeTime(lang, meta.updatedAt));

  return (
    <Popover withArrow positioning="below-end">
      <PopoverTrigger disableButtonEnhancement>
        <Button
          appearance="transparent"
          className={className}
          icon={<span className={
                onHeader
                  ? mergeClasses(s.led, s.ledOnHeader, failed.length + quiet.length > 0 && s.ledOnHeaderWarn)
                  : mergeClasses(s.led, quiet.length > 0 && s.ledQuiet, failed.length > 0 && s.ledBad)
              } aria-hidden />}
          aria-label={[
            t.navStatus,
            updated,
            failed.length > 0 && t.sourcesFailed(names(failed)),
            quiet.length > 0 && t.sourcesQuiet(names(quiet)),
          ]
            .filter(Boolean)
            .join(" · ")}
        >
          <span className={onHeader ? s.text : undefined}>
            {updated}
            {failed.length > 0 ? (
              <span className={mergeClasses(s.note, !onHeader && s.bad)}>{t.failedShort(failed.length)}</span>
            ) : quiet.length > 0 ? (
              <span className={mergeClasses(s.note, !onHeader && s.stale)}>{t.quietShort(quiet.length)}</span>
            ) : null}
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverSurface aria-label={t.navStatus} className={s.surface}>
        <div className={s.status}>
          <Body1>
            <b>{t.lastCollected}</b> {fullDateTime(lang, meta.updatedAt)}
          </Body1>
          {failed.length > 0 && <Caption1 className={s.bad}>{t.sourcesFailed(names(failed))}</Caption1>}
          {quiet.length > 0 && <Caption1 className={s.stale}>{t.sourcesQuiet(names(quiet))}</Caption1>}
          <Divider />
          {meta.sources.map((src) => (
            <div key={src.id} className={s.row}>
              {src.ok ? (
                <CheckmarkCircleFilled className={mergeClasses(s.icon, s.ok)} />
              ) : (
                <ErrorCircleFilled className={mergeClasses(s.icon, s.bad)} />
              )}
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
  );
}
