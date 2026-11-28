import { cn } from "@/lib/utils";

interface WordmarkProps {
  /**
   * When true, renders the wordmark as a plain span (e.g. inside the footer).
   * When false (default), renders it as a link.
   */
  link?: boolean;
  className?: string;
}

/**
 * maed wordmark: "maed" in Playfair Display with "ማዕድ" in Noto Sans Ethiopic
 * as the secondary mark. Approved brand foundation (#22).
 */
export function Wordmark({ link = true, className }: WordmarkProps) {
  const WordmarkElement = link ? "a" : "span";

  return (
    <WordmarkElement
      className={cn(
        "wordmark inline-flex flex-col items-start gap-[2px] leading-none text-decoration-none",
        link ? "hover:underline" : "",
        className,
      )}
      {...(link ? { href: "/" } : {})}
      aria-label="maed"
    >
      <span className="wordmark-main block">
        maed
      </span>
      <span className="wordmark-sub block ml-[2px]">
        ማዕድ
      </span>
    </WordmarkElement>
  );
}
