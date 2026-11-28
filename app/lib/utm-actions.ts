"use server";

import { cookies } from "next/headers";
import { UTM_COOKIE_NAME, type UtmAttribution } from "@/lib/utm";

/**
 * How long the first-party UTM attribution cookie lives: 30 days.
 */
const UTM_COOKIE_MAX_AGE = 30 * 24 * 60 * 60;

/**
 * Persists the UTM attribution captured from a visit as the first-party
 * `maed_utm` cookie. Only the five campaign parameters are stored.
 *
 * `Secure` is only set in production so the cookie can be written over plain
 * HTTP in development and test environments.
 */
export async function setUtmAttribution(utm: UtmAttribution): Promise<void> {
  const cookieStore = await cookies();

  cookieStore.set(UTM_COOKIE_NAME, JSON.stringify(utm), {
    path: "/",
    maxAge: UTM_COOKIE_MAX_AGE,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
  });
}
