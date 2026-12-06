/**
 * Route-level skeletons for the dashboard reads that do not have a bespoke
 * loading file. Each one mirrors the final layout closely enough to keep the
 * load free of visible layout shift (#42).
 */

export function HomeSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading dashboard">
      <div className="pt-2 pb-4">
        <div className="maed-skeleton mb-2 h-3 w-24" />
        <div className="maed-skeleton mb-2 h-8 w-[68%]" />
        <div className="maed-skeleton h-3.5 w-[82%]" />
      </div>

      <div className="mb-3.5 rounded-2xl border border-[var(--maed-border)] bg-[var(--maed-surface)] p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="maed-skeleton h-6 w-20 rounded-full" />
          <div className="maed-skeleton h-3 w-20" />
        </div>
        <div className="maed-skeleton mb-3 h-11 rounded-xl" />
        <div className="flex gap-2">
          <div className="maed-skeleton h-12 flex-1 rounded-xl" />
          <div className="maed-skeleton h-12 flex-1 rounded-xl" />
        </div>
      </div>

      <div className="rounded-2xl border border-[var(--maed-border)] bg-[var(--maed-surface)] px-4">
        {[0, 1, 2].map((key) => (
          <div
            key={key}
            className="flex items-start gap-3 border-b border-[var(--maed-border)] py-3.5 last:border-b-0"
          >
            <div className="maed-skeleton size-[26px] shrink-0 rounded-full" />
            <div className="min-w-0 flex-1">
              <div className="maed-skeleton mb-2 h-3.5 w-[48%]" />
              <div className="maed-skeleton h-2.5 w-[72%]" />
            </div>
          </div>
        ))}
      </div>

      <div className="maed-skeleton mt-3 h-[68px] rounded-2xl" />
    </div>
  );
}

export function QrSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading QR code">
      <div className="maed-skeleton mb-3.5 h-8 w-28" />
      <div className="mb-3.5 flex flex-col items-center rounded-2xl border border-[var(--maed-border)] bg-white px-[18px] pt-4 pb-3.5">
        <div className="mb-3 flex w-full items-center justify-between gap-3">
          <div className="maed-skeleton h-3 w-20" />
          <div className="maed-skeleton h-11 w-40 rounded-full" />
        </div>
        <div className="maed-skeleton aspect-[105/148] w-full max-w-[230px] rounded-xl" />
        <div className="maed-skeleton mt-3 h-2.5 w-32" />
      </div>
      <div className="mb-3.5 flex flex-col gap-2">
        <div className="maed-skeleton h-12 w-full rounded-xl" />
        <div className="flex gap-2">
          <div className="maed-skeleton h-12 flex-1 rounded-xl" />
          <div className="maed-skeleton h-12 flex-1 rounded-xl" />
        </div>
        <div className="maed-skeleton h-12 w-full rounded-xl" />
      </div>
      <div className="maed-skeleton h-[126px] rounded-2xl" />
    </div>
  );
}

export function ItemEditorSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading dish editor">
      <div className="flex min-h-14 items-center gap-2 border-b border-[var(--maed-border)] px-1">
        <div className="maed-skeleton size-11 rounded-full" />
        <div className="maed-skeleton h-5 w-28" />
      </div>
      <div className="px-1 pt-4">
        <div className="maed-skeleton mb-5 h-[136px] w-full rounded-2xl" />
        <div className="maed-skeleton mb-2 h-3 w-16" />
        <div className="maed-skeleton mb-4 h-12 w-full rounded-xl" />
        <div className="maed-skeleton mb-2 h-3 w-24" />
        <div className="maed-skeleton mb-4 h-[88px] w-full rounded-xl" />
        <div className="maed-skeleton mb-2 h-3 w-12" />
        <div className="maed-skeleton mb-4 h-12 w-full rounded-xl" />
        <div className="maed-skeleton h-12 w-full rounded-xl" />
      </div>
    </div>
  );
}

export function PreviewSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading preview"
      className="fixed inset-0 z-50 overflow-hidden bg-paper"
    >
      <div className="flex min-h-12 items-center justify-between bg-[var(--maed-coffee)] px-3.5 py-1">
        <div className="h-6 w-20 rounded-full bg-paper/20" />
        <div className="h-11 w-11 rounded-full bg-paper/10" />
      </div>
      <div className="mx-auto w-full max-w-[720px]">
        <div className="maed-skeleton h-36 w-full rounded-none sm:h-44" />
        <div className="space-y-3 px-4 py-5">
          <div className="maed-skeleton h-8 w-2/3" />
          <div className="flex gap-2">
            <div className="maed-skeleton h-11 w-24 rounded-full" />
            <div className="maed-skeleton h-11 w-20 rounded-full" />
          </div>
          <div className="maed-skeleton h-24 w-full" />
          <div className="maed-skeleton h-24 w-full" />
        </div>
      </div>
    </div>
  );
}
