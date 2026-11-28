export const PUBLISHED_EMPTY_TITLE = "Your menu is still being prepared.";
export const PUBLISHED_EMPTY_BODY =
  "Add a dish from your dashboard to see it here.";

export const UNAVAILABLE_TITLE = "This menu isn't available right now.";
export const UNAVAILABLE_BODY =
  "The restaurant has taken its menu offline. If you're the owner, publish it from your dashboard.";

export const UNKNOWN_SLUG_TITLE = "We couldn't find that menu.";
export const UNKNOWN_SLUG_BODY =
  "Check the link or scan the QR code again. Ask the restaurant for a fresh code if it still doesn't work.";

export const POWERED_BY = "Powered by maed";
export const UPDATED_LABEL = "Updated";

export type MenuNotFoundKind = "unavailable" | "unknown";

export const MENU_NOT_FOUND_COPY: Record<
  MenuNotFoundKind,
  { title: string; body: string }
> = {
  unavailable: { title: UNAVAILABLE_TITLE, body: UNAVAILABLE_BODY },
  unknown: { title: UNKNOWN_SLUG_TITLE, body: UNKNOWN_SLUG_BODY },
};
