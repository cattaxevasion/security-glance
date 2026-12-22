# 속보 감시 (Cloudflare Worker)

1분마다 매체·CERT 피드(벤더 리서치 제외)를 보고, 처음 보는 보안 기사가 있으면 GitHub 수집기(`update.yml`)를 바로 실행시킨다.
새 기사가 없어도 30분마다(매시 2분·32분) 한 번은 실행시킨다. GitHub 예약 실행이 자주 빠지기 때문이다. 취약점·벤더 리서치·아침 브리핑과 `"watch": false`인 출처가 이 실행에 기댄다.
요약·AI는 하지 않는다. 처리는 GitHub 수집기 한 곳에서만 한다.

- 확인한 기사: KV `SEEN`의 `seen` 키 (짧은 해시, 최근 5,000건). 새 기사가 있을 때만 쓴다.
- 실행 요청이 실패하면 기억하지 않고 다음 1분에 다시 시도한다.
- 키워드 필터는 수집기와 같은 것을 쓴다 (`shared/keywords.ts`, `scripts/collect/filter.ts`).

## 처음 설정

```bash
npm install
npx wrangler login
npx wrangler kv namespace create SEEN   # 나온 id를 wrangler.jsonc의 kv_namespaces id에
npx wrangler deploy
npx wrangler secret put GITHUB_TOKEN    # 이 저장소의 Actions: Read and write만 가진 fine-grained 토큰
```

## 다시 배포할 때

자동 배포는 없다. `src/`나 아래 파일을 고치면 이 폴더에서 `npx wrangler deploy`를 다시 돌려야 반영된다 (배포할 때 코드에 묶여 들어간다).

- `sources.json` (매체·CERT 소스)
- `shared/keywords.ts`, `scripts/collect/filter.ts` (키워드 필터)

## 확인

```bash
npx wrangler tail                       # 실시간 로그
```

로컬 시험: `npx wrangler dev --test-scheduled` 후 `http://localhost:8787/__scheduled` 호출.

토큰은 만료일이 있다. 만료되면 로그에 `HTTP 401`이 찍히고 수집기는 GitHub 예약 실행으로만(몇 시간에 한 번) 돈다. 이때 `update.yml`의 `watchdog` 잡이 실패해서 GitHub 알림 메일이 온다. 새 토큰으로 `secret put`을 다시 하면 된다.
