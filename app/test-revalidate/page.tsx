import { Suspense } from "react";
import { notFound } from "next/navigation";
import { revalidateVenue } from "@/app/lib/public-menu/actions";

type TestRevalidateProps = {
  searchParams: Promise<{ venueId?: string; secret?: string }>;
};

async function RevalidateForm({ searchParams }: TestRevalidateProps) {
  const { venueId, secret } = await searchParams;

  if (!venueId || secret !== process.env.TEST_REVALIDATE_SECRET) notFound();

  const action = revalidateVenue.bind(null, venueId);

  return (
    <form action={action}>
      <button type="submit">Revalidate</button>
    </form>
  );
}

/** Test-only surface so E2E can exercise the real Server Function. */
export default function TestRevalidatePage({ searchParams }: TestRevalidateProps) {
  if (process.env.E2E !== "1" || !process.env.TEST_REVALIDATE_SECRET) notFound();

  return (
    <Suspense fallback={null}>
      <RevalidateForm searchParams={searchParams} />
    </Suspense>
  );
}
