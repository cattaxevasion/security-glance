// @ts-check
import { defineConfig } from "astro/config";
import react from "@astrojs/react";

// 배포 주소는 Actions에서 SITE/BASE_PATH로 넘긴다 (커스텀 도메인은 /, 도메인 없는 프로젝트 페이지는 /<저장소명>/).
export default defineConfig({
  site: process.env.SITE,
  base: process.env.BASE_PATH ?? "/",
  integrations: [react()],
});
