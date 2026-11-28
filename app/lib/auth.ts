import { betterAuth } from "better-auth";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { nextCookies } from "better-auth/next-js";
import db from "../db";
import * as schema from "@/app/db/schema/auth-schema";
import { scheduleFunnelEvent } from "./funnel";
import { parseUtmAttribution, UTM_COOKIE_NAME } from "@/lib/utm";

const googleClientId = process.env.GOOGLE_CLIENT_ID;
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;

const baseURL =
  process.env.BETTER_AUTH_URL ??
  (process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : "http://localhost:3002");

const DAY = 60 * 60 * 24;

// Better Auth reads both env vars itself; only supply fallbacks when absent.
const envOverrides = {
  ...(process.env.BETTER_AUTH_URL ? {} : { baseURL }),
  ...(process.env.BETTER_AUTH_SECRET
    ? {}
    : { secret: process.env.BETTER_AUTH_SECRET }),
};

export const auth = betterAuth({
  ...envOverrides,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema,
  }),
  emailAndPassword: {
    enabled: true,
    // No verification gate and no password reset in v1.
  },
  socialProviders: {
    // Google stays disabled until both env vars are set.
    ...(googleClientId && googleClientSecret
      ? {
          google: {
            clientId: googleClientId,
            clientSecret: googleClientSecret,
          },
        }
      : {}),
  },
  session: {
    expiresIn: 30 * DAY,
    updateAge: DAY,
    freshAge: DAY,
  },
  rateLimit: {
    enabled: true,
    window: 60,
    max: 100,
    storage: "database",
    customRules: {
      "/sign-in/email": { window: 10, max: 3 },
      "/sign-up/email": { window: 10, max: 3 },
      "/sign-in/social": { window: 10, max: 3 },
      "/change-password": { window: 60, max: 5 },
    },
  },
  advanced: {
    ipAddress: {
      ipAddressHeaders: ["x-forwarded-for"],
    },
  },
  databaseHooks: {
    user: {
      create: {
        after: async (user, ctx) => {
          // The demo venue is excluded from pilot metrics.
          if (user.email === "demo@maed.local") return;

          try {
            const provider = ctx?.body?.provider ?? ctx?.query?.provider;
            const method =
              provider === "google" ||
              ctx?.path?.includes("callback") ||
              ctx?.path?.includes("social")
                ? "google"
                : "email";
            const rawUtm = ctx?.getCookie?.(UTM_COOKIE_NAME) ?? null;

            scheduleFunnelEvent("signup_complete", {
              userId: user.id,
              method,
              utm: parseUtmAttribution(rawUtm),
            });
          } catch (error) {
            console.error("[funnel] failed to record signup_complete", error);
          }
        },
      },
    },
  },
  // Must be the last plugin. Lets Better Auth set cookies from server actions.
  plugins: [nextCookies()],
});

export type Session = typeof auth.$Infer.Session;
