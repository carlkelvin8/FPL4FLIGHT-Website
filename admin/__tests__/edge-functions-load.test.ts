import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const serve = vi.hoisted(() => vi.fn());

vi.mock("https://deno.land/std@0.224.0/http/server.ts", () => ({ serve }));
vi.mock("https://deno.land/std@0.168.0/http/server.ts", () => ({ serve }));
vi.mock("https://esm.sh/@supabase/supabase-js@2", () => ({ createClient: vi.fn() }));

const FUNCTIONS_DIR = fileURLToPath(new URL("../../../supabase/functions", import.meta.url));
const entries = readdirSync(FUNCTIONS_DIR)
  .map((name) => ({ name, file: path.join(FUNCTIONS_DIR, name, "index.ts") }))
  .filter(({ file }) => existsSync(file));

// The Deno functions are outside every TypeScript project, so a syntax error or
// duplicate declaration would otherwise only surface when a function boots.
describe("Supabase edge functions", () => {
  beforeEach(() => {
    vi.resetModules();
    serve.mockReset();
    vi.stubGlobal("Deno", { env: { get: () => undefined }, serve });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each(entries)("$name loads and registers a handler", async ({ file }) => {
    await import(/* @vite-ignore */ file);
    expect(serve).toHaveBeenCalledTimes(1);
  });
});
