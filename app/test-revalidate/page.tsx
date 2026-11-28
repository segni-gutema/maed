import { Suspense } from "react";
import { notFound } from "next/navigation";
import { revalidateVenue } from "@/app/lib/public-menu/actions";

async function RevalidateForm({
  searchParams,
}: {
  searchParams: Promise<{ venueId?: string }>;
}) {
  const { venueId } = await searchParams;
  if (!venueId) notFound();

  const action = revalidateVenue.bind(null, venueId);

  return (
    <form action={action}>
      <button type="submit">Revalidate</button>
    </form>
  );
}

/** Test-only surface so E2E can exercise the real Server Function. */
export default function TestRevalidatePage({
  searchParams,
}: {
  searchParams: Promise<{ venueId?: string }>;
}) {
  if (process.env.E2E !== "1") notFound();

  return (
    <Suspense fallback={null}>
      <RevalidateForm searchParams={searchParams} />
    </Suspense>
  );
}
