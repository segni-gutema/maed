import { settingsCopy } from "@/lib/copy";

// Settings skeleton: one heading line and three grouped rows, per
// `proposal/screen-flows` §4.
export default function SettingsLoading() {
  return (
    <div aria-busy="true">
      <div className="maed-skeleton mb-5 h-8 w-[32%]" />

      {[0, 1, 2].map((group) => (
        <div key={group} className="mb-[18px]">
          <div className="maed-skeleton mb-2 ml-0.5 h-3 w-16" />
          <div className="overflow-hidden rounded-2xl border border-[var(--maed-border)]">
            <div className="maed-skeleton h-[50px] rounded-none" />
            <div className="maed-skeleton h-[50px] rounded-none" />
            <div className="maed-skeleton h-[50px] rounded-none" />
          </div>
        </div>
      ))}

      <span className="sr-only">{settingsCopy.loading}</span>
    </div>
  );
}
