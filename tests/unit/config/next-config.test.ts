import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import nextConfig from "../../../next.config";

const SRC = path.resolve(__dirname, "../../../src");

function* sourceFiles(dir: string): Generator<string> {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* sourceFiles(full);
    else if (/\.(ts|tsx)$/.test(entry.name)) yield full;
  }
}

/** `quality={90}` / `quality: 82` in files that render through next/image. */
function imageQualitiesUsed() {
  const used = new Map<number, string>();
  for (const file of sourceFiles(SRC)) {
    const text = readFileSync(file, "utf8");
    if (!text.includes('"next/image"')) continue;
    for (const m of text.matchAll(/\bquality(?:=\{|:\s*)(\d+)/g)) used.set(Number(m[1]), path.relative(SRC, file));
  }
  return used;
}

describe("next.config", () => {
  it("allows every image quality the pages ask for (Next 16 silently downgrades the others to 75)", () => {
    const allowed = nextConfig.images?.qualities ?? [75];
    const used = imageQualitiesUsed();
    expect(used.size).toBeGreaterThan(0);
    for (const [quality, file] of used) expect(allowed, `quality ${quality} in ${file}`).toContain(quality);
  });

  it("sends a Permissions-Policy without features browsers no longer recognise", async () => {
    const rules = (await nextConfig.headers?.()) ?? [];
    const policy = rules.flatMap((r) => r.headers).find((h) => h.key === "Permissions-Policy")?.value ?? "";
    expect(policy).toContain("camera=()");
    expect(policy).not.toContain("interest-cohort");
  });
});
