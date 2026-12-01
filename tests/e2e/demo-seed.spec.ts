import { spawnSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import {
  getFunnelEvents,
  getVenueBySlug,
  query,
  resetDatabase,
} from "../helpers/db";
import { testDatabaseUrl } from "../helpers/env";
import { createOwner } from "../helpers/owner";

const DEMO_EMAIL = "demo@maed.local";
const CATEGORY_NAMES = ["Breakfast", "Mains", "Vegetarian", "Drinks"];
const ITEM_NAMES = [
  "Firfir / ፍርፍር",
  "Chechebsa / ጨጨብሳ",
  "Omelette / ኦሜሌት",
  "Doro Wat / ዶሮ ወጥ",
  "Kitfo / ክትፎ",
  "Tibs / ጥብስ",
  "Shiro Wat / ሽሮ ወጥ",
  "Misir Wat / ምስር ወጥ",
  "Gomen / ጎመን",
  "Beyaynetu / በያይነቱ",
  "Avocado Salad / አቮካዶ ሰላጣ",
  "Buna / ቡና",
  "Avocado Juice / አቮካዶ ጭማቂ",
  "Ambo / አምቦ",
];
const EXPECTED_TAGS = [
  "Vegetarian",
  "Vegan",
  "Fasting",
  "Spicy",
  "Gluten-free",
];

type MenuRow = {
  category: string;
  name: string;
  description: string | null;
  price_santim: number;
  tags: string[];
  is_available: boolean;
  photo_url: string | null;
};

function seedDemo() {
  const url = testDatabaseUrl();

  return spawnSync("pnpm", ["db:seed:demo"], {
    env: { ...process.env, DATABASE_URL: url, DATABASE_URL_UNPOOLED: url },
    encoding: "utf8",
  });
}

async function readDemoMenu(venueId: string): Promise<MenuRow[]> {
  const rows = await query<Omit<MenuRow, "tags"> & { tags: string }>(
    `select c.name as category, i.name, i.description, i.price_santim,
            array_to_string(i.tags, ',') as tags, i.is_available, i.photo_url
       from "item" i
       join "category" c on c.id = i.category_id
      where c.venue_id = $1
      order by c.sort_order, i.sort_order`,
    [venueId],
  );

  return rows.map((row) => ({
    ...row,
    tags: row.tags.split(",").filter(Boolean),
  }));
}

async function countRows(table: "category" | "item"): Promise<number> {
  const rows = await query<{ count: string }>(
    `select count(*)::text as count from "${table}"`,
  );

  return Number(rows[0]?.count ?? 0);
}

test.beforeEach(async () => {
  await resetDatabase();
});

test("a fresh seed publishes the demo venue and renders its menu", async ({
  page,
  request,
}) => {
  const result = seedDemo();
  expect(result.status, result.stderr).toBe(0);

  const venue = await getVenueBySlug("demo");
  expect(venue).not.toBeNull();
  expect(venue?.name).toBe("Selam Kitchen / ሰላም ኩሽና");
  expect(venue?.published_at).not.toBeNull();
  expect(venue?.first_published_at).not.toBeNull();

  const [details] = await query<{
    address: string | null;
    phone: string | null;
    instagram: string | null;
    logo_url: string | null;
    cover_url: string | null;
  }>(
    `select address, phone, instagram, logo_url, cover_url
       from "venue" where id = $1`,
    [venue!.id],
  );
  expect(details).toMatchObject({
    address: null,
    phone: null,
    instagram: null,
    logo_url: null,
    cover_url: null,
  });

  const users = await query<{ id: string; email: string }>(
    `select id, email from "user" where email = $1`,
    [DEMO_EMAIL],
  );
  expect(users).toHaveLength(1);
  expect(users[0]?.id).toBe(venue?.owner_id);

  const accounts = await query(
    `select id from "account" where user_id = $1`,
    [users[0]!.id],
  );
  const sessions = await query(
    `select id from "session" where user_id = $1`,
    [users[0]!.id],
  );
  expect(accounts).toHaveLength(0);
  expect(sessions).toHaveLength(0);

  const categories = await query<{ name: string }>(
    `select name from "category" where venue_id = $1 order by sort_order`,
    [venue!.id],
  );
  expect(categories.map((row) => row.name)).toEqual(CATEGORY_NAMES);

  const menu = await readDemoMenu(venue!.id);
  expect(menu.map((row) => row.name)).toEqual(ITEM_NAMES);
  expect(menu.map((row) => row.category)).toEqual([
    ...Array(3).fill("Breakfast"),
    ...Array(4).fill("Mains"),
    ...Array(4).fill("Vegetarian"),
    ...Array(3).fill("Drinks"),
  ]);
  expect(new Set(menu.flatMap((row) => row.tags))).toEqual(
    new Set(["vegetarian", "vegan", "fasting", "spicy", "gluten_free"]),
  );
  expect(
    menu.find((row) => row.name === "Kitfo / ክትፎ")?.is_available,
  ).toBe(false);
  expect(
    menu.filter((row) => row.is_available).map((row) => row.name),
  ).toHaveLength(13);
  expect(menu.find((row) => row.name === "Firfir / ፍርፍር")).toMatchObject({
    description: "Torn injera sautéed in spiced berbere butter.",
    price_santim: 18_000,
  });
  expect(menu.find((row) => row.name === "Ambo / አምቦ")?.price_santim).toBe(
    3_000,
  );
  expect(menu.filter((row) => row.photo_url?.startsWith("/demo/"))).toHaveLength(
    4,
  );
  expect(await getFunnelEvents()).toEqual([]);

  const response = await page.goto("/m/demo");
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Selam Kitchen / ሰላም ኩሽና",
  );
  for (const name of CATEGORY_NAMES) {
    await expect(page.getByRole("heading", { name })).toBeVisible();
  }
  await expect(page.getByRole("heading", { level: 3 })).toHaveCount(14);
  for (const tag of EXPECTED_TAGS) {
    await expect(page.getByText(tag, { exact: true }).first()).toBeVisible();
  }
  await expect(page.getByText("Sold out")).toBeVisible();
  await expect(page.getByText("ETB 180", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Powered by maed")).toBeVisible();

  for (const name of [
    "Doro Wat / ዶሮ ወጥ",
    "Tibs / ጥብስ",
    "Misir Wat / ምስር ወጥ",
    "Buna / ቡና",
  ]) {
    await expect(page.getByRole("img", { name })).toHaveAttribute(
      "srcset",
      /%2Fdemo%2F.*\.webp/,
    );
  }

  const photo = await request.get("/demo/doro-wat.webp");
  expect(photo.status()).toBe(200);
  expect(photo.headers()["content-type"]).toContain("image/webp");

  const signIn = await request.post("/api/auth/sign-in/email", {
    data: { email: DEMO_EMAIL, password: "not-a-password" },
  });
  expect(signIn.status()).toBe(401);
  expect(await signIn.json()).toMatchObject({
    code: "INVALID_EMAIL_OR_PASSWORD",
  });
  expect(await getFunnelEvents()).toEqual([]);
});

test(
  "rerunning the seed resets the menu and the visible page",
  async ({ page }) => {
    expect(seedDemo().status, "initial seed failed").toBe(0);
    const before = await getVenueBySlug("demo");

    await query(`update "item" set name = $1 where name = $2`, [
      "Tampered Kitfo",
      "Kitfo / ክትፎ",
    ]);
    await query(
      `insert into "category" (venue_id, name, sort_order)
       values ($1, $2, $3)`,
      [before!.id, "Extra category", 99],
    );

    await page.goto("/m/demo");
    await expect(page.getByText("Tampered Kitfo")).toBeVisible();

    const result = seedDemo();
    expect(result.status, result.stderr).toBe(0);

    const after = await getVenueBySlug("demo");
    expect(after?.id).toBe(before?.id);
    expect(after?.updated_at.getTime()).toBeGreaterThan(
      before!.updated_at.getTime(),
    );
    expect(after?.published_at?.getTime()).toBe(before?.published_at?.getTime());
    expect(after?.first_published_at?.getTime()).toBe(
      before?.first_published_at?.getTime(),
    );
    expect(await countRows("category")).toBe(4);
    expect(await countRows("item")).toBe(14);
    expect((await readDemoMenu(after!.id)).map((row) => row.name)).toEqual(
      ITEM_NAMES,
    );

    await page.goto("/m/demo");
    await expect(page.getByText("Tampered Kitfo")).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Kitfo / ክትፎ" })).toBeVisible();
    expect(await getFunnelEvents()).toEqual([]);
  },
);

test("the seed aborts when the demo venue has another owner", async () => {
  expect(seedDemo().status, "initial seed failed").toBe(0);
  const owner = await createOwner();
  const before = await getVenueBySlug("demo");

  await query(`update "venue" set owner_id = $1 where id = $2`, [
    owner.id,
    before!.id,
  ]);
  await query(`update "item" set name = $1 where name = $2`, [
    "Tampered Kitfo",
    "Kitfo / ክትፎ",
  ]);

  const result = seedDemo();
  expect(result.status).not.toBe(0);
  expect(result.stderr).toContain("conflict");

  const after = await getVenueBySlug("demo");
  expect(after?.owner_id).toBe(owner.id);
  expect(await countRows("category")).toBe(4);
  expect(await countRows("item")).toBe(14);
  expect(
    (await readDemoMenu(after!.id)).some(
      (row) => row.name === "Tampered Kitfo",
    ),
  ).toBe(true);
});

test("the seed aborts when the demo email belongs to another user", async () => {
  expect(seedDemo().status, "initial seed failed").toBe(0);
  const before = await getVenueBySlug("demo");
  const movedEmail = "moved-demo@maed.local";

  await query(`update "user" set email = $1 where id = $2`, [
    movedEmail,
    before!.owner_id,
  ]);
  const intruder = await createOwner({ email: DEMO_EMAIL });

  const result = seedDemo();
  expect(result.status).not.toBe(0);
  expect(result.stderr).toContain("conflict");

  const demoUser = await query<{ email: string }>(
    `select email from "user" where id = $1`,
    [before!.owner_id],
  );
  expect(demoUser[0]?.email).toBe(movedEmail);
  expect(intruder.email).toBe(DEMO_EMAIL);
  expect(await getVenueBySlug("demo")).toMatchObject({ id: before!.id });
});

test("the seed backfills a missing first_published_at", async () => {
  expect(seedDemo().status, "initial seed failed").toBe(0);
  const before = await getVenueBySlug("demo");

  await query(`delete from "venue" where id = $1`, [before!.id]);
  await query(
    `insert into "venue" (id, owner_id, name, slug, published_at, updated_at)
     values ($1, $2, $3, $4, now(), now())`,
    [before!.id, before!.owner_id, before!.name, before!.slug],
  );

  const result = seedDemo();
  expect(result.status, result.stderr).toBe(0);

  const after = await getVenueBySlug("demo");
  expect(after?.published_at).not.toBeNull();
  expect(after?.first_published_at).not.toBeNull();
  expect(await countRows("category")).toBe(4);
  expect(await countRows("item")).toBe(14);
});

test("the seed aborts when the demo slug is retired", async () => {
  expect(seedDemo().status, "initial seed failed").toBe(0);
  const before = await getVenueBySlug("demo");

  await query(`delete from "venue" where id = $1`, [before!.id]);
  await query(`insert into "retired_slug" (slug) values ($1)`, [before!.slug]);

  const result = seedDemo();
  expect(result.status).not.toBe(0);
  expect(result.stderr).toContain("retired");

  expect(await getVenueBySlug("demo")).toBeNull();
  expect(await countRows("category")).toBe(0);
  expect(await countRows("item")).toBe(0);
});
