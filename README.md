# Security Glance

일본 · 국제 보안 이슈를 뉴스와 보안 벤더 리서치에서 모아, 같은 사건끼리 묶어 정리(まとめ)하고 매일 아침 브리핑을 만드는 개인 대시보드. 요약은 한국어·일본어·영어. 기획은 [PLAN.md](PLAN.md)에 있다.

사이트: https://glance.hwaniww.com/ (예전 주소 https://cattaxevasion.github.io/security-glance/ 는 여기로 넘어온다)

## 로컬 실행

```bash
npm install
npm run data:pull    # data 브랜치에서 최신 수집 데이터 받기 (public/data, data/)
npm run dev          # http://localhost:4321
```

수집 데이터는 main이 아니라 **`data` 브랜치**에 있다. GitHub Actions가 실행마다 커밋 하나로 덮어쓰므로(force push) main 기록과 저장소 크기가 깨끗하게 유지된다.

데이터를 지키는 장치
- data 브랜치를 받지 못하면(네트워크·GitHub 오류) 빈 상태로 이어 가지 않고 실행을 멈춘다. 브랜치가 아예 없을 때만 빈 상태로 시작한다.
- 받은 데이터에 핵심 파일(`news.json`, `topics.json`, `state.json`)이 빠져 있어도 멈춘다.
- 덮어쓰기 직전 판은 **`data-prev`** 브랜치에 남는다 (다음 실행이면 덮인다). 그와 별도로 하루 한 번 **`data-backup/날짜`** 브랜치에 남기고 최근 7개를 둔다.
- 기사 수가 30% 넘게 줄면 저장하지 않고 멈춘다. 의도한 정리라면 `ALLOW_SHRINK=1`로 실행한다.
- 깨진 데이터 파일은 빈 값으로 읽지 않고 오류로 멈춘다.
- API 과부하·한도 초과·연결 오류는 기사 실패로 세지 않고 다음 실행에서 그대로 다시 한다. 하루 새 요약은 600건까지.

데이터 되돌리기
1. Actions → `Collect & Deploy` → `...` → **Disable workflow** (되돌리는 사이 다른 실행이 덮어쓰지 않게). 돌고 있는 실행이 있으면 끝날 때까지 기다린다.
2. 되돌릴 판을 고른다: `git ls-remote --heads origin 'data*'`
3. 그 판을 `data`로 올린다 (날짜는 고른 것으로):
   ```bash
   git fetch origin data-backup/2026-12-22 && git push -f origin FETCH_HEAD:refs/heads/data
   ```
4. 워크플로를 다시 켜고, `full`을 켜서 수동 실행한다.

### 데이터 수집

```bash
npm run collect              # 뉴스 + 취약점
npm run collect -- vulns     # 취약점만 (API 키 불필요)
npm run collect -- news --limit 10 --dry   # 새 기사 10건만 요약해서 출력 (저장 안 함)
npm run collect -- --briefing              # 오늘의 브리핑을 시각과 상관없이 다시 만들기
```

| 환경변수 | 필수 | 설명 |
|---|---|---|
| `ANTHROPIC_API_KEY` | 기사 요약에 필요 | 없으면 요약을 건너뛰고 취약점만 갱신 |
| `ANTHROPIC_WORKSPACE_ID` | 조건부 | 워크스페이스에 묶이지 않은 키를 쓸 때 필요 (`wrkspc_...`) |
| `NVD_API_KEY` | 선택 | 없으면 NVD 요청을 천천히 보낸다 |
| `SUMMARY_MODEL` | 선택 | 기본 `claude-haiku-5-5` |
| `MAX_NEW_PER_RUN` | 선택 | 한 번에 요약할 새 기사 수, 기본 80 |
| `BRIEFING_MODEL` | 선택 | 브리핑에 쓸 모델, 기본은 `SUMMARY_MODEL`과 같음 |
| `FIX_MODEL` | 선택 | 언어 섞임이 기본 모델로 두 번 고쳐도 남을 때 쓰는 모델, 기본 `claude-sonnet-5-5` |

### 언어 섞임 검사

```bash
npm run check:i18n              # 화면 코드·번역표 검사 (배포 전에 Actions에서도 실행, 실패하면 빌드 중단)
npm run check:i18n -- --data    # 화면이 받는 데이터 파일도 검사 (하나라도 섞이면 실패)
```

- 화면 문구는 반드시 `src/i18n.ts`에 둔다. 컴포넌트에 한글·일본어를 직접 쓰면 검사가 실패한다 (주석·태그 값은 예외).
- 화면 언어별 글은 `src/components/text.ts`의 `titleOf` / `summaryOf` / `textOf` / `namesOf`로 고른다 (영어가 아직 비어 있으면 안내 문구).
- 데이터 쪽은 수집기의 언어 점검(`scripts/collect/lang-audit.ts`)이 같은 실행 안에서 고치고 확인한 뒤 반영한다.
  일본어 칸의 한글은 다시 번역하고, 한국어 칸에 남은 일본어는 「다이이치생명(第一生命保険)」처럼 한글 읽기 + 괄호 원문으로 고쳐 쓴다.
  고치는 순서: 기본 모델 → 남은 부분을 짚어 주고 다시 → 더 강한 모델(`FIX_MODEL`, 기본 claude-sonnet-5-5) → 그래도 남으면 기계 변환(가나 → 한글 소리).
  화면용 파일을 쓰기 직전에 한 번 더 확인하고, 배포 전 `check:i18n -- --data`가 하나라도 찾으면 배포를 멈춘다.
- 영어 칸(titleEn·summaryEn, 브리핑 *En)에는 한글·가나·한자·전각 기호를 한 글자도 두지 않는다 (괄호 속 원문도 쓰지 않음).
  일본 고유명사는 공식 영문 표기, 없으면 헵번식 로마자 (예: 第一生命保険 → Dai-ichi Life Insurance). 고치는 순서는 위와 같고, 마지막 수단은 가나 → 로마자.
  영어를 넣기 전의 기사·토픽은 저장·배포까지 가는 실행마다 최신 순으로 한도만큼(기사 150 · 토픽 100) 채운다. 비어 있는 동안 영어 화면은 안내 문구를 보여준다.
- 일본어로 적힌 조직·위협 그룹 이름은 `names-ko.json`(한국어 읽기 사전)으로 한국어 화면에 「다이이치생명보험」처럼, `names-en.json`(영어 표기 사전)으로 영어 화면에 「Dai-ichi Life Insurance」처럼 보인다.
  모델이 계속 틀리는 이름은 `scripts/collect/lang-audit.ts`의 `KNOWN_NAMES`에 고정 표기를 둔다.
  매체 이름의 화면 표기는 `src/i18n.ts`의 `SOURCE_LABELS` (새 매체를 넣을 때 빠지면 검사가 실패한다).
- 판별식·기계 변환 테스트: `npm test`

### 코드 검사

```bash
npx astro sync       # 처음 한 번 (타입 검사에 필요한 파일을 만든다)
npm run check        # 타입 검사
npm test             # 단위 테스트 (모델·피드·GitHub 응답은 가짜로 대신한다. 키도 요금도 필요 없다)
npm run build        # 사이트 빌드 (먼저 npm run data:pull)
```

패키지를 올리거나 더했으면(`package-lock.json`이 바뀌었으면) 세 폴더(루트, `worker/`, `visits/`)에서 한 번씩 돌린다.

```bash
npm audit              # 알려진 취약점
npm audit signatures   # 받은 패키지가 npm 레지스트리가 서명한 그 파일인지
```

`npm audit`에 남겨 둔 보통 등급 4건(css-what·css-select·svgo·astro)은 Astro가 SVG 파일을 import할 때만 쓰는 svgo 쪽이고, 이 사이트는 SVG를 import하지 않는다. svgo가 css-what 8.1 이상을 쓰는 버전을 내면 올린다. `package.json`의 `overrides`(fflate)는 satori 0.35가 못 박은 0.7.3 대신 같은 0.7 계열의 고친 버전을 쓰게 한 것으로, satori를 올리면 지운다.

### 보안 헤더 (CSP)

GitHub Pages는 응답 헤더를 정할 수 없어 `astro.config.mjs`의 `security.csp`가 페이지마다 `<meta>` CSP를 넣는다. 스크립트는 우리 파일과 해시가 맞는 인라인만 돌고, 요청은 사이트와 방문자 수 Worker로만 나간다. `astro dev`에서는 적용되지 않으므로, 외부 주소(이미지·API·글꼴)를 새로 쓰면 지시문에 더한 뒤 `npm run build && npm run preview`로 열어 콘솔에 차단 오류가 없는지 본다. HSTS, `frame-ancestors`, `nosniff`는 `<meta>`로는 줄 수 없어 빠져 있다.

### 개발용 도구 (`scripts/dev/`)

`npx tsx scripts/dev/<파일>`로 실행한다. API 키는 필요 없다.

- `probe-feeds.ts <url...>`: RSS 주소가 파싱되는지 확인
- `probe-extract.ts`: 소스마다 본문 추출이 되는지 확인
- `source-report.ts`: 소스별로 추가·제외된 기사 수와 본문을 못 읽은 이유 (먼저 `npm run data:pull`)
- `check-data.ts`: 수집 데이터 안의 연결이 서로 맞는지 점검 (`npm run data:check`, 먼저 `npm run data:pull`)

## 토픽 분류와 중요도

- 토픽의 성격·공격 유형·산업·지역은 소속 기사에서 정한다 (성격은 가장 많은 기사의 것, 태그는 기사의 3분의 1 이상이 가진 것).
  통합 요약 모델은 제목·요약만 쓴다.
- 여러 사건을 모은 주간 정리 글(Weekly Recap, Threat Intelligence Report, ThreatsDay, In Other News 등)은 따로 토픽으로 두고 중요도를 낮게 고정한다.
- 오늘의 브리핑은 중요도와 따로 그날의 순위를 매긴다 (`briefing.ts`의 `rankForBriefing`).
  `(사건의 무게 + 유출 규모) × 0.5^(처음 나온 뒤 날수 / 3) + 12 × 아직 전하지 않은 보도의 매체 수(최대 5)`
  - 사건의 무게는 중요도에서 매체 수를 뺀 값이다 (성격, 일본 관련, KEV·EPSS, 공격 유형 등).
  - 유출 규모는 10만 건을 0점으로, 자릿수가 하나 달라질 때마다 6점이다 (1천 건 이하 -12, 1천만 건 이상 +12, 모르면 0).
  - 매체 수는 최근 3일치를 모아 센다. 실은 적이 있는 토픽은 그 뒤부터 세고, 어제 브리핑 뒤로 새 기사가 없으면 0이다.
  - KEV에 새로 오른 취약점은 KEV 점수가 옅어지지 않는다.
  - 최근 브리핑 2개에 나온 토픽은 그 뒤 매체 2곳 이상이 새로 다뤘거나 KEV에 새로 올랐을 때만 다시 고른다.
  - 모델은 상위 12개마다 건너뛸 이유가 있는지만 판정하고, 싣는 것은 코드가 순위대로 3~5개를 정한다 (`pick.ts`).
    이유는 같은 사건, 작은 사고, 정기 보고서·출시·합의 소식, 종류가 겹침, 달라진 것 없는 반복뿐이고, 조건에 맞지 않으면 받아들이지 않는다.
    후보마다 판정과 근거를 `data/briefing-log.json`에 남긴다 (최근 60번).
  - 정한 토픽만 두 번째 호출에서 글로 쓴다. 이어지는 사건은 새 기사와 지난 브리핑의 글을 함께 줘서 새로 나온 것만 쓰게 한다.
  - 참고한 기준 (원문 확인 2026-12-30)
    - 보도량과 시간 감쇠: Del Corso 외(2005)의 뉴스 순위(여러 매체가 다룰수록 중요, 지수 감쇠), Google 뉴스 묶음 특허(기사 수, 최신성)
    - 일본 관련·규모·후속 보도: Harcup & O'Neill(2016)의 뉴스 가치
    - 유출 규모의 로그 점수와 양 끝: Breach Level Index(Stiennon 2013)
    - 악용 여부와 "수보다 필수 기능": CISA SSVC. 여러 조직으로 번진 피해: 영국 Cyber Monitoring Centre
    - 건수가 적어도 민감하거나 악용된 유출: 일본 개인정보보호위원회의 보고 기준(민감 정보·재산 피해·부정한 목적에는 인원 조건이 없음)
    - 점수의 크기(6점, 12점, 3일)는 어느 자료에도 없고, 75일치 재현으로 정했다.

## 소스 추가

`sources.json`에 한 줄 추가한다. `region`은 출처 지역(INTL/JP), `kind`는 news(매체) / vendor(벤더 리서치, 본문을 길게 읽고 ATT&CK·IoC를 뽑음) / cert(CERT·기관), 일반 IT 매체면 `"keywordFilter": true`로 보안 기사만 거른다. 본문 전체를 싣는 큰 피드는 `"watchEveryMin": 10`으로 속보 감시 간격을 늘린다. Cloudflare Worker의 요청을 막는 사이트(BleepingComputer: 403, 오류 1106)는 `"watch": false`로 속보 감시에서만 뺀다.

추가한 뒤에 할 일
- `npx tsx scripts/dev/probe-feeds.ts <url>`로 피드가 읽히는지 확인한다.
- 매체 이름에 일본어나 한글이 있으면 `src/i18n.ts`의 `SOURCE_LABELS`에 다른 언어 표기를 넣는다.
- 매체·CERT 소스면 속보 감시 Worker를 다시 배포한다 ([worker/README.md](worker/README.md)). 벤더 리서치는 Worker가 보지 않으므로 필요 없다.

행사·홍보·인사 기사를 거르는 제목 키워드는 `scripts/collect/filter.ts`, 태그 목록은 `shared/taxonomy.ts`, 화면 번역은 `src/i18n.ts`에 있다.

## 배포 (GitHub Pages)

1. GitHub에 저장소를 만들고 push
2. Settings → Secrets and variables → Actions에 `ANTHROPIC_API_KEY` 등록 (워크스페이스에 묶이지 않은 키면 `ANTHROPIC_WORKSPACE_ID`도, 선택: `NVD_API_KEY`)
3. Settings → Pages → Source를 **GitHub Actions**로 설정
4. Actions 탭에서 `Collect & Deploy` 워크플로를 수동 실행
5. 선택: Cloudflare Worker 배포 — 속보 감시([worker/README.md](worker/README.md)), 방문자 수([visits/README.md](visits/README.md))

### 주소 (커스텀 도메인)

`glance.hwaniww.com`은 Cloudflare DNS의 CNAME(→ `cattaxevasion.github.io`, 프록시 끔)과 Settings → Pages → Custom domain으로 연결한다. Actions로 배포하므로 저장소에 `CNAME` 파일은 필요 없다.

주소를 바꾸면 같이 고칠 곳
- `.github/workflows/update.yml`의 `SITE`와 `BASE_PATH` (도메인 없이 `<계정>.github.io/<저장소명>/`으로 쓰면 `BASE_PATH`는 `/<저장소명>/`)
- `src/components/visitors.ts`의 `SITE_ORIGIN`
- 방문자 수 Worker 주소가 바뀌면 `visitors.ts`의 `VISITS_URL`과 `astro.config.mjs`의 `connect-src` (둘이 다르면 `npm test`가 실패한다)
- `visits/wrangler.jsonc`의 `ALLOWED_ORIGINS` (고친 뒤 Worker를 다시 배포)
- `worker/src/index.ts`의 `USER_AGENT` (고친 뒤 Worker를 다시 배포)

### 배포한 뒤

이후에는 자동으로 돈다.
- 속보 감시 Worker가 30분마다 수집기를 부른다. 새 기사가 없으면 저장·배포 없이 끝난다.
  GitHub 예약 실행(30분 주기로 적혀 있지만 자주 빠져 실제로는 몇 시간에 한 번)은 Worker가 멈췄을 때의 예비다.
- 6시간마다 전체 실행: 취약점, 벤더 리서치, 품질 점검까지 한다.
- 오늘의 브리핑은 일본 시간 오전 6시가 지난 뒤 첫 실행에서 만든다.
- 속보 감시 Worker는 새 기사를 찾으면 30분을 기다리지 않고 몇 분 안에 수집기를 부른다.
- Worker가 3시간 넘게 부르지 않으면 예약 실행의 `watchdog` 잡이 실패하고 GitHub가 알림 메일을 보낸다 (수집·배포는 그대로 돈다).
- 피드는 읽히는데 평소보다 훨씬 오래 새 글이 없는 출처는 화면 오른쪽 위 수집 상태 표시등이 노란색이 되고 옆에 '출처 n곳 새 글 없음'이라고 뜬다(태블릿은 표시등만, 휴대폰은 메뉴 맨 아래에 갈색으로). 눌러 보면 어느 출처인지 나온다.
- main에 push해도 수집과 배포가 바로 돈다.

## 구조

```
sources.json            RSS 소스 목록
shared/                 태그 체계, 데이터 타입 (수집기와 화면이 같이 씀)
scripts/collect/        수집기: rss → article(본문) → summarize(Claude) / vulns(KEV·NVD·EPSS)
                        → topics(묶기·통합 요약·중요도) → briefing(오늘의 브리핑)
public/data/            화면이 읽는 JSON (data 브랜치에서 받음, git 추적 안 함)
                        articles.json(화면용 가벼운 기사 목록)
                        topics-recent-core.json + topics-recent-{ko,ja,en}.json(최근 31일 토픽, 첫 화면. 언어와 무관한 부분 + 화면 언어의 제목·요약만 받는다)
                        topics-archive-core.json + topics-archive-{ko,ja,en}.json(그 이전 토픽, 화면이 뜬 뒤에 받음)
                        vulns-core.json(KEV·EPSS, 첫 화면) · cves.json(고위험 CVE, 나중에 받음)
                        names-ko.json(일본어 이름의 한국어 읽기) · names-en.json(일본어 이름의 영어 표기)
                        briefings.json(최근 브리핑 30개) · meta.json(마지막 수집 시각, 출처 상태)
                        news.json·topics.json·vulns.json(수집기 내부용 전체본, 사이트엔 안 올림)
worker/                 속보 감시 Worker (Cloudflare). 1분마다 피드를 보고 새 기사가 있으면 바로, 없어도 30분마다 수집기를 실행시킨다
visits/                 방문자 수 Worker (Cloudflare). 데스크톱 화면 맨 아래 '방문자 · 오늘 · 누적'
.github/workflows/update.yml  수집 → 검사 → data 브랜치에 저장 → 빌드 → GitHub Pages 배포
scripts/check-i18n.ts   언어 섞임 검사
scripts/og/, src/share/ 토픽 링크 미리보기 이미지와 공유 페이지 (화면과 같은 색과 글꼴. 디자인을 바꾸면 `src/share/og.ts`의 `OG_VERSION`을 올리고, `npm run og -- site`로 기본 이미지 `public/og.png`를 다시 그려 커밋한다)
src/pages/t/[id].astro  토픽 공유 페이지 (링크 미리보기에 토픽 제목·요약, 열면 사이트의 그 토픽으로). 일본어는 /ja/t/[id]/, 영어는 /en/t/[id]/
shared/topic-files.ts   화면용 토픽 파일을 언어별로 나누고 합치기 (수집기·화면·빌드·검사가 같이 씀)
shared/victim.ts        사건 토픽에서 공격받은 조직 이름 고르기 (모델 없이. 브리핑의 최근 공격받은 회사)
data/                   내부 상태: state.json(제외·실패·다시 판정 기록), merge-checked.json(토픽 합치기 기록), briefing-log.json(브리핑 후보와 건너뛴 이유),
                        lang-forced.json(기계 변환한 필드의 원래 글 — 다음 실행에서 모델로 다시 고침),
                        usage.json(날짜·작업별 API 토큰과 요금 어림, 90일)
scripts/collect/quality.ts  품질 점검(전체 실행): 일반 해설·홍보·생활 팁 글 다시 판정, 본문 다시 읽기, 일본 관련 여부 다시 묻기,
                        요약 속 연도가 의심스럽거나 한 언어만 숫자가 다른 기사 다시 요약
scripts/collect/migrate.ts  저장된 예전 기사를 지금 형식으로 바꾸기 (필드를 더하거나 바꾸면 여기도 고친다)
scripts/collect/facts.ts    모델 없이 하는 요약 점검: 언어마다 다른 숫자 찾기, 잘린 CVE 번호와 「〜したである」 고치기
scripts/collect/usage.ts    API 사용량 기록. 실행 기록에도 남고, 하루 어림이 2달러를 넘으면 경고. 모델을 바꾸면 여기 단가도 고친다
scripts/collect/dedupe.ts   출처가 주소를 바꿔 다시 들어온 같은 글 거르기 (제목이나 주소 끝이 같고 게시일이 이틀 안)
src/components/         화면 (React + Fluent 컴포넌트): AppHeader, AppNav, CollectStatus, BriefingPage, IncidentsPage, TopicsPage, VulnPage, DetailPanel
                        theme.ts(palette.ts의 색을 Fluent 토큰으로 바꾸기. 글자 크기·모서리·선은 여기서만 바꾼다)
                        palette.ts(GOV.UK를 따른 색과 위험·성격 색. 화면과 링크 미리보기 이미지가 같이 쓴다)
                        ../fonts.css, ../assets/fonts/(글꼴. 한국어 SUIT, 일본어 Zen Kaku Gothic New, 영어 Glance Latin. 언어별 순서는 i18n.ts의 FONT_STACK, 굵기는 theme.ts)
                        scene.tsx(스토리 카드와 링크 미리보기 이미지의 그림. 업종 + 공격 유형 조합)
                        motion.ts(Fluent 모션 토큰 기반 애니메이션)
src/i18n.ts             한/日/英 화면 글자와 태그 라벨
```

기사 저작권은 각 언론사와 기관에 있다. 이 사이트는 제목, 링크, AI 요약만 보여준다.
