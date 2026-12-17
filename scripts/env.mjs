// 스크립트용 .env.local 읽기. 이미 설정된 환경 변수가 우선한다
import fs from "node:fs";

export function loadEnv(file = ".env.local") {
  const out = {};
  if (fs.existsSync(file)) {
    for (const line of fs.readFileSync(file, "utf8").replace(/^﻿/, "").split(/\r?\n/)) {
      const m = /^\s*([A-Z0-9_]+)\s*=(.*)$/.exec(line);
      if (m) out[m[1]] = m[2].trim().replace(/^(["'])(.*)\1$/, "$2");
    }
  }
  return { ...out, ...process.env };
}
