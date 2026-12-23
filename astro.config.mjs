// @ts-check
import { defineConfig } from "astro/config";
import react from "@astrojs/react";

// 배포 주소는 Actions에서 SITE/BASE_PATH로 넘긴다 (커스텀 도메인은 /, 도메인 없는 프로젝트 페이지는 /<저장소명>/).
export default defineConfig({
  site: process.env.SITE,
  base: process.env.BASE_PATH ?? "/",
  integrations: [react()],
  vite: {
    build: {
      // 작은 글꼴 조각(한·일 글꼴은 글자 범위마다 파일이 나뉜다)까지 CSS에 넣으면 안 쓰는 글꼴도 모두가 첫 화면 전에 받는다.
      // 글꼴은 따로 두어 화면에 나온 글자의 조각만 받게 한다
      assetsInlineLimit: (file) => (/\.woff2?$/.test(file) ? false : undefined),
    },
  },
  // GitHub Pages는 응답 헤더를 정할 수 없어 CSP를 <meta>로 넣는다 (Astro가 페이지마다 인라인 스크립트 해시를 계산한다).
  // 외부 기사에서 온 글자가 혹시 스크립트로 실행되더라도 우리 파일 밖의 코드는 돌지 않고, 아래 주소 밖으로는 보내지 못하게 하려는 것이다.
  // astro dev에서는 적용되지 않는다: 외부 주소(이미지·API·글꼴)를 새로 쓰면 여기에 더하고 build + preview로 확인한다.
  security: {
    csp: {
      directives: [
        "default-src 'self'",
        "img-src 'self' data:",
        "font-src 'self'",
        // 방문자 수 Worker (src/components/visitors.ts의 VISITS_URL과 같아야 한다. 다르면 숫자가 조용히 사라진다)
        "connect-src 'self' https://security-glance-visits.581520-h.workers.dev",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ],
      // Fluent UI가 실행 중에 <style>을 만들어 넣으므로 스타일은 해시로 묶을 수 없다. 스크립트는 해시로만 허용된다
      styleDirective: { resources: ["'self'", "'unsafe-inline'"] },
    },
  },
});
