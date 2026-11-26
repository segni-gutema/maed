# Marketing & Legal Copy — maed Pilot v1

**Ticket:** [#11 Marketing and legal copy](https://github.com/segni-gutema/maed/issues/11)
**Status:** Approved
**Prepared:** 25 November 2026
**Approved:** 25 November 2026 by Segni Gutema
**Revised:** 26 November 2026 — pilot dates moved to 7 December 2026 – 3 January 2027 (#14)
**Public effective date:** 7 December 2026
**Branch:** `proposal/marketing-legal-copy`
**Scope:** landing page `/`, FAQ, `/privacy`, `/terms`, signup checkbox, footer, and auth helper links. App UI copy remains the source of truth in #10 §11; this document covers marketing and legal only.

---

## Approved decisions

Approved by the operator on 25 November 2026. Everything else follows #2, #7, #10, and #12.

| # | Decision | Approved position |
|---|----------|-------------------|
| 1 | Hero headline | Keep the approved prototype line: **“Beautiful digital menus for Ethiopian restaurants.”** |
| 2 | Amharic | Hero tagline **“ምናሌዎ፣ በማዕድዎ ላይ።”**, plus Amharic sublabels on the two hero CTAs. English legal pages. Amharic and English support. No bilingual toggle. |
| 3 | After the pilot | Free through **3 January 2027**. Any paid plan gets **at least 14 days’ notice** and **no charge without agreement**. If an owner does not continue, the menu may be unpublished after the notice period. |
| 4 | Legal identity and law | **Segni Gutema, individual, Addis Ababa, Ethiopia.** Ethiopian law; courts of Addis Ababa. No street address published. |
| 5 | Retention | Account/menu data while the account exists; deleted immediately on self-serve deletion. Logs and error reports: **up to 30 days**. Encrypted backups: “a short period.” Retired slugs kept permanently (link name + date only). |
| 6 | Analytics data | **Remove `email` from the `signup_complete` funnel payload.** Product events keep account ID, venue ID, UTMs, and event metadata only. This is a small amendment to #10’s event contract. |
| 7 | Cookie banner | **No banner.** Disclose the essential session cookie and the 30-day first-party `maed_utm` attribution cookie in the privacy policy. No advertising or cross-site tracking cookies. |
| 8 | Checkbox | **“I agree to the Terms of Service and Privacy Policy.”** Required once on signup, above both Google and email sign-up, with links to `/terms` and `/privacy`. |
| 9 | Support promise | WhatsApp primary; Telegram and email fallbacks. **“We aim to reply within one working day”**, no SLA. Amharic and English. |
| 10 | Legal review | This is plain-language template copy, not legal advice. A short review by an Ethiopian lawyer before launch is recommended but does not block approval. |

---

## Voice and conventions

- Warm, plain, confident. Short sentences. No hype, no “revolutionize”, no “empower”, no “seamless”.
- American spelling to match the approved product copy (“organize”, “license”, “personalized”).
- Brand name always lowercase: **maed**, with **ማዕድ** as the secondary wordmark.
- “You” is the restaurant owner. “Guests” are the people who scan the menu. (Existing app strings in #10 may keep “diners”; new marketing and legal copy uses “guests”.)
- Prices in **ETB**, never with unnecessary trailing zeros. Dates as **7 December 2026**.
- English page. Amharic appears in the wordmark, the hero tagline, the hero CTAs, and support lines only.
- Never promise ordering, payments, reservations, delivery, allergen verification, uptime, or data export. None exist in v1.

---

## Contact block (use everywhere)

| Channel | Value | Use |
|---------|-------|-----|
| Operator | **Segni Gutema**, individual, Addis Ababa, Ethiopia | Footer, privacy, terms |
| WhatsApp (primary) | **+251 935 969 017** · [wa.me/251935969017](https://wa.me/251935969017) | Footer, support, sign-in helper, feedback deep link |
| Telegram | **@segnigutema** · [t.me/segnigutema](https://t.me/segnigutema) | Footer, fallback |
| Email | **segnigutema7@gmail.com** | Footer, privacy, terms, deletion fallback |
| Languages | Amharic and English | Support line |
| Response | “We aim to reply within one working day.” | Support copy; not a contractual SLA |

---

# 1. Landing page

## 1.1 Navigation

**Wordmark:** `maed` + `ማዕድ`

**Links:** How it works · Features · Demo · Pricing · FAQ

**Actions:**
- `Sign in` — text link to `/sign-in`
- `Create your free menu` — primary button to `/sign-in?mode=signup`

---

## 1.2 Hero

**Eyebrow / badge**

> Free pilot · 7 December 2026 – 3 January 2027

**Headline (H1)**

> Beautiful digital menus for Ethiopian restaurants

**Amharic tagline** (under the headline, Noto Sans Ethiopic)

> ምናሌዎ፣ በማዕድዎ ላይ።

_English meaning: “Your menu, at your table.”_

**Subhead**

> A live menu your guests scan in seconds. Change a price, mark a dish sold out, or add a special — it updates instantly. No app for guests. No reprinting. No commission.

**Primary CTA**

> Create your free menu
>
> ነጻ ምናሌ ይፍጠሩ

**Secondary CTA**

> See a live menu
>
> የቀጥታ ምናሌ ይመልከቱ

**Microcopy**

> Free during the pilot · No card · Set up in minutes

**Hero visual alt text**

> A phone showing the maed public menu for Selam Kitchen, next to an A6 QR card.

---

## 1.3 Problem

**Eyebrow**

> The problem

**Heading**

> Paper menus fall behind your kitchen.

**Body**

> A price changes. A dish runs out. A new special lands. By the time the menu is reprinted, it is wrong again. Pen corrections look like mistakes, and guests still cannot picture the food.

**Three cards**

**Stale prices**
> Every change means a reprint — or a scribble guests can see.

**Sold-out surprises**
> The kitchen runs out, but the menu still says it is available.

**Hard-to-read menus**
> Small type, the wrong script, or a laminated page that has seen better days.

**Closing line**

> Your menu should be as current as your kitchen.

---

## 1.4 How it works

**Eyebrow**

> How it works

**Heading**

> From your kitchen to the table in three steps.

**Step 1 — Create your menu**
> Add categories and dishes, set prices in ETB, and write in Amharic, Tigrinya, English, or any script. Add one photo per dish if you have them.

**Step 2 — Print your QR card**
> Download an A6 card with your name, logo, and QR code. Print it at any print shop and put it on tables, the wall, or takeaway bags.

**Step 3 — Guests scan and browse**
> No app. The phone camera opens your live menu. Change a price or mark a dish sold out and it updates immediately.

**Microcopy**

> No code. No app for guests. No printer required from us.

---

## 1.5 Features

**Eyebrow**

> Features

**Heading**

> Everything a menu needs. Nothing it doesn’t.

**Live in seconds**
> Change a price or mark a dish sold out. The public menu updates right away — no reprint, no waiting.

**Every script, rendered properly**
> Amharic, Tigrinya, English, and more, with a font stack built for Ethiopic text.

**No app for guests**
> The camera opens the menu in the browser. No download, no sign-up, no friction.

**Beautiful with or without photos**
> A clean, type-led layout when you do not have photography. One photo per dish when you do.

**Fast on a real phone**
> Mobile-first and built for 4G. Readable at arm’s length, with no horizontal scrolling.

**QR cards ready to print**
> Download A6, SVG, or PNG. Strong error correction and a quiet zone help the code scan reliably.

**Tags that fit Ethiopian menus**
> Vegetarian, vegan, fasting, spicy, and gluten-free — visible at a glance.

**Support in your language**
> WhatsApp us in Amharic or English. A real person replies.

---

## 1.6 Live demo

**Eyebrow**

> Live demo

**Heading**

> See it the way your guests will.

**Body**

> Open the demo menu on your phone. It is the same template your guests will see: venue header, category chips, dish cards, prices in ETB, and sold-out states.

**Primary action**

> Open the demo menu → `/m/demo`

**Secondary action**

> Create your free menu

**Note**

> Demo venue: Selam Kitchen, a fictional restaurant used for testing.

**QR panel note**

> Scan to open the demo menu. The QR code encodes `https://maedmenu.vercel.app/m/demo`.

---

## 1.7 Pricing

**Eyebrow**

> Pricing

**Heading**

> Free during the pilot.

**Body**

> maed is free for every pilot restaurant from 7 December 2026 to 3 January 2027. Build your menu, publish it, and print your QR cards without paying anything.

**Included list**

- Your full menu — categories, dishes, prices, tags, and photos
- Live edits and sold-out toggles
- A6, SVG, and PNG QR downloads
- Amharic and English support on WhatsApp

**After-pilot note**

> After the pilot, we will tell you what comes next before the pilot ends. If we introduce a paid plan, you will get at least 14 days’ notice and choose whether to continue. You will never be charged without agreeing first.

**CTA**

> Create your free menu

**Microcopy**

> No card. No setup fee. No commission.

---

## 1.8 FAQ

**Eyebrow**

> FAQ

**Heading**

> Questions owners ask.

### Do my guests need to download an app?

> No. They open their phone camera, scan the QR code, and the menu opens in the browser. There is nothing to install.

### Can I change prices after I print the QR code?

> Yes. Change prices, descriptions, dish availability, or add a special at any time. The QR code points to your live menu, so the printed card never needs to change. Your link is permanent after your first publish.

### Do I need professional photos?

> No. maed is designed to look good without photos. If you have them, add one per dish; if not, the menu stays clean and readable.

### Can I write my menu in Amharic?

> Yes. Type in Amharic, Tigrinya, English, or any script. The font stack includes Noto Sans Ethiopic, so Ethiopic text stays readable at every size.

### What happens after the pilot?

> The pilot runs from 7 December 2026 to 3 January 2027 and is free. Before it ends, we will contact every owner with what comes next. If there is a paid plan, you will get at least 14 days’ notice and decide whether to continue. If you decide not to continue, you can delete your account; if you do not, we may unpublish your menu after the notice period.

### Can I unpublish or delete my menu?

> Yes. Unpublish in Settings to take your menu offline immediately; printed QR codes will show that the menu is unavailable. To remove everything permanently, delete your account in Settings → Danger zone. Deletion removes your venue, menu, photos, and public link, and it cannot be undone.

### Do you take orders or payments?

> No. maed is a menu. Guests browse it; your staff take orders and payments as usual.

### How much does printing cost?

> maed does not charge for the QR card. You download it and print it at any print shop, which may charge its own fee. A6 at 300dpi on thick matte paper works well.

### Who owns my menu and photos?

> You do. You give maed permission to host and display them while you use the service.

### What if I need help?

> Message us on WhatsApp — it is the fastest way. We reply in Amharic or English. Telegram and email are also available.

---

## 1.9 Final CTA

**Heading**

> Put your menu on the table tonight.

**Body**

> Create your free menu, publish it, and download your QR card. Your guests can scan it before the next service.

**Primary CTA**

> Create your free menu
>
> ነጻ ምናሌ ይፍጠሩ

**Secondary CTA**

> See a live menu

**Trust line**

> Your menu and photos stay yours. Unpublish or delete them anytime.

**Microcopy**

> Free during the pilot · No card · Amharic and English support

---

## 1.10 Footer

**Wordmark**

> maed ማዕድ

**Tagline**

> A better menu for Ethiopian restaurants.
>
> ምናሌዎ፣ በማዕድዎ ላይ።

**Product**
- How it works
- Features
- Live demo
- Pricing
- FAQ

**Account**
- Create your free menu
- Sign in

**Support**
- WhatsApp: +251 935 969 017
- Telegram: @segnigutema
- Email: segnigutema7@gmail.com

**Legal**
- Privacy Policy → `/privacy`
- Terms of Service → `/terms`

**Operator line**

> maed is operated by Segni Gutema, an individual based in Addis Ababa, Ethiopia.

**Support line**

> Support in Amharic and English.
>
> ድጋፍ በአማርኛ እና በእንግሊዝኛ።

**Copyright**

> © 2026 Segni Gutema. All rights reserved.

---

## 1.11 Metadata

**Title**

> maed — Digital menus for Ethiopian restaurants

**Description**

> A beautiful digital menu your guests scan in seconds. Update prices and sold-out dishes instantly. No app, no reprinting, no commission. Free during the pilot.

**Open Graph title**

> maed — Beautiful digital menus for Ethiopian restaurants

**Open Graph description**

> A live menu your guests scan in seconds. Free during the pilot, 7 December 2026 – 3 January 2027.

---

# 2. Signup and auth copy

**Checkbox label (required on signup only)**

> I agree to the Terms of Service and Privacy Policy.

- “Terms of Service” links to `/terms`.
- “Privacy Policy” links to `/privacy`.
- Both links open in a new tab with `rel="noopener"`.
- The checkbox sits above both Google and email sign-up and applies to both.
- Error if unchecked: **“Please agree to the terms to create an account.”**

**Sign-in helper (from #10, retained)**

> No password reset yet. If you’re locked out, message us on WhatsApp.

**Sign-in support link**

> Message us on WhatsApp

Links to `https://wa.me/251935969017` with a short prefilled message: `Hi maed — I need help signing in.`

---

# 3. Privacy Policy

**Route:** `/privacy`
**Last updated:** 7 December 2026
**Language:** English

---

## Privacy Policy

maed is a digital menu service for restaurants, operated by Segni Gutema, an individual based in Addis Ababa, Ethiopia. In this policy, “maed”, “we”, “us”, and “our” mean that operator. “You” means the restaurant owner or someone using maed on the owner’s behalf.

**Contact:** segnigutema7@gmail.com · WhatsApp +251 935 969 017 · Telegram @segnigutema.

### What this policy covers

This policy explains what we collect when you use maed at maedmenu.vercel.app, why we collect it, who we share it with, and the choices you have. It covers owner accounts and the public menus guests view.

It does not cover WhatsApp, Telegram, Google, or other services you use to reach us. Those services have their own privacy policies.

### What we collect

**Account details.** When you create an account, we collect your email address and the display name on your account. If you sign in with Google, we receive your name, email address, and profile photo from Google. We do not receive your Google password. If you use a password, we store a salted hash, never the password itself.

**Venue and menu content.** We store what you enter: restaurant name, public link name (slug), logo, cover image, address, phone, Instagram handle, categories, dish names, descriptions, prices, tags, availability, and dish photos. If you publish your menu, this content is public.

**Images.** Logos, cover images, and dish photos are stored by Vercel Blob and served from public URLs.

**Usage and analytics.** We use Vercel Analytics to count page views and QR scans. Vercel Analytics is cookieless and does not build an advertising profile. We also record four product events in our own database: signup, venue created, first publish, and QR download. These events may include your account ID, venue ID, the event type, the time, and UTM parameters from the link that brought you to maed. We do not use them for advertising.

**Error reports.** We use Sentry to catch errors. We configure it not to send your name, email, password, menu content, or IP address. We also scrub request bodies and query strings. An error report may include the page you were on, the error details, and your browser type.

**Cookies.** We use a session cookie to keep you signed in. This cookie is essential. We also use a first-party cookie called `maed_utm` for up to 30 days to remember which link brought you to maed, so we can measure the pilot. We do not use advertising cookies or cross-site trackers. Vercel Analytics does not set cookies.

**Server logs.** Our hosting provider keeps standard technical logs, which may include IP addresses and browser details, for security and troubleshooting.

**Messages.** If you contact us on WhatsApp, Telegram, or email, we receive what you send, including your phone number or email address and any attachments.

### What we do not collect

maed does not create accounts for guests. We do not collect guests’ names, emails, or payment details. We do not process orders or payments. We do not track guests across other websites. We do not sell personal data.

### Why we use it

- To create and secure your account and keep you signed in.
- To host, publish, and display your menu and QR code.
- To let you edit your menu and show sold-out states.
- To provide support and respond to your messages.
- To understand how the pilot is used and improve it.
- To keep the service secure, prevent abuse, and meet legal obligations.

We rely on our agreement with you to provide the service, and on our legitimate interest in running and improving a small pilot. Where the law requires consent, we ask for it.

### Who we share it with

We use service providers (“processors”) who handle data on our behalf:

- **Vercel** — hosting, image storage (Vercel Blob), and cookieless analytics. Data may be processed in the EU and the US.
- **Neon** — our Postgres database, hosted in the EU (Frankfurt).
- **Sentry** — error monitoring, configured without personal data.
- **Google** — only if you choose to sign in with Google. Google handles that sign-in under its own terms and privacy policy.

We do not sell data. We share it only as needed to run the service, when required by law, or to protect rights and safety. Our providers are bound by their own terms and data protection commitments.

### International transfers

Our providers may process data outside Ethiopia, including in the EU and the US. We choose providers that offer appropriate safeguards for personal data.

### How long we keep it

- **Account and menu data:** while your account exists. When you delete your account, we delete your venue, menu, categories, dishes, photos, and public link from active systems immediately.
- **Public menu:** until you unpublish or delete it.
- **Product events:** kept as anonymous product metrics. When you delete your account, we remove the account and venue identifiers from these events.
- **Error reports and server logs:** up to 30 days.
- **Backups:** deleted data may remain in encrypted provider backups for a short period before those backups expire.
- **Retired link names:** when you delete your account, we keep the public link name (slug) and the deletion date permanently. This is the only way to make sure a printed QR code never points to a different restaurant. It contains only the link name and the date.
- **Messages:** kept only as long as needed to help you.

### Your choices and rights

- **See and correct your data:** most of it is in your dashboard. You can edit venue details, menu content, and images at any time.
- **Unpublish:** take your menu offline from Settings. Printed QR codes will show an unavailable message.
- **Delete your account:** go to Settings → Danger zone → Delete account. You will re-authenticate and type `DELETE`. Deletion is immediate and irreversible. If you cannot sign in, email us and we will help after verifying that you own the account.
- **Object or ask questions:** contact us. You can also ask for a copy of the account data we hold. We aim to respond within 30 days.
- **Cookies:** you can block or clear cookies in your browser. Blocking the session cookie will prevent you from staying signed in. Blocking `maed_utm` does not affect your menu.

If you are in a region with additional data protection rights, including rights under Ethiopia’s Personal Data Protection Proclamation, we will honor those rights as applicable.

### Security

We use HTTPS, hashed passwords, access controls, and reputable providers. No system is completely secure. Please use a strong, unique password and keep your sign-in details private.

### Children

maed is for restaurant owners and is not directed at children under 16. We do not knowingly collect data from children.

### Changes

If we make a material change to this policy, we will update the date and tell owners by email, WhatsApp, or a dashboard notice before the change takes effect. The latest version will always be at maedmenu.vercel.app/privacy.

### Contact

Questions, requests, or complaints: segnigutema7@gmail.com, WhatsApp +251 935 969 017, or Telegram @segnigutema. We aim to reply within one working day.

---

# 4. Terms of Service

**Route:** `/terms`
**Last updated:** 7 December 2026
**Language:** English

---

## Terms of Service

### 1. Who we are and what these terms cover

maed is a digital menu service for restaurants, operated by Segni Gutema, an individual based in Addis Ababa, Ethiopia (“maed”, “we”, “us”, “our”). These terms are an agreement between you and maed. They cover your use of maed at maedmenu.vercel.app, including your owner account, the dashboard, the public menu, and the QR card downloads.

By creating an account, you agree to these terms and to our Privacy Policy. If you do not agree, do not create an account.

### 2. The service

maed lets a restaurant owner create a digital menu, publish it at a public link, and print a QR code that opens that menu. maed is a menu and information service only. It does not take orders, process payments, make reservations, or provide delivery. Prices, descriptions, tags, availability, and photos are set by the owner, not by maed.

### 3. Your account

You must be at least 18 years old, or the age of majority where you live, and authorized to act for the restaurant you register. Provide accurate account information, keep your sign-in details secure, and tell us promptly if you think someone else has access. One person should use one account. Do not share your account or sell access to it. You are responsible for activity under your account.

### 4. Your content

You keep ownership of everything you upload or enter — your venue details, menu text, prices, and images. You give maed a non-exclusive, worldwide, royalty-free license to host, store, copy, resize, compress, display, and distribute your content only as needed to run the service, including showing your public menu to anyone with the link or QR code. This license ends when you delete the content or your account, except for copies in backups and the retired link name described below.

You are responsible for your content. You confirm that:

- Your menu information is accurate, including prices, descriptions, availability, and tags.
- You have the right to use every image, logo, and text you upload.
- Your content does not infringe anyone’s rights, break the law, or mislead guests.
- Tags such as “vegetarian”, “vegan”, “fasting”, “spicy”, and “gluten-free” are your own declarations. maed does not verify ingredients or allergens. Guests with allergies should ask the restaurant directly.

### 5. Public link and QR code

When you publish, your menu becomes public at its link and the QR code starts working. Your link name is permanent after your first publish because printed QR codes point to it. You can edit your menu at any time. If you unpublish, the link and QR code show an unavailable message until you publish again. If you delete your account, we retire the link name permanently so a printed QR code can never point to a different restaurant. We do not guarantee that every printer, phone, or camera will scan a QR code perfectly.

### 6. Acceptable use

Do not use maed to:

- Break the law or infringe anyone’s rights.
- Upload malicious code, attempt to access other accounts or systems, or probe or overload our service.
- Scrape, copy, or resell the service or other owners’ content.
- Impersonate another restaurant or person.
- Publish deceptive, hateful, violent, or illegal content.
- Send spam or use the service to harass anyone.

We may suspend or remove content that breaks these rules, and we may suspend or close an account when needed to protect the service, our users, or the public.

### 7. Free pilot

maed is free for pilot restaurants from 7 December 2026 to 3 January 2027. The pilot is provided as-is and as-available. We may change features during the pilot. We may end the pilot or introduce a paid plan. If we do, we will give you at least 14 days’ notice by email, WhatsApp, or a dashboard notice. We will not charge you without your agreement. If you choose not to continue after the pilot, you can delete your account; if you do not, we may unpublish or delete your menu after the notice period.

### 8. Availability and changes

We do not guarantee uptime, speed, or uninterrupted access. The service depends on third-party providers, including Vercel and Neon, and may be unavailable during maintenance or outages. We may modify, suspend, or discontinue part of the service. We will try to give reasonable notice of significant changes.

### 9. Disclaimers

The service is provided “as is” and “as available” during the pilot. To the maximum extent permitted by law, we disclaim all warranties, express or implied, including fitness for a particular purpose, accuracy, and non-infringement. We do not warrant that the service will be error-free or that your menu will always be available. You are responsible for keeping a copy of your menu information and for the accuracy of what you publish.

### 10. Limitation of liability

To the maximum extent permitted by Ethiopian law, maed is not liable for indirect, incidental, special, consequential, or punitive damages, or for lost profits, lost revenue, lost data, or business interruption, even if we were told they were possible. Our total liability for all claims relating to the service is limited to the amount you paid us in the 12 months before the claim. During the free pilot, that amount is ETB 0.

Nothing in these terms limits liability that cannot be limited by law, including liability for fraud, willful misconduct, gross negligence, death, or personal injury.

### 11. Indemnity

You agree to indemnify and hold maed harmless from claims, losses, and costs (including reasonable legal fees) that arise from your content, your use of the service, or your breach of these terms, except to the extent caused by maed’s own negligence or misconduct.

### 12. Termination

You can stop using maed at any time and delete your account in Settings → Danger zone. We may suspend or terminate your access if you break these terms, if required by law, or if needed to protect the service or others. Where reasonable, we will tell you first. When your account ends, your public menu stops working. The provisions that by their nature should survive — including the content license for backups, liability limits, and governing law — will survive.

### 13. Changes to these terms

We may update these terms. If a change is material, we will update the date and notify owners by email, WhatsApp, or a dashboard notice at least 14 days before it takes effect. Continued use after the effective date means you accept the updated terms. If you do not agree, delete your account before the change takes effect.

### 14. Governing law and disputes

These terms are governed by the laws of the Federal Democratic Republic of Ethiopia. If we have a dispute, let us try to resolve it informally first by contacting us. If we cannot, the courts of Addis Ababa, Ethiopia, will have jurisdiction.

### 15. Contact

Segni Gutema, Addis Ababa, Ethiopia.
Email: segnigutema7@gmail.com
WhatsApp: +251 935 969 017
Telegram: @segnigutema

We aim to reply within one working day.

---

# 5. Implementation notes

- **Landing route:** `/` (`app/page.tsx`). **Legal routes:** `/privacy`, `/terms` (both in the reserved slug list; no slug conflict).
- **Links:** footer, signup checkbox, landing footer, and auth helper all use the contact block above. WhatsApp links use `https://wa.me/251935969017`; Telegram uses `https://t.me/segnigutema`; email uses `mailto:segnigutema7@gmail.com`.
- **Signup checkbox:** required for both Google and email sign-up; links open in a new tab; no checkbox on sign-in.
- **Cookies:** no consent banner. If `maed_utm` is removed or its lifetime changes, update the privacy policy in the same PR.
- **Funnel events:** remove `email` from the `signup_complete` payload before launch. The approved privacy policy states that product events are pseudonymous and that account identifiers are removed on deletion.
- **Sentry:** set `sendDefaultPii: false` and scrub request bodies/query strings in `beforeSend` so the policy stays true.
- **Retention:** configure log/error retention to 30 days where the provider allows it. If a provider retains longer, update the policy or the configuration.
- **Dates:** update the pricing, FAQ, and legal “last updated” dates after 3 January 2027; do not leave stale pilot dates on a live site.
- **Legal review:** this is plain-language template copy, not legal advice. Approved as final copy for #11; a short review by an Ethiopian lawyer before launch remains recommended.
- **Amharic:** the tagline and CTA sublabels are approved with this copy. The rest of the site stays English, with Amharic and English support.
- **Product UI strings:** #10 §11 remains the single source of truth for validation, empty states, publish/unpublish, QR, feedback, auth, and deletion copy. This document does not replace it.

---

# 6. Approval checklist

- [x] Hero headline, Amharic tagline, and CTA labels
- [x] Problem, how it works, features, live demo, pricing, FAQ, final CTA, footer
- [x] FAQ answers, including app-free access, instant price changes, no photos, Amharic content, and after-pilot
- [x] Privacy policy, including account data, venue/menu content, images, cookieless analytics, Sentry without PII, retention, self-serve deletion with email fallback, and processors (Vercel, Neon, Sentry, Google)
- [x] Terms, including operator identity, accuracy and image rights, hosting/display license, no ordering/payments, free as-is pilot, no uptime guarantee, pilot end with notice, acceptable use, liability limit, and deletion
- [x] Signup checkbox label and links
- [x] Contact details and Amharic/English support choice
- [x] Data decisions 5–7 (retention, funnel email, cookie banner)
