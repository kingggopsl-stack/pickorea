import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FORBIDDEN_PHRASES } from "@/lib/copy";

/** 화면에 나가는 코드 전체 (src/app, src/components, src/lib) */
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.(tsx?|css)$/.test(f) ? [p] : [];
  });
}

describe("금지 문구 (handoff §1 문구 규칙)", () => {
  const roots = ["src/app", "src/components", "src/lib"].map((r) => path.resolve(r));
  const all = roots.flatMap(files).filter((f) => !f.endsWith(path.join("lib", "copy.ts")));
  it.each(all.map((f) => [path.relative(process.cwd(), f), f]))("%s", (_rel, f) => {
    const text = readFileSync(f, "utf8");
    for (const re of FORBIDDEN_PHRASES) expect(text, String(re)).not.toMatch(re);
  });
});
