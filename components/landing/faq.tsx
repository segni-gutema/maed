import { Plus } from "lucide-react";
import { LandingSection } from "./section";

const FAQS = [
  {
    question: "Do my guests need to download an app?",
    answer:
      "No. They open their phone camera, scan the QR code, and the menu opens in the browser. There is nothing to install.",
  },
  {
    question: "Can I change prices after I print the QR code?",
    answer:
      "Yes. Change prices, descriptions, dish availability, or add a special at any time. The QR code points to your live menu, so the printed card never needs to change. Your link is permanent after your first publish.",
  },
  {
    question: "Do I need professional photos?",
    answer:
      "No. maed is designed to look good without photos. If you have them, add one per dish; if not, the menu stays clean and readable.",
  },
  {
    question: "Can I write my menu in Amharic?",
    answer:
      "Yes. Type in Amharic, Tigrinya, English, or any script. The font stack includes Noto Sans Ethiopic, so Ethiopic text stays readable at every size.",
  },
  {
    question: "What happens after the pilot?",
    answer:
      "The pilot runs from 7 December 2026 to 3 January 2027 and is free. Before it ends, we will contact every owner with what comes next. If there is a paid plan, you will get at least 14 days’ notice and decide whether to continue. If you decide not to continue, you can delete your account; if you do not, we may unpublish your menu after the notice period.",
  },
  {
    question: "Can I unpublish or delete my menu?",
    answer:
      "Yes. Unpublish in Settings to take your menu offline immediately; printed QR codes will show that the menu is unavailable. To remove everything permanently, delete your account in Settings → Danger zone. Deletion removes your venue, menu, photos, and public link, and it cannot be undone.",
  },
  {
    question: "Do you take orders or payments?",
    answer:
      "No. maed is a menu. Guests browse it; your staff take orders and payments as usual.",
  },
  {
    question: "How much does printing cost?",
    answer:
      "maed does not charge for the QR card. You download it and print it at any print shop, which may charge its own fee. A6 at 300dpi on thick matte paper works well.",
  },
  {
    question: "Who owns my menu and photos?",
    answer:
      "You do. You give maed permission to host and display them while you use the service.",
  },
  {
    question: "What if I need help?",
    answer:
      "Message us on WhatsApp — it is the fastest way. We reply in Amharic or English. Telegram and email are also available.",
  },
];

export function Faq() {
  return (
    <LandingSection id="faq" eyebrow="FAQ" title="Questions owners ask.">
      <div className="mt-8 border-y border-[var(--maed-border)]">
        {FAQS.map((faq, index) => (
          <details
            key={faq.question}
            id={`faq-${index + 1}`}
            className="group scroll-mt-24 border-b border-[var(--maed-border)] py-4 last:border-b-0"
          >
            <summary className="flex min-h-11 cursor-pointer list-none items-start justify-between gap-4 py-1 text-left font-display text-lg leading-snug text-coffee [&::-webkit-details-marker]:hidden">
              <span>{faq.question}</span>
              <Plus
                className="mt-0.5 size-5 shrink-0 text-accent-dark transition-transform group-open:rotate-45"
                aria-hidden="true"
              />
            </summary>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-coffee-light">
              {faq.answer}
            </p>
          </details>
        ))}
      </div>
    </LandingSection>
  );
}
