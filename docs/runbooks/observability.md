# Observability runbook notes

Companion to the pilot launch runbook ([#14](https://github.com/segni-gutema/maed/issues/14),
whose `docs/runbooks/pilot-launch.md` lives on the `proposal/pilot-runbook`
branch). This file records the settings that were implemented in
[#41](https://github.com/segni-gutema/maed/issues/41) and the places where the
installed Sentry SDK differs from the runbook's §6.1.

## Sentry

Configuration lives in:

- `sentry.shared.ts` — shared options for every runtime
- `sentry.server.config.ts` — Node runtime
- `sentry.edge.config.ts` — edge runtime
- `instrumentation-client.ts` — browser runtime and App Router navigation
  (loaded after idle on owner surfaces; guest surfaces only load it when an
  error is reported, to protect the public-menu JS budget)
- `instrumentation.ts` — server registration and `onRequestError`
- `next.config.ts` — `withSentryConfig`, source maps, `/monitoring` tunnel

Implemented policy:

- Errors at 100%, traces at 10%.
- Replay, profiling and Sentry Logs are off because their integrations are never
  installed.
- `beforeSend` and `beforeSendTransaction` remove user, request, extra and
  non-browser contexts (OS, device, runtime), strip query strings from
  transaction names, redact email addresses from messages and exception values,
  and delete stack-frame variables.
- `beforeBreadcrumb` drops console, fetch and XHR breadcrumbs, strips query
  strings from navigation URLs and redacts email addresses from messages.
- Releases use the Vercel commit SHA through `NEXT_PUBLIC_SENTRY_RELEASE`, and
  `withSentryConfig` uploads source maps and deletes them afterwards.
- Browser envelopes go through the `/monitoring` tunnel.

Environment variables: `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_AUTH_TOKEN`,
`SENTRY_ORG`, `SENTRY_PROJECT`. With no DSN, Sentry stays disabled, so local and
end-to-end runs never send events.

Email alerts are a Sentry project setting, not application code: create an
alert rule for a new issue in the production environment and route it to the
operator's email. Keep preview alerts off so deploy noise does not page anyone.

### SDK v11 differences from runbook §6.1

- `sendDefaultPii` no longer exists in `@sentry/nextjs` 11. Its replacement is
  `dataCollection`; every category is disabled in `lib/sentry-scrub.ts`
  (`userInfo`, cookies, headers, HTTP bodies, URL query params, GraphQL,
  database query data, queues, stack-frame variables, GenAI and MCP
  inputs/outputs).
- `profilesSampleRate` is not part of the v11 options surface. Profiling is off
  because no profiling integration is installed.
- `enableLogs` is not part of the v11 options surface. Sentry Logs are off
  because no logging integration is installed.
- `tunnelRoute` is still supported but deprecated in v11. It is used so the
  tunnel path stays `/monitoring` as specified by the runbook.

Manual verification after a preview or production deploy:

1. Trigger a test error in preview and confirm `environment=preview` plus the
   commit SHA in the release.
2. Confirm the browser sends envelopes to `/monitoring`, not directly to
   Sentry.
3. Confirm source maps resolve to readable frames and no user, email, cookie,
   query string or request body is attached.

## Vercel Analytics

`@vercel/analytics` is installed and `ProductAnalytics` renders from the root
layout, so landing pages and `/m/[slug]` views are recorded by Vercel Web
Analytics. `/m/demo` is filtered out before sending because the seeded demo
venue is excluded from pilot metrics. Page views and QR scans must never be
written to `funnel_event`; the public-menu read path has no analytics writes.

Pilot numbers come from the production deployment only. Preview traffic is
operator-only.

## Funnel events and UTM

The four approved events are written by `app/lib/funnel.ts`:

- `signup_complete` — Better Auth user creation, skipping the demo user, with
  `method` and no email.
- `venue_created` — after the step-1 venue insert.
- `first_publish` — only when `first_published_at` is first set, with the
  category and item counts at that moment.
- `qr_download` — after a QR asset is generated, with the format.

UTM values from the `maed_utm` cookie (30 days) are attached as `utm_source`,
`utm_medium`, `utm_campaign`, `utm_content` and `utm_term`. Writes are
best-effort and scheduled after the response so they never block the owner's
action.

Covered by `tests/unit/funnel-metadata.test.ts`, `tests/unit/utm.test.ts`,
`tests/unit/sentry-scrub.test.ts`, and the auth, publish, QR, demo and
observability browser specs.

## Health endpoint

`/api/health` still reports `database` and `blob` status. Do **not** connect it
to UptimeRobot: it queries Postgres and Blob, which burns free-tier operations.
Keep UptimeRobot on `/` and `/m/demo`, and run the health check manually:

```bash
curl -s https://maedmenu.vercel.app/api/health
```

Run it on launch day, daily during the first week, weekly after that, and after
any incident.
