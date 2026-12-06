import { afterEach, describe, expect, it, vi } from "vitest";
import { decideVariant, parseVariant } from "@/lib/variant";

afterEach(() => vi.unstubAllEnvs());

describe("parseVariant", () => {
  it.each([["A", "A"], ["c", "C"], [" C ", "C"], ["B", null], ["", null], [null, null]] as const)("%j → %j", (i, o) => {
    expect(parseVariant(i)).toBe(o);
  });
});

describe("decideVariant", () => {
  it("쿠키가 있으면 그대로, 새로 쓰지 않음", () => {
    expect(decideVariant(null, "C")).toEqual({ variant: "C", store: null });
  });
  it("?v= 가 쿠키와 다르면 그 값으로 고정", () => {
    expect(decideVariant("a", "C")).toEqual({ variant: "A", store: "A" });
  });
  it("처음이면 A 또는 C 를 배정하고 쿠키에 저장", () => {
    const r = decideVariant(null, undefined);
    expect(["A", "C"]).toContain(r.variant);
    expect(r.store).toBe(r.variant);
  });
  it("무작위 배정이 50:50 근처", () => {
    let c = 0;
    for (let i = 0; i < 4000; i++) if (decideVariant(null, null).variant === "C") c++;
    expect(c / 4000).toBeGreaterThan(0.45);
    expect(c / 4000).toBeLessThan(0.55);
  });
  it("NEXT_PUBLIC_AB_MODE 고정이 쿠키·주소보다 앞선다", () => {
    vi.stubEnv("NEXT_PUBLIC_AB_MODE", "A");
    expect(decideVariant("C", "C").variant).toBe("A");
    expect(decideVariant(null, null).variant).toBe("A");
  });
});
