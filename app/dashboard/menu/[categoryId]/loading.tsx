// Item list skeleton: category heading plus three dish rows, per
// `proposal/screen-flows` §4 and the approved dashboard prototype (#8).
export default function CategoryLoading() {
  return (
    <div aria-busy="true">
      <div className="maed-skeleton mb-4 size-11 rounded-full" />
      <div className="maed-skeleton mb-2 h-3 w-20" />
      <div className="maed-skeleton mb-2 h-8 w-[52%]" />
      <div className="maed-skeleton mb-6 h-3 w-20" />

      <div className="rounded-2xl border border-[var(--maed-border)] bg-[var(--maed-surface)] px-3.5">
        {[0, 1, 2].map((key) => (
          <div
            key={key}
            className="flex items-center gap-2.5 border-b border-[var(--maed-border)] py-3 last:border-b-0"
          >
            <div className="maed-skeleton size-[54px] shrink-0 rounded-xl" />
            <div className="min-w-0 flex-1">
              <div className="maed-skeleton mb-2 h-3.5 w-[58%]" />
              <div className="maed-skeleton h-2.5 w-[42%]" />
            </div>
            <div className="maed-skeleton h-[34px] w-20 rounded-lg" />
          </div>
        ))}
      </div>
    </div>
  );
}
