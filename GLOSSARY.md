# maed

maed is an Ethiopia-first QR menu for independent restaurants. One owner has one venue; the venue is the menu; guests reach the public menu by scanning a QR code.

## Language

### People and access

**Owner**:
The restaurant operator who signs in to manage one venue.
_Avoid_: User, customer, admin.

**Guest**:
A person browsing a public menu, usually after scanning a QR code.
_Avoid_: Diner, customer, end user. The approved publish and unpublish copy uses "Diners" in two fixed strings; keep that copy as approved and do not introduce new "diner" usage.

**Operator**:
The person running the maed pilot and supporting owners.
_Avoid_: Admin, owner.

**User**:
The authentication identity behind an owner. Use only when discussing auth or data records, never for the restaurant owner in product language.
_Avoid_: Owner, account.

**Account**:
The sign-in credentials attached to a user, either email/password or Google. Use only for authentication, never for the venue.
_Avoid_: Venue, owner.

### Venue and menu

**Venue**:
The maed record for one restaurant. It owns the menu, branding, publish state, and public link. One owner has one venue in v1.
_Avoid_: Restaurant (use only for the real-world business in marketing and onboarding copy), store, location.

**Menu**:
The collection of categories and items belonging to a venue. The venue is the menu; there is no separate menu entity.
_Avoid_: Menu record, menu table, menu document.

**Category**:
A named group of items within a venue.
_Avoid_: Section, group.

**Item**:
A sellable entry on the menu. It carries the name, description, price, photo, tags, and availability.
_Avoid_: Dish (except in approved owner-facing copy, where "dish" is the label for an item), product, SKU.

**Tag**:
One of five fixed dietary labels on an item: Vegetarian, Vegan, Fasting, Spicy, Gluten-free.
_Avoid_: Label, badge, dietary flag.

**Price**:
An item's amount in ETB, displayed without unnecessary trailing zeros.
_Avoid_: Cost, amount.

**Santim**:
One hundredth of an ETB.
_Avoid_: Cent.

**Availability**:
Whether an item is currently offered. An item with availability off is displayed as **Sold out** and stays visible on the public menu.
_Avoid_: Unavailable (for items), out of stock.

**Sold out**:
The guest-facing state of an item whose availability is off.
_Avoid_: Unavailable, out of stock.

**Sort order**:
The display position of categories within a venue and items within a category. V1 is append-only; there is no reorder UI.
_Avoid_: Rank, position, order index.

**Logo**:
The square venue image.
_Avoid_: Avatar.

**Cover**:
The wide venue image.
_Avoid_: Banner.

**Item photo**:
The one optional image on an item.
_Avoid_: Thumbnail, dish image.

**Updated timestamp**:
The venue's single public "Updated" time, bumped by any venue, category, item, tag, or photo change.
_Avoid_: Last modified, menu timestamp.

### Publishing and public access

**Publish**:
Make a venue's public menu visible to guests. Publishing requires at least one item.
_Avoid_: Go live, launch.

**First publish**:
The one-time publish that locks the slug and starts the QR code working.
_Avoid_: Initial launch.

**Unpublish**:
Take a venue's public menu out of public view. The slug stays locked and the first-publish history is kept.
_Avoid_: Take down, hide, go offline.

**Republish**:
Publish again after unpublishing. It does not show the permanent-link warning and does not record a funnel event.
_Avoid_: Relaunch.

**Published**:
A venue whose public menu is visible.
_Avoid_: Live (except as approved status copy), online.

**Unpublished**:
A venue whose public menu is not visible. Its public menu returns 404 with a branded page that does not show the venue name.
_Avoid_: Offline (reserve for network connectivity), hidden. The approved unavailable-page copy says "taken its menu offline" and "This menu isn't available right now"; keep that copy as approved.

**Published but empty**:
A published venue with no categories or items. The public menu remains published with the "still being prepared" state.

**Slug**:
The unique, URL-safe segment in `/m/<slug>`. The UI labels it "Menu link"; approved error copy says "link name".
_Avoid_: Link name, handle, username.

**Public link**:
The full guest-facing URL `https://maedmenu.vercel.app/m/<slug>`.
_Avoid_: Menu link (except in approved copy, which uses "menu link" when copying the full URL), public URL, URL, address.

**Reserved slug**:
A slug that collides with a route or operational path and is rejected.
_Avoid_: Blocked name.

**Retired slug**:
A slug permanently reserved after its venue is deleted. It can never be reused and resolves as unknown.
_Avoid_: Deleted slug, old link.

**Unknown slug**:
A slug with no venue and no retirement record. The public menu returns the branded 404.

**Preview**:
The owner-facing view of the exact public menu, including an unpublished venue.
_Avoid_: Draft, test page.

**Public menu**:
The guest-facing page at `/m/<slug>`.
_Avoid_: Menu page, public page.

### QR and print

**QR code**:
The scannable code that opens the public menu.
_Avoid_: Barcode.

**QR card**:
The printable A6 card containing the QR code, venue name or logo, "Scan for menu", and the short public link.
_Avoid_: Print card, table tent.

**A6 card**:
The default QR card size.
_Avoid_: Print card.

**QR download**:
One of the three downloadable formats: A6 card, SVG, or PNG.
_Avoid_: QR export.

### Operations

**Pilot**:
The free launch period from 7 December 2026 to 3 January 2027.
_Avoid_: Beta, trial.

**Pilot venue**:
The owner's real restaurant during the pilot.
_Avoid_: Real venue.

**Demo venue**:
The fictional Selam Kitchen / ሰላም ኩሽና at `/m/demo`, excluded from pilot metrics and never used for real owner data.
_Avoid_: Demo restaurant, sample venue.

**Funnel event**:
One of exactly four server-recorded pilot milestones: `signup_complete`, `venue_created`, `first_publish`, and `qr_download`. Page views and QR scans are not funnel events; they live in Vercel Analytics.
_Avoid_: Analytics event, conversion event.

**UTM attribution**:
The first-party cookie that stores campaign parameters for 30 days and attaches them to funnel events.
_Avoid_: Referral tracking.

**Account deletion**:
The irreversible self-serve deletion of an owner's account, venue, menu, photos, and public link. The slug is retired at the same time.
_Avoid_: Delete venue, close account.

**Deleted venue**:
A venue removed by account deletion. Its slug is retired, so its public menu resolves as unknown.
_Avoid_: Removed venue, old venue.

### Surfaces

**Landing page**:
The public marketing page at `/`.
_Avoid_: Home page (that is the dashboard Home tab).

**Dashboard**:
The signed-in owner app with Home, Menu, QR, and Settings tabs.
_Avoid_: Admin, console.

**Home tab**:
The dashboard status surface with the draft checklist or published status.
_Avoid_: Hub.

**Menu tab**:
The dashboard surface for categories and items.
_Avoid_: Menu editor.

**QR tab**:
The dashboard surface for the QR card and downloads.
_Avoid_: QR page.

**Settings tab**:
The dashboard surface for venue details, password, and danger zone.
_Avoid_: Account settings.

**Onboarding**:
The three-step first-run flow. Only step 1 gates; steps 2 and 3 are optional.
_Avoid_: Wizard, setup flow.

**Danger zone**:
The destructive-actions section of Settings for unpublish and account deletion.
_Avoid_: Destructive settings.
