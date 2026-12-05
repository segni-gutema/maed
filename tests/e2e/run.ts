import "dotenv/config";
import { spawn, type ChildProcess } from "node:child_process";
import { once } from "node:events";
import { createWriteStream, mkdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { Client } from "pg";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const ARTIFACTS_DIR = resolve(ROOT, "tests/e2e/.artifacts");
const SERVER_LOG = resolve(ARTIFACTS_DIR, "server.log");

const PORT = Number(process.env.E2E_PORT ?? 3100);
const BASE_URL = process.env.E2E_BASE_URL ?? `http://127.0.0.1:${PORT}`;
const TEST_AUTH_SECRET =
  "e2e-only-secret-0123456789abcdef0123456789abcdef";

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);

type ServerHandle = {
  child: ChildProcess;
  logPath: string;
};

function databaseName(url: URL): string {
  return decodeURIComponent(url.pathname.replace(/^\//, ""));
}

function quoteIdentifier(value: string): string {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(value)) {
    throw new Error(`Refusing to use unsafe database identifier: ${value}`);
  }

  return `"${value}"`;
}

function isMissingDatabaseError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "3D000"
  );
}

function resolveTestDatabaseUrl(): string {
  const explicit = process.env.TEST_DATABASE_URL?.trim();
  const base = explicit || process.env.DATABASE_URL?.trim();

  if (!base) {
    throw new Error(
      "Set TEST_DATABASE_URL to a disposable local Postgres database, " +
        "or set DATABASE_URL so the runner can derive `<database>_test`.",
    );
  }

  const url = new URL(base);

  if (!explicit && !/(?:test|e2e)/i.test(databaseName(url))) {
    url.pathname = `/${databaseName(url)}_test`;
  }

  return url.toString();
}

function assertSafeTestDatabase(raw: string): void {
  const url = new URL(raw);
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const name = databaseName(url);

  if (url.protocol !== "postgres:" && url.protocol !== "postgresql:") {
    throw new Error(
      `Refusing to run E2E against non-Postgres URL (${url.protocol}).`,
    );
  }

  if (!LOOPBACK_HOSTS.has(host)) {
    throw new Error(
      `Refusing to run E2E against non-local database host "${host}". ` +
        "E2E only uses a disposable local Postgres database; it never touches Neon production.",
    );
  }

  if (!/(?:test|e2e)/i.test(name)) {
    throw new Error(
      `Refusing to run E2E against database "${name}". ` +
        "The database name must contain `test` or `e2e`.",
    );
  }

  const appUrl = process.env.DATABASE_URL?.trim();
  if (appUrl) {
    try {
      if (databaseName(new URL(appUrl)) === name) {
        throw new Error(
          `Refusing to run E2E against the app database "${name}". ` +
            "Use a separate disposable test database.",
        );
      }
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("Refusing")) {
        throw error;
      }
    }
  }

  if (process.env.E2E_USE_REAL_BLOB === "1") {
    throw new Error(
      "Refusing to run E2E with real Blob credentials. " +
        "The harness always uses the deterministic Blob stub.",
    );
  }
}

async function ensureTestDatabase(raw: string): Promise<void> {
  const url = new URL(raw);
  const probe = new Client({ connectionString: raw });

  try {
    await probe.connect();
    await probe.end();
    return;
  } catch (error) {
    await probe.end().catch(() => {});

    if (!isMissingDatabaseError(error)) {
      throw error;
    }
  }

  const name = databaseName(url);
  const owner = decodeURIComponent(url.username) || "postgres";
  const adminUrl = new URL(url);
  adminUrl.pathname = "/postgres";

  const admin = new Client({ connectionString: adminUrl.toString() });

  try {
    await admin.connect();
    await admin.query(
      `create database ${quoteIdentifier(name)} owner ${quoteIdentifier(owner)}`,
    );
    console.log(`[e2e] created test database "${name}"`);
  } catch (error) {
    throw new Error(
      `The test database "${name}" does not exist and could not be created automatically.\n` +
        `Create it once with:\n` +
        `  createdb -O ${owner} ${name}\n` +
        `or:\n` +
        `  psql -d postgres -c 'create database "${name}" owner "${owner}";'`,
      { cause: error },
    );
  } finally {
    await admin.end().catch(() => {});
  }
}

async function resetTestDatabase(raw: string): Promise<void> {
  const client = new Client({ connectionString: raw });

  try {
    await client.connect();
    await client.query("drop schema if exists public cascade");
    await client.query("create schema public");
    await client.query("drop schema if exists drizzle cascade");
  } finally {
    await client.end().catch(() => {});
  }
}

async function runCommand(
  command: string,
  args: string[],
  options: { env: NodeJS.ProcessEnv; label: string },
): Promise<void> {
  const child = spawn(command, args, {
    cwd: ROOT,
    env: options.env,
    stdio: "inherit",
  });

  const [code, signal] = (await once(child, "exit")) as [
    number | null,
    NodeJS.Signals | null,
  ];

  if (code !== 0) {
    throw new Error(
      `${options.label} failed (exit ${code ?? signal ?? "unknown"}).`,
    );
  }
}

function createAppEnv(testUrl: string): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    DATABASE_URL: testUrl,
    DATABASE_URL_UNPOOLED: testUrl,
    TEST_DATABASE_URL: testUrl,
    BETTER_AUTH_SECRET: TEST_AUTH_SECRET,
    BETTER_AUTH_URL: BASE_URL,
    NEXT_PUBLIC_SITE_URL: BASE_URL,
    BLOB_TEST_STUB: "1",
    BLOB_READ_WRITE_TOKEN: "",
    BLOB_STORE_ID: "",
    GOOGLE_CLIENT_ID: "",
    GOOGLE_CLIENT_SECRET: "",
    NEXT_PUBLIC_SENTRY_DSN: "",
    NEXT_PUBLIC_SENTRY_RELEASE: "",
    NEXT_PUBLIC_SENTRY_ENVIRONMENT: "",
    SENTRY_AUTH_TOKEN: "",
    SENTRY_ORG: "",
    SENTRY_PROJECT: "",
    NEXT_TELEMETRY_DISABLED: "1",
    E2E: "1",
    TEST_REVALIDATE_SECRET: "e2e-revalidate-secret",
  };

  delete env.VERCEL_BLOB_API_URL;
  delete env.NEXT_PUBLIC_VERCEL_BLOB_API_URL;
  delete env.VERCEL_OIDC_TOKEN;

  return env;
}

async function migrateTestDatabase(testUrl: string): Promise<void> {
  await runCommand("pnpm", ["exec", "drizzle-kit", "migrate"], {
    env: {
      ...process.env,
      DATABASE_URL: testUrl,
      DATABASE_URL_UNPOOLED: testUrl,
    },
    label: "drizzle-kit migrate",
  });
}

async function buildApp(env: NodeJS.ProcessEnv): Promise<void> {
  await runCommand("pnpm", ["exec", "next", "build"], {
    env,
    label: "next build",
  });
}

function startServer(env: NodeJS.ProcessEnv): ServerHandle {
  const log = createWriteStream(SERVER_LOG, { flags: "w" });
  const child = spawn(
    "pnpm",
    ["exec", "next", "start", "-p", String(PORT)],
    {
      cwd: ROOT,
      env,
      detached: true,
      stdio: ["ignore", "pipe", "pipe"],
    },
  );

  child.stdout?.pipe(log);
  child.stderr?.pipe(log);
  child.once("exit", () => log.end());

  return { child, logPath: SERVER_LOG };
}

function serverLogTail(logPath: string): string {
  try {
    return readFileSync(logPath, "utf8").split("\n").slice(-30).join("\n");
  } catch {
    return "(server log unavailable)";
  }
}

async function waitForHealth(server: ServerHandle): Promise<void> {
  const deadline = Date.now() + 60_000;
  let lastError: unknown;
  let spawnError: Error | null = null;

  server.child.once("error", (error) => {
    spawnError = error;
  });

  while (Date.now() < deadline) {
    if (spawnError) {
      throw spawnError;
    }

    if (server.child.exitCode !== null) {
      throw new Error(
        `Next.js exited before /api/health was ready (exit ${server.child.exitCode}).\n` +
          serverLogTail(server.logPath),
      );
    }

    try {
      const response = await fetch(`${BASE_URL}/api/health`, {
        signal: AbortSignal.timeout(2_000),
      });

      if (response.ok) {
        const body = (await response.json()) as { ok?: boolean };
        if (body.ok === true) {
          return;
        }
      }

      lastError = new Error(`health returned HTTP ${response.status}`);
    } catch (error) {
      lastError = error;
    }

    await delay(250);
  }

  throw new Error(
    `Timed out waiting for ${BASE_URL}/api/health.\n` +
      `Last error: ${String(lastError)}\n` +
      serverLogTail(server.logPath),
  );
}

async function stopServer(server: ServerHandle): Promise<void> {
  const { child } = server;

  if (child.exitCode !== null || child.signalCode !== null) {
    return;
  }

  const pid = child.pid;
  if (!pid) {
    return;
  }

  try {
    process.kill(-pid, "SIGTERM");
  } catch {
    child.kill("SIGTERM");
  }

  const exited = once(child, "exit").then(() => "exited" as const);
  const timeout = delay(10_000).then(() => "timeout" as const);

  if ((await Promise.race([exited, timeout])) === "timeout") {
    try {
      process.kill(-pid, "SIGKILL");
    } catch {
      child.kill("SIGKILL");
    }

    await once(child, "exit").catch(() => {});
  }
}

async function runPlaywright(
  env: NodeJS.ProcessEnv,
  testUrl: string,
  args: string[],
): Promise<number> {
  const child = spawn("pnpm", ["exec", "playwright", "test", ...args], {
    cwd: ROOT,
    env: {
      ...env,
      TEST_DATABASE_URL: testUrl,
      E2E_BASE_URL: BASE_URL,
    },
    stdio: "inherit",
  });

  const [code, signal] = (await once(child, "exit")) as [
    number | null,
    NodeJS.Signals | null,
  ];

  return code ?? (signal ? 1 : 0);
}

async function main(): Promise<void> {
  const playwrightArgs = process.argv.slice(2);
  const testUrl = resolveTestDatabaseUrl();

  assertSafeTestDatabase(testUrl);
  mkdirSync(ARTIFACTS_DIR, { recursive: true });

  const safeUrl = new URL(testUrl);
  safeUrl.password = safeUrl.password ? "***" : "";
  console.log(`[e2e] test database: ${safeUrl.toString()}`);
  console.log(`[e2e] app origin: ${BASE_URL}`);

  await ensureTestDatabase(testUrl);
  await resetTestDatabase(testUrl);
  await migrateTestDatabase(testUrl);

  const env = createAppEnv(testUrl);

  if (process.env.E2E_SKIP_BUILD === "1") {
    console.log("[e2e] skipping next build (E2E_SKIP_BUILD=1)");
  } else {
    await buildApp(env);
  }

  const server = startServer(env);
  let exitCode = 1;

  try {
    await waitForHealth(server);
    console.log(`[e2e] app is ready; server log: ${server.logPath}`);
    exitCode = await runPlaywright(env, testUrl, playwrightArgs);
  } finally {
    await stopServer(server);

    if (exitCode === 0 && process.env.E2E_KEEP_DATABASE !== "1") {
      await resetTestDatabase(testUrl).catch((error) => {
        console.error("[e2e] failed to reset the test database", error);
      });
    } else if (exitCode !== 0) {
      console.log(
        "[e2e] leaving test data in place after a failure; the next run resets it.",
      );
    } else {
      console.log("[e2e] keeping test data (E2E_KEEP_DATABASE=1)");
    }
  }

  process.exitCode = exitCode;
}

main().catch((error) => {
  console.error("[e2e] harness failed");
  console.error(error);
  process.exitCode = 1;
});
