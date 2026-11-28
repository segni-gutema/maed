export default function Privacy() {
  return (
    <div className="flex flex-1 flex-col bg-paper text-coffee">
      <div className="flex-1 container-narrow mx-auto px-6 py-16">
        <article className="prose-ish max-w-2xl">
          <h1 className="font-display text-3xl font-bold tracking-tight mb-6">
            Privacy Policy
          </h1>
          <p className="text-sm text-coffee-light mb-6">
            Last updated: 7 December 2026 &nbsp;·&nbsp; English
          </p>

          <p>
            maed is a digital menu service for restaurants, operated by Segni
            Gutema, an individual based in Addis Ababa, Ethiopia. In this
            policy, “maed”, “we”, “us”, and “our” mean that operator. “You”
            means the restaurant owner or someone using maed on the owner’s
            behalf.
          </p>
          <p className="mt-4">
            <strong>Contact:</strong> segnigutema7@gmail.com · WhatsApp
            +251 935 969 017 · Telegram @segnigutema.
          </p>

          <h2 className="mt-10 mb-3 font-semibold text-coffee">What this policy covers</h2>
          <p>
            This policy explains what we collect when you use maed at
            maedmenu.vercel.app, why we collect it, who we share it with, and
            the choices you have. It covers owner accounts and the public menus
            guests view.
          </p>
          <p>
            It does not cover WhatsApp, Telegram, Google, or other services you
            use to reach us. Those services have their own privacy policies.
          </p>

          <h2 className="mt-8 mb-3 font-semibold text-coffee">What we collect</h2>
          <p>
            <strong>Account details.</strong> When you create an account, we
            collect your email address and the display name on your account. If
            you sign in with Google, we receive your name, email address, and
            profile photo from Google. We do not receive your Google password.
            If you use a password, we store a salted hash, never the password
            itself.
          </p>
          <p>
            <strong>Venue and menu content.</strong> We store what you enter:
            restaurant name, public link name (slug), logo, cover image,
            address, phone, Instagram handle, categories, dish names,
            descriptions, prices, tags, availability, and dish photos. If you
            publish your menu, this content is public.
          </p>
          <p>
            <strong>Images.</strong> Logos, cover images, and dish photos are
            stored by Vercel Blob and served from public URLs.
          </p>
          <p>
            <strong>Usage and analytics.</strong> We use Vercel Analytics to
            count page views and QR scans. Vercel Analytics is cookieless and
            does not build an advertising profile. We also record four product
            events in our own database: signup, venue created, first publish,
            and QR download. These events may include your account ID, venue
            ID, the event type, the time, and UTM parameters from the link that
            brought you to maed. We do not use them for advertising.
          </p>
          <p>
            <strong>Error reports.</strong> We use Sentry to catch errors. We
            configure it not to send your name, email, password, menu content,
            or IP address. We also scrub request bodies and query strings. An
            error report may include the page you were on, the error details,
            and your browser type.
          </p>
          <p>
            <strong>Cookies.</strong> We use a session cookie to keep you
            signed in. This cookie is essential. We also use a first-party
            cookie called <code>maed_utm</code> for up to 30 days to remember
            which link brought you to maed, so we can measure the pilot. We do
            not use advertising cookies or cross-site trackers. Vercel
            Analytics does not set cookies.
          </p>
          <p>
            <strong>Server logs.</strong> Our hosting provider keeps standard
            technical logs, which may include IP addresses and browser details,
            for security and troubleshooting.
          </p>
          <p>
            <strong>Messages.</strong> If you contact us on WhatsApp, Telegram,
            or email, we receive what you send, including your phone number or
            email address and any attachments.
          </p>

          <h2 className="mt-8 mb-3 font-semibold text-coffee">What we do not collect</h2>
          <p>
            maed does not create accounts for guests. We do not collect
            guests’ names, emails, or payment details. We do not process orders
            or payments. We do not track guests across other websites. We do
            not sell personal data.
          </p>

          <h2 className="mt-8 mb-3 font-semibold text-coffee">Why we use it</h2>
          <ul className="list-disc pl-6 mt-2 space-y-1 text-coffee-light">
            <li>To create and secure your account and keep you signed in.</li>
            <li>
              To host, publish, and display your menu and QR code.
            </li>
            <li>To let you edit your menu and show sold-out states.</li>
            <li>To provide support and respond to your messages.</li>
            <li>To understand how the pilot is used and improve it.</li>
            <li>
              To keep the service secure, prevent abuse, and meet legal
              obligations.
            </li>
          </ul>
          <p className="mt-3">
            We rely on our agreement with you to provide the service, and on
            our legitimate interest in running and improving a small pilot.
            Where the law requires consent, we ask for it.
          </p>

          <h2 className="mt-8 mb-3 font-semibold text-coffee">Who we share it with</h2>
          <p>
            We use service providers (“processors”) who handle data on our
            behalf:
          </p>
          <ul className="list-disc pl-6 mt-2 space-y-1 text-coffee-light">
            <li>
              <strong>Vercel</strong> — hosting, image storage (Vercel Blob),
              and cookieless analytics. Data may be processed in the EU and the
              US.
            </li>
            <li>
              <strong>Neon</strong> — our Postgres database, hosted in the EU
              (Frankfurt).
            </li>
            <li>
              <strong>Sentry</strong> — error monitoring, configured without
              personal data.
            </li>
            <li>
              <strong>Google</strong> — only if you choose to sign in with
              Google. Google handles that sign-in under its own terms and
              privacy policy.
            </li>
          </ul>
          <p className="mt-3">
            We do not sell data. We share it only as needed to run the service,
            when required by law, or to protect rights and safety. Our
            providers are bound by their own terms and data protection
            commitments.
          </p>

          <h2 className="mt-8 mb-3 font-semibold text-coffee">International transfers</h2>
          <p>
            Our providers may process data outside Ethiopia, including in the
            EU and the US. We choose providers that offer appropriate
            safeguards for personal data.
          </p>

          <h2 className="mt-8 mb-3 font-semibold text-coffee">How long we keep it</h2>
          <ul className="list-disc pl-6 mt-2 space-y-1 text-coffee-light">
            <li>
              <strong>Account and menu data:</strong> while your account
              exists. When you delete your account, we delete your venue, menu,
              categories, dishes, photos, and public link from active systems
              immediately.
            </li>
            <li>
              <strong>Public menu:</strong> until you unpublish or delete it.
            </li>
            <li>
              <strong>Product events:</strong> kept as anonymous product
              metrics. When you delete your account, we remove the account and
              venue identifiers from these events.
            </li>
            <li>
              <strong>Error reports and server logs:</strong> up to 30 days.
            </li>
            <li>
              <strong>Backups:</strong> deleted data may remain in encrypted
              provider backups for a short period before those backups expire.
            </li>
            <li>
              <strong>Retired link names:</strong> when you delete your
              account, we keep the public link name (slug) and the deletion
              date permanently. This is the only way to make sure a printed QR
              code never points to a different restaurant. It contains only the
              link name and the date.
            </li>
            <li>
              <strong>Messages:</strong> kept only as long as needed to help
              you.
            </li>
          </ul>

          <h2 className="mt-8 mb-3 font-semibold text-coffee">Your choices and rights</h2>
          <ul className="list-disc pl-6 mt-2 space-y-1 text-coffee-light">
            <li>
              <strong>See and correct your data:</strong> most of it is in
              your dashboard. You can edit venue details, menu content, and
              images at any time.
            </li>
            <li>
              <strong>Unpublish:</strong> take your menu offline from
              Settings. Printed QR codes will show an unavailable message.
            </li>
            <li>
              <strong>Delete your account:</strong> go to Settings → Danger
              zone → Delete account. You will re-authenticate and type
              `DELETE`. Deletion is immediate and irreversible. If you cannot
              sign in, email us and we will help after verifying that you own
              the account.
            </li>
            <li>
              <strong>Object or ask questions:</strong> contact us. You can
              also ask for a copy of the account data we hold. We aim to
              respond within 30 days.
            </li>
            <li>
              <strong>Cookies:</strong> you can block or clear cookies in your
              browser. Blocking the session cookie will prevent you from
              staying signed in. Blocking `maed_utm` does not affect your
              menu.
            </li>
          </ul>
          <p className="mt-3">
            If you are in a region with additional data protection rights,
            including rights under Ethiopia’s Personal Data Protection
            Proclamation, we will honor those rights as applicable.
          </p>

          <h2 className="mt-8 mb-3 font-semibold text-coffee">Security</h2>
          <p>
            We use HTTPS, hashed passwords, access controls, and reputable
            providers. No system is completely secure. Please use a strong,
            unique password and keep your sign-in details private.
          </p>

          <h2 className="mt-8 mb-3 font-semibold text-coffee">Children</h2>
          <p>
            maed is for restaurant owners and is not directed at children under
            16. We do not knowingly collect data from children.
          </p>

          <h2 className="mt-8 mb-3 font-semibold text-coffee">Changes</h2>
          <p>
            If we make a material change to this policy, we will update the
            date and tell owners by email, WhatsApp, or a dashboard notice
            before the change takes effect. The latest version will always be
            at maedmenu.vercel.app/privacy.
          </p>

          <h2 className="mt-8 mb-3 font-semibold text-coffee">Contact</h2>
          <p>
            Questions, requests, or complaints: segnigutema7@gmail.com,
            WhatsApp +251 935 969 017, or Telegram @segnigutema. We aim to
            reply within one working day.
          </p>
        </article>
      </div>
    </div>
  );
}
