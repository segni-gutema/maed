import { APP_VERSION } from "./app-version";
import { contactCopy, feedbackCopy } from "./copy";

/**
 * Long notes are capped so the WhatsApp deep link stays within a usable URL
 * length. The visible textarea keeps the full note; only the outgoing message
 * is shortened.
 */
export const FEEDBACK_NOTE_LIMIT = 1500;

export type FeedbackContext = {
  venueName?: string | null;
  slug?: string | null;
  route?: string | null;
  note?: string | null;
  appVersion?: string;
  whatsappNumber?: string;
};

function clean(value: string | null | undefined): string {
  return value?.trim() ?? "";
}

function clipNote(note: string): string {
  const characters = Array.from(note);

  if (characters.length <= FEEDBACK_NOTE_LIMIT) return note;
  return `${characters.slice(0, FEEDBACK_NOTE_LIMIT - 1).join("")}…`;
}

function feedbackValues(input: FeedbackContext) {
  const note = clipNote(clean(input.note) || feedbackCopy.modal.noteFallback);

  return {
    venueName: clean(input.venueName) || feedbackCopy.modal.missingVenue,
    slug: clean(input.slug) || feedbackCopy.modal.missingSlug,
    route: clean(input.route) || feedbackCopy.modal.missingRoute,
    note,
    appVersion: input.appVersion ?? APP_VERSION,
    whatsappNumber: input.whatsappNumber ?? contactCopy.whatsappNumber,
  };
}

function feedbackLines(input: FeedbackContext): string[] {
  const values = feedbackValues(input);

  return [
    `Venue: ${values.venueName}`,
    `Slug: ${values.slug}`,
    `Screen: ${values.route}`,
    `App: maed v${values.appVersion}`,
    `Note: ${values.note}`,
  ];
}

/**
 * The exact message body from `proposal/screen-flows` §8. No email, session
 * ID, or IP is added.
 */
export function buildFeedbackMessage(input: FeedbackContext): string {
  return feedbackLines(input).join("\n");
}

function encodeLine(line: string): string {
  const separator = line.indexOf(": ");
  if (separator === -1) return encodeURIComponent(line);

  const label = line.slice(0, separator);
  const value = line.slice(separator + 2);
  return `${label}:%20${encodeURIComponent(value)}`;
}

/**
 * Builds `https://wa.me/<number>?text=...` from the same lines as the plain
 * message, with every value URL-encoded, so newlines and labels keep the
 * documented form.
 */
export function feedbackDeepLink(input: FeedbackContext): string {
  const { whatsappNumber } = feedbackValues(input);
  const text = feedbackLines(input).map(encodeLine).join("%0A");

  return `https://wa.me/${whatsappNumber}?text=${text}`;
}
