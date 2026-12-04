// Loads .env, .env.local, .env.development… exactly like `next dev` does.
import * as nextEnv from "@next/env";

const mod = (nextEnv as unknown as { default?: typeof nextEnv }).default ?? nextEnv;
mod.loadEnvConfig(process.cwd(), process.env.NODE_ENV !== "production");
