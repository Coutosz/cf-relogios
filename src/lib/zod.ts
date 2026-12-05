import { z } from "zod";

/**
 * Zod for code that also runs in the browser. Import `z` from here, never from "zod".
 *
 * When an object schema is created, Zod 4 probes `new Function("")` to decide whether it may
 * compile a faster parser. The store's Content-Security-Policy has no 'unsafe-eval', so that
 * probe was reported as a CSP violation on every page (QA D8). Jitless mode skips the probe.
 * It must run before any schema is created, which importing this module guarantees.
 */
z.config({ jitless: true });

export { z };
