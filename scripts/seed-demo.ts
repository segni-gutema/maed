import "dotenv/config";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import {
  account,
  category,
  item,
  retiredSlug,
  session,
  user,
  venue,
  type ItemTagValue,
} from "../app/db/schema";

/** Fixed identities: the demo may never borrow a real owner's rows. */
const DEMO_USER_ID = "00000000-0000-4000-8000-000000000001";
const DEMO_VENUE_ID = "00000000-0000-4000-8000-000000000002";
const DEMO_EMAIL = "demo@maed.local";
const DEMO_SLUG = "demo";
const DEMO_NAME = "Selam Kitchen / ሰላም ኩሽና";

type DemoItem = {
  name: string;
  description: string;
  priceSantim: number;
  tags: ItemTagValue[];
  isAvailable?: boolean;
  photoUrl?: string;
};

/** Approved menu: #12 descriptions and pilot-runbook Appendix B prices/tags. */
const MENU: { name: string; items: DemoItem[] }[] = [
  {
    name: "Breakfast",
    items: [
      {
        name: "Firfir / ፍርፍር",
        description: "Torn injera sautéed in spiced berbere butter.",
        priceSantim: 18_000,
        tags: ["spicy", "vegetarian"],
      },
      {
        name: "Chechebsa / ጨጨብሳ",
        description: "Shredded flatbread with berbere and spiced butter.",
        priceSantim: 16_000,
        tags: ["spicy", "vegetarian"],
      },
      {
        name: "Omelette / ኦሜሌት",
        description: "Eggs with tomato, onion, and green chili.",
        priceSantim: 14_000,
        tags: ["spicy"],
      },
    ],
  },
  {
    name: "Mains",
    items: [
      {
        name: "Doro Wat / ዶሮ ወጥ",
        description:
          "Slow-simmered chicken in berbere sauce with a boiled egg, served with injera.",
        priceSantim: 42_000,
        tags: ["spicy"],
        photoUrl: "/demo/doro-wat.webp",
      },
      {
        name: "Kitfo / ክትፎ",
        description:
          "Minced beef with mitmita and clarified butter, served with injera.",
        priceSantim: 38_000,
        tags: ["spicy"],
        isAvailable: false,
      },
      {
        name: "Tibs / ጥብስ",
        description: "Pan-seared beef with onion, rosemary, and green chili.",
        priceSantim: 35_000,
        tags: ["spicy"],
        photoUrl: "/demo/tibs.webp",
      },
      {
        name: "Shiro Wat / ሽሮ ወጥ",
        description: "Ground chickpea stew with garlic and berbere.",
        priceSantim: 18_000,
        tags: ["vegetarian", "vegan", "fasting"],
      },
    ],
  },
  {
    name: "Vegetarian",
    items: [
      {
        name: "Misir Wat / ምስር ወጥ",
        description: "Red lentils simmered in berbere and onion.",
        priceSantim: 17_000,
        tags: ["vegetarian", "vegan", "fasting", "spicy"],
        photoUrl: "/demo/misir-wat.webp",
      },
      {
        name: "Gomen / ጎመን",
        description: "Collard greens cooked with garlic and ginger.",
        priceSantim: 16_000,
        tags: ["vegetarian", "vegan", "fasting", "gluten_free"],
      },
      {
        name: "Beyaynetu / በያይነቱ",
        description: "A sampler of fasting stews and salads with injera.",
        priceSantim: 30_000,
        tags: ["vegetarian", "vegan", "fasting"],
      },
      {
        name: "Avocado Salad / አቮካዶ ሰላጣ",
        description: "Avocado, tomato, onion, and lime.",
        priceSantim: 12_000,
        tags: ["vegan", "fasting", "gluten_free"],
      },
    ],
  },
  {
    name: "Drinks",
    items: [
      {
        name: "Buna / ቡና",
        description: "Ethiopian coffee, roasted and brewed to order.",
        priceSantim: 4_000,
        tags: ["vegan", "gluten_free"],
        photoUrl: "/demo/buna.webp",
      },
      {
        name: "Avocado Juice / አቮካዶ ጭማቂ",
        description: "Fresh avocado blended with lime.",
        priceSantim: 9_000,
        tags: ["vegan", "gluten_free"],
      },
      {
        name: "Ambo / አምቦ",
        description: "Sparkling mineral water.",
        priceSantim: 3_000,
        tags: ["vegan", "gluten_free"],
      },
    ],
  },
];

function abortOnConflict(message: string): never {
  throw new Error(`Demo seed conflict: ${message}`);
}

async function main(): Promise<void> {
  const connectionString =
    process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error(
      "Set DATABASE_URL_UNPOOLED (or DATABASE_URL) before running the demo seed",
    );
  }

  const pool = new Pool({
    connectionString,
    max: 1,
    idleTimeoutMillis: 5_000,
    connectionTimeoutMillis: 10_000,
  });
  const db = drizzle({ client: pool });

  try {
    await db.transaction(async (tx) => {
      const [venueBySlug] = await tx
        .select()
        .from(venue)
        .where(eq(venue.slug, DEMO_SLUG))
        .limit(1);

      if (
        venueBySlug &&
        (venueBySlug.id !== DEMO_VENUE_ID ||
          venueBySlug.ownerId !== DEMO_USER_ID)
      ) {
        abortOnConflict(`slug "${DEMO_SLUG}" belongs to another venue or owner`);
      }

      // A retired slug stays reserved forever, even when no venue claims it.
      const [retired] = await tx
        .select()
        .from(retiredSlug)
        .where(eq(retiredSlug.slug, DEMO_SLUG))
        .limit(1);

      if (retired) {
        abortOnConflict(`slug "${DEMO_SLUG}" is retired`);
      }

      const [venueById] = await tx
        .select()
        .from(venue)
        .where(eq(venue.id, DEMO_VENUE_ID))
        .limit(1);

      if (
        venueById &&
        (venueById.slug !== DEMO_SLUG || venueById.ownerId !== DEMO_USER_ID)
      ) {
        abortOnConflict("the demo venue id belongs to another slug or owner");
      }

      const [userByEmail] = await tx
        .select()
        .from(user)
        .where(eq(user.email, DEMO_EMAIL))
        .limit(1);

      if (userByEmail && userByEmail.id !== DEMO_USER_ID) {
        abortOnConflict(`email "${DEMO_EMAIL}" belongs to another user`);
      }

      const [userById] = await tx
        .select()
        .from(user)
        .where(eq(user.id, DEMO_USER_ID))
        .limit(1);

      if (userById && userById.email !== DEMO_EMAIL) {
        abortOnConflict("the demo user id belongs to another email");
      }

      const now = new Date();

      await tx
        .insert(user)
        .values({
          id: DEMO_USER_ID,
          name: "Selam Kitchen (demo)",
          email: DEMO_EMAIL,
          emailVerified: false,
        })
        .onConflictDoNothing({ target: user.id });

      // A demo credential or session would let someone sign in as the demo.
      await tx.delete(account).where(eq(account.userId, DEMO_USER_ID));
      await tx.delete(session).where(eq(session.userId, DEMO_USER_ID));

      // first_published_at stays untouched on reruns: the DB enforces its
      // immutability and it records the original first publish.
      const publishedVenue = {
        ownerId: DEMO_USER_ID,
        name: DEMO_NAME,
        slug: DEMO_SLUG,
        publishedAt: now,
        address: null,
        phone: null,
        instagram: null,
        logoUrl: null,
        coverUrl: null,
        updatedAt: now,
      };

      await tx
        .insert(venue)
        .values({
          id: DEMO_VENUE_ID,
          ...publishedVenue,
          firstPublishedAt: now,
        })
        .onConflictDoUpdate({
          target: venue.id,
          set: {
            ...publishedVenue,
            // Idempotent reruns bump only updated_at: preserve publish times.
            publishedAt: sql`coalesce(${venue.publishedAt}, ${now})`,
            // Backfill a legacy null without moving an already-set value;
            // the database trigger forbids changing a non-null timestamp.
            firstPublishedAt: sql`coalesce(${venue.firstPublishedAt}, ${now})`,
          },
        });

      // Cascade removes the previous items; the replacement rows are the
      // single known content, so reruns cannot duplicate or keep stale data.
      await tx
        .delete(category)
        .where(eq(category.venueId, DEMO_VENUE_ID));

      for (const [categoryIndex, categoryEntry] of MENU.entries()) {
        const [insertedCategory] = await tx
          .insert(category)
          .values({
            venueId: DEMO_VENUE_ID,
            name: categoryEntry.name,
            sortOrder: categoryIndex,
          })
          .returning({ id: category.id });

        for (const [itemIndex, menuItem] of categoryEntry.items.entries()) {
          await tx.insert(item).values({
            categoryId: insertedCategory!.id,
            name: menuItem.name,
            description: menuItem.description,
            priceSantim: menuItem.priceSantim,
            tags: menuItem.tags,
            isAvailable: menuItem.isAvailable ?? true,
            photoUrl: menuItem.photoUrl ?? null,
            sortOrder: itemIndex,
          });
        }
      }
    });

    console.log(
      `Demo seed complete: ${MENU.length} categories, ` +
        `${MENU.reduce((total, categoryEntry) => total + categoryEntry.items.length, 0)} items at /m/${DEMO_SLUG}.`,
    );
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
