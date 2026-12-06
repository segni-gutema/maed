# Manual-only checks

The Playwright and Vitest suites cover product behaviour without production
services. Some launch checks cannot be automated in this repository; they are
recorded here so the launch work in #44 (and the pilot runbook) has one
checklist. Run them before the 1 December build-readiness gate and record the
result next to each line.

| Check | Why it cannot be automated | How to run it | Evidence to record |
| --- | --- | --- | --- |
| Google OAuth consent | Google's consent screen is a third-party UI and the OAuth project is in Testing. E2E seeds a Google-provider account and a session instead. | Sign out, choose **Continue with Google**, approve consent, and finish onboarding. Also try an existing password account to confirm the approved duplicate-account copy. | Date, account used, redirect lands on `/dashboard` or `/onboarding/step1`, screenshot of the consent screen. |
| Real phone QR scan (iOS and Android) | Camera and browser behaviour on physical devices, including Amharic fonts and 4G speed, cannot be emulated reliably in Chromium. | Print or display the A6 card, scan with an iPhone and an Android phone, open `/m/demo` and the pilot venue, and browse categories, tags, sold-out items, and the updated timestamp. | Device models and OS versions, scan result, any rendering issue, photos of the printed card. |
| Print-shop PDF | The A6 PNG is rasterised in tests; the print shop produces a PDF through browser print-to-PDF. | Open the A6 download or preview, print to PDF at 300 dpi on thick matte paper with the requested bleed and safe zone, and inspect the printed card. | Print shop, paper stock, date, photo of the printed card, scan result. |
| Real 4G performance | The Playwright run throttles Chromium on loopback; the 2.5 s target is a real-device criterion. | Open the public menu on a mid-range Android phone over mobile data, cold and warm, and record LCP from Lighthouse or WebPageTest. | Device, network, cold/warm LCP, whether the menu is readable before 2.5 s, horizontal-scroll check. |
| Platform settings (Vercel, Neon, Blob, Sentry, Analytics, UptimeRobot) | These are console actions outside the app. | Follow #44 and `proposal/pilot-runbook`: regions, Node version, env vars per environment, Google disabled on preview, Sentry PII settings, analytics, and uptime monitors. | Checklist with a timestamp per console, plus screenshots of env var scopes and monitor status. |
| Restore drill | Restoring a Neon branch is destructive to the target branch and must never run against production data from tests. | Follow the runbook restore drill on a scratch branch: snapshot, point-in-time restore, verify row counts, delete the scratch branch. | Date, restore point, verification query result, duration, and confirmation that production was untouched. |

The automated suite deliberately does not cover these. If a check fails, file a
P1/P2 issue, fix it, and rerun the manual check before launch.
