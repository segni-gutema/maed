const DEFAULT_E2E_BASE_URL = "http://127.0.0.1:3100";

export function e2eBaseUrl(): string {
  return process.env.E2E_BASE_URL ?? DEFAULT_E2E_BASE_URL;
}

export function testDatabaseUrl(): string {
  const value = process.env.TEST_DATABASE_URL;

  if (!value) {
    throw new Error(
      "TEST_DATABASE_URL is not set. Run E2E through `pnpm test:e2e`, " +
        "or set it to a disposable local Postgres database.",
    );
  }

  return value;
}

export function authSecret(): string {
  const value = process.env.BETTER_AUTH_SECRET;

  if (!value) {
    throw new Error(
      "BETTER_AUTH_SECRET is not set. Run E2E through `pnpm test:e2e`.",
    );
  }

  return value;
}
