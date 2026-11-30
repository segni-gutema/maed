import { menuCopy } from "@/lib/copy";

// Menu list skeleton: title line plus three category cards, per
// `proposal/screen-flows` §4.
export default function MenuLoading() {
  return (
    <div aria-busy="true">
      <div className="maed-skeleton mb-2 h-8 w-[42%]" />
      <div className="maed-skeleton mb-5 h-3 w-36" />

      <div className="maed-skeleton mb-2.5 h-[76px] rounded-2xl" />
      <div className="maed-skeleton mb-2.5 h-[76px] rounded-2xl" />
      <div className="maed-skeleton mb-2.5 h-[76px] rounded-2xl" />

      <span className="sr-only">{menuCopy.loading}</span>
    </div>
  );
}
