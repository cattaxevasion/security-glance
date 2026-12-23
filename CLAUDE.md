# Security Glance

일본·국제 보안 뉴스를 모아 한국어·일본어·영어로 요약하고, 같은 사건끼리 묶어 보여주는 개인 대시보드. 독자는 SOC(보안관제) 직무를 준비하는 학습자다.

- 실행, 환경변수, 언어 섞임 규칙, 배포, 폴더 구조: [README.md](README.md)
- 기획, 태그 체계, 로드맵: [PLAN.md](PLAN.md)
- Cloudflare Worker: [worker/README.md](worker/README.md)(속보 감시), [visits/README.md](visits/README.md)(방문자 수)

## 검사

```bash
npx astro sync         # 처음 한 번. 이게 만드는 타입 파일이 없으면 타입 검사가 실패한다
npm run check          # 타입 검사
npm test               # 단위 테스트
npm run check:i18n     # 화면 글자의 언어 섞임
npm run build          # 화면을 바꿨을 때 (먼저 npm run data:pull)
```

모두 API 키 없이 돈다. `worker/`와 `visits/`는 위 타입 검사에서 빠져 있으므로, 고쳤으면 그 폴더에서 `npm install && npm run typecheck`를 돌린다.

## 코드만 봐서는 놓치기 쉬운 것

- **main에 push하면 수집과 배포가 바로 돈다.** 유료 API를 부르고 운영 사이트가 바뀐다.
- **`npm run collect`는 키가 있으면 유료 API를 부른다.** `--dry`도 저장만 하지 않을 뿐 요약은 한다.
- **수집 데이터는 `data` 브랜치에 있다.** `public/data/*.json`과 `data/`는 git에서 빠져 있고, `data` 브랜치는 수집할 때마다 통째로 덮어쓰므로 직접 고쳐도 사라진다. 데이터를 바꾸려면 수집기 코드를 고친다.
- **저장된 데이터는 90일치가 그대로 이어진다.** 필드를 더하거나 바꾸면 예전 형식을 읽을 때 채우는 코드도 같이 고친다: 기사는 `scripts/collect/migrate.ts`의 `migrate`, 브리핑은 `briefing.ts`의 `migrateBriefings`, 토픽은 `topics.ts`의 `updateTopics` 첫머리.
- **태그 값(`shared/taxonomy.ts`)은 한국어로 고정된 데이터 키다.** 저장된 데이터, 프롬프트, 화면이 같은 값을 쓴다. 화면에 보이는 이름만 바꾸려면 `src/i18n.ts`의 라벨을 고친다.
- **`RULES_VERSION`(quality.ts)과 `NAMES_VERSION`(lang-audit.ts)을 올리면** 이미 처리한 기사나 이름을 모델에 다시 묻는다. 판정 기준이나 사전 규칙이 실제로 바뀌었을 때만 올린다.
- **수집기가 부르는 모델(`SUMMARY_MODEL`, `BRIEFING_MODEL`, `FIX_MODEL`)은 비용을 보고 고른 것이다.** 개발에 쓰는 Claude 모델과는 별개라서, 그쪽이 바뀌어도 따라 바꾸지 않는다.
- **정기 수집은 속보 감시 Worker가 부른다.** GitHub 예약 실행은 몇 시간씩 빠지는 예비라서, `update.yml`의 cron만 믿고 시간을 맞추지 않는다.
- **CSP(`astro.config.mjs`의 `security.csp`)는 `astro dev`에서 적용되지 않는다.** 외부 주소(이미지·API·글꼴)나 인라인 스크립트를 새로 쓰면 개발 화면에서는 되고 운영에서만 막힌다. 지시문에 더하고 `npm run build && npm run preview`로 확인한다.
- **Worker는 자동으로 배포되지 않는다.** 속보 감시 Worker는 `sources.json`, `shared/keywords.ts`, `scripts/collect/filter.ts`를 묶어 배포하므로, 이 파일들을 고치면 다시 배포해야 반영된다. 배포에는 저장소 주인의 Cloudflare 로그인이 필요하다.

## 관례

- 문서, 주석, 커밋 메시지는 한국어로 쓴다. 주석에는 무엇을 하는지보다 왜 그렇게 했는지를 남긴다.
- 커밋 제목은 `영역: 바꾼 것` 형식이고, 여러 가지를 바꿨으면 본문에 목록으로 쓴다.
- 기능이나 동작을 바꾸면 README와 PLAN에서 그 내용을 적은 곳도 같은 커밋에서 고친다.
