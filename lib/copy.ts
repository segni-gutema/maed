import type { QrDownloadFormat } from "./qr";

/**
 * Approved product copy. Source of truth: `proposal/screen-flows` §11 and
 * `proposal/marketing-legal-copy` §2. Do not invent alternate wording.
 */

export const venueNameCopy = {
  required: "Add your restaurant name.",
  min: "Use at least 2 characters.",
  max: "Keep it under 60 characters.",
} as const;

export const slugCopy = {
  required: "Choose a link name.",
  min: "Use at least 3 characters.",
  max: "Use 40 characters or fewer.",
  format: "Use lowercase letters, numbers and hyphens only.",
  hyphen: "Don't start or end with a hyphen.",
  reserved: "That link name is reserved. Try another.",
  taken: "That link name is taken. Try another.",
  retired: "That link name is unavailable. Try another.",
  locked:
    "Your link is permanent after publishing because printed QR codes point to it.",
  lockedError: "Your public link can't change after your first publish.",
} as const;

export const authCopy = {
  googlePrimary: "Continue with Google",
  orDivider: "or",
  emailPassword: "Continue with email",
  signupTitle: "Create free menu",
  signinTitle: "Sign in",
  email: "Email",
  password: "Password",
  passwordPlaceholder: "At least 8 characters",
  termsRequired: "Please agree to the terms to create an account.",
  noReset: "No password reset yet. If you're locked out, message us on WhatsApp.",
  whatsappLink: "Message us on WhatsApp",
  footer: "Free during the pilot · No card needed",
  signInCta: "Sign in",
  createAccountTab: "Create account",
  signInTab: "Sign in",
  creating: "Creating…",
  signingIn: "Signing in…",
} as const;

/** Session expiry and draft restore copy. */
export const sessionCopy = {
  expired: "Your session expired. Sign in to keep your changes.",
  draftRestored: "Draft restored. Your unsaved changes are back.",
} as const;

export const authErrorCopy = {
  duplicate: "An account with this email already exists. Sign in instead.",
  googleBlocked:
    "This email is already registered with a password. Sign in with your password, or message us on WhatsApp if you're locked out.",
  wrongMethod:
    "Email or password is incorrect. If you signed up with Google, use Continue with Google.",
  email: "Enter a valid email address.",
  passwordMin: "Password must be at least 8 characters.",
  generic: "Something went wrong. Please try again.",
} as const;

/** Approved account-deletion strings from issue #38 / screen-flows §11.7. */
export const deleteAccountCopy = {
  entry: "Delete account",
  reauth: {
    passwordTitle: "Confirm your password",
    passwordLabel: "Current password",
    googleTitle: "Confirm with Google",
    googleBody: "Continue with Google to confirm it's you.",
    useGoogle: "Use Google instead",
    continue: "Continue",
    error: "We couldn't confirm it's you. Try again.",
  },
  confirm: {
    title: "Delete your account?",
    body: "This permanently deletes your venue, menu, categories, dishes, photos, and public link. Your printed QR codes will stop working. This can't be undone.",
    liveWarning:
      "Your menu is live right now. Deleting your account takes it offline immediately.",
    unpublishInstead:
      "Only want to take your menu offline? Unpublish instead.",
    typeInstruction: "Type DELETE to confirm.",
    cta: "Delete account",
    cancel: "Cancel",
    loading: "Deleting…",
    error: "Couldn't delete your account. Nothing was removed. Try again.",
  },
  deletedPage: {
    title: "Your account has been deleted.",
    body: "Your venue, menu, photos, and public link are gone. Printed QR codes for this menu no longer work.",
    cta: "Back to maed",
  },
  slugRetired: "That link name is unavailable. Try another.",
} as const;

export const onboardingCopy = {
  step1Title: "What's your restaurant called?",
  step1Lede: "Guests see this at the top of your menu.",
  venueNameLabel: "Restaurant name",
  slugLabel: "Menu link",
  slugPlaceholder: "selam-restaurant",
  slugHelper: "Lowercase letters, numbers and hyphens. 3–40 characters.",
  nonLatinHelper: "Enter a Latin link name (e.g. selam-restaurant).",
  slugLockNote:
    "You can change this until you publish. After that, your link is permanent because printed QR codes point to it.",
  step2Title: "Logo, cover and contact",
  step2Lede: "Your logo and cover appear on your public menu. All fields are optional.",
  step3Eyebrow: "Optional",
  step3Title: "Add your first dish.",
  step3Lede: "Start with one. You can add the rest from your dashboard.",
  step3CategoryLabel: "Category",
  step3DishLabel: "Dish name",
  step3PreviewPlaceholder: "Your first dish",
  step3PreviewHelper: "This is how it will appear on your public menu.",
  step3Note:
    "You can skip this and add dishes later. Your menu stays private until you publish.",
  step3Progress: "Step 3 of 3",
  finishSetup: "Finish setup",
  discardDishTitle: "Discard this dish?",
  keepEditing: "Keep editing",
  discard: "Discard",
  logoLabel: "Logo (square)",
  coverLabel: "Cover photo (wide)",
  addressLabel: "Address",
  phoneLabel: "Phone",
  instagramLabel: "Instagram",
  addressPlaceholder: "Street, city",
  phonePlaceholder: "+251 11 123 4567",
  instagramPlaceholder: "@selamkitchen",
  skipForNow: "Skip for now",
  continue: "Continue",
  back: "Back",
  checking: "Checking…",
  available: "Available",
  fileTooLarge: "File too large. Maximum 10 MB.",
  badFormat: "Unsupported format. Use JPEG, PNG, or WebP.",
  saveError: "Couldn't save. Check your connection and try again.",
  uploading: "Uploading…",
  saving: "Saving…",
} as const;

/**
 * Approved contact block. Source of truth: `proposal/marketing-legal-copy`
 * "Contact block (use everywhere)".
 */
export const contactCopy = {
  whatsappNumber: "251935969017",
  whatsappUrl: "https://wa.me/251935969017",
  telegramHandle: "@segnigutema",
  telegramUrl: "https://t.me/segnigutema",
  email: "segnigutema7@gmail.com",
} as const;

/**
 * Feedback modal and card copy. Source of truth: `proposal/screen-flows` §8
 * and §11.5, with live support contacts from the approved contact block.
 */
export const feedbackCopy = {
  modal: {
    title: "Tell us what's confusing",
    subtitle: "We read every message during the pilot.",
    label: "What happened?",
    placeholder: "Tell us what you were trying to do.",
    note: "We'll include your venue and the screen you were on so we can find the issue faster.",
    noteLimitReached: "Character limit reached.",
    cta: "Open WhatsApp",
    cancel: "Cancel",
    fallbackPrefix: "Prefer Telegram or email?",
    noteFallback: "I was trying to…",
    missingVenue: "not set",
    missingSlug: "not set",
    missingRoute: "unknown",
  },
  card: {
    title: "Something confusing?",
    body: "Tell us on WhatsApp — we'll fix it.",
  },
} as const;

/**
 * Category management copy. Source of truth: `proposal/screen-flows` §2.1,
 * §3, §4, §5 and §11; sheet titles and toasts follow the approved dashboard
 * prototype (#8).
 */
export const categoryCopy = {
  nameLabel: "Category name",
  namePlaceholder: "e.g. Mains",
  descriptionLabel: "Description",
  descriptionPlaceholder: "A short note for diners.",
  optional: "Optional",
  newTitle: "New category",
  renameTitle: "Rename category",
  optionsTitle: "Category options",
  formHelper: "Categories group your dishes on the public menu.",
  name: {
    required: "Add a category name.",
    min: "Use at least 2 characters.",
    max: "Use 40 characters or fewer.",
    duplicate: "This category already exists.",
  },
  addAction: "Add category",
  saveAction: "Save",
  saving: "Saving…",
  cancel: "Cancel",
  renameAction: "Rename category",
  deleteAction: "Delete category",
  optionsLabel: (name: string) => `Options for ${name}`,
  deleteTitle: (name: string) => `Delete ${name}?`,
  deleteBody: (dishCount: number) =>
    dishCount > 0
      ? `This will also delete ${dishCount} ${
          dishCount === 1 ? "dish" : "dishes"
        }. This can't be undone.`
      : "This can't be undone.",
  discardTitle: "Discard changes?",
  keepEditing: "Keep editing",
  discardAction: "Discard",
  added: "Category added",
  saved: "Category saved",
  deleted: "Category deleted",
  saveError: "Couldn't save. Check your connection and try again.",
} as const;

/**
 * Item list and editor copy. Source of truth: `proposal/screen-flows` §1.6,
 * §2.1, §4, §5, §11 and the approved dashboard prototype (#8).
 */
export const itemCopy = {
  newTitle: "New dish",
  editTitle: "Edit dish",
  nameLabel: "Dish name",
  namePlaceholder: "e.g. Doro Wat",
  descriptionLabel: "Description",
  descriptionPlaceholder: "What's in it? Any details diners should know.",
  optional: "Optional",
  priceLabel: "Price (ETB)",
  pricePlaceholder: "380",
  priceHelper: "Enter the price in birr. Example: 240 or 240.50.",
  photoAdd: "Add photo",
  photoChange: "Change photo",
  photoRemove: "Remove photo",
  photoHelper: "Optional · one photo",
  photoUploading: "Uploading…",
  photoPreparing: "Preparing photo…",
  photoUploadError: "Couldn't upload. Check your connection and try again.",
  photoProcessError: "Couldn't process that photo. Try another file.",
  tagsLabel: "Tags",
  tagsHelper: "These help diners spot dishes that fit their diet.",
  availableLabel: "Available today",
  availableHelper: "Turn off when you run out. This saves instantly.",
  listTip: "Tap a price to edit it. Toggle a dish off when you run out.",
  deleteAction: "Delete dish",
  cancel: "Cancel",
  saveAction: "Save dish",
  saveLive: "Save — goes live",
  saving: "Saving…",
  retry: "Retry",
  name: {
    required: "Add a dish name.",
    min: "Use at least 2 characters.",
    max: "Use 80 characters or fewer.",
    duplicate: "This dish already exists in this category.",
  },
  price: {
    required: "Add a price.",
    format: "Use a number like 240 or 240.50.",
    min: "Price must be more than 0.",
    max: "Price looks too high.",
  },
  savingError: "Couldn't save. Check your connection and try again.",
  loadError: "Couldn't load. Check your connection and try again.",
  saved: (published: boolean) => (published ? "Saved — live" : "Saved"),
  deleted: "Dish deleted",
  priceUpdated: (published: boolean) =>
    published ? "Price updated — live" : "Price updated",
  markedAvailable: "Marked available",
  markedSoldOut: "Marked sold out",
  discardTitle: "Discard changes?",
  discardBody: (name: string) =>
    `Your edits to ${name || "this dish"} haven't been saved.`,
  keepEditing: "Keep editing",
  discardAction: "Discard",
  deleteTitle: (name: string) => `Delete ${name}?`,
  deleteBody: (published: boolean) =>
    published
      ? "This will disappear from your live menu immediately. This can't be undone."
      : "This dish will be removed from your menu. This can't be undone.",
  uploadInProgress: "Upload in progress. Closing will cancel the upload.",
} as const;

/** Menu tab chrome. Empty and error copy comes from the state catalogue. */
export const menuCopy = {
  title: "Menu",
  addCategory: "Add category",
  addCategoryShort: "Category",
  draftLabel: "Draft",
  draftBody: "only you can see this",
  live: "Live",
  liveBody: "Saved changes appear instantly.",
  view: "View",
  loading: "Loading menu…",
  loadErrorBody: "Couldn't load. Check your connection and try again.",
  tryAgain: "Try again",
  suggestions: ["Starters", "Mains", "Drinks", "Desserts"],
} as const;

/**
 * Home tab and publish flow copy. Source of truth: `proposal/screen-flows`
 * §1.5, §1.7 and §11.3. The publish strings are approved and must not be
 * reworded.
 */
export const publishCopy = {
  gate: "Add at least one dish before publishing.",
  modal: {
    title: "Publish your menu?",
    subtitle: "Your link and QR start working immediately.",
    summaryMenu: "Menu",
    summaryLink: "Link",
    checklist: [
      "Diners can open your menu",
      "Your QR code starts working",
      "Future edits save instantly",
    ],
    permanentWarning:
      "Your link is permanent after publishing because printed QR codes point to it. You can still edit your menu anytime.",
    ctaPrimary: "Publish now",
    ctaSecondary: "Not yet",
    loading: "Publishing…",
    error: "Couldn't publish. Check your connection and try again.",
  },
  success: {
    title: "You're live.",
    subtitle: "Your menu is now visible at",
    ctaQr: "Get your QR code",
    ctaPreview: "View your menu",
    ctaBack: "Back to dashboard",
  },
  unpublish: {
    title: "Unpublish your menu?",
    subtitle: "This takes your menu offline.",
    warning: "Printed QR codes will stop working.",
    body: "Diners who scan them will see 'Menu unavailable' until you publish again.",
    ack: "I understand my printed QR codes will stop working.",
    ctaKeep: "Keep it live",
    ctaUnpublish: "Unpublish",
    loading: "Unpublishing…",
    toast: "Menu unpublished",
    error: "Couldn't unpublish. Check your connection and try again.",
  },
  republishToast: "Published — live now",
  copied: "Menu link copied",
  copyError: "Couldn't copy — long-press the link",
} as const;

/**
 * QR tab copy. Source of truth: `proposal/screen-flows` §1.8 and §11.4.
 * Covers the plain symbol downloads and the composed A6 print card (#37).
 */
export const qrCopy = {
  title: "QR code",
  lockedTitle: "Publish your menu first",
  lockedBody:
    "Your QR code points to your public menu. It starts working when you publish.",
  lockedNote: "After publishing you can download an A6 card, SVG and PNG.",
  publishAction: "Publish menu",
  previewAction: "Preview menu",
  scanLabel: "Scan for menu",
  copyLink: "Copy menu link",
  a6Label: "A6 card",
  a6Download: "Download A6 card",
  a6Dimensions: "A6 · 105 × 148 mm · 300 dpi · 3 mm bleed",
  orientationLabel: "Card orientation",
  orientations: {
    portrait: "Portrait",
    landscape: "Landscape",
  },
  downloadLabel: (format: QrDownloadFormat) => `Download ${format}`,
  instructionTitle: "Test it before you print",
  instruction: [
    "Open your phone camera.",
    "Point it at the QR on this screen.",
    "Check your menu opens.",
  ],
  permanence:
    "Printed QR codes are permanent. If you unpublish, they stop working.",
  printTipLabel: "Print shop tip:",
  printTip:
    "Ask for 300dpi on thick matte paper. The A6 card is sized for a table tent.",
  downloaded: (format: QrDownloadFormat) =>
    format === "A6" ? "A6 card downloaded" : `${format} downloaded`,
  downloadError: "Couldn't download. Check your connection and try again.",
  offlineTitle: "You're offline",
  offlineBody: "Couldn't load. Check your connection and try again.",
  tryAgain: "Try again",
} as const;

export const homeCopy = {
  draftEyebrow: "Draft · only you can see this",
  draftTitle: "Let's get your menu live.",
  draftLede: "Three steps. Stop and come back anytime.",
  previewBadge: "Preview · not visible to diners",
  livePreviewBadge: "Live preview",
  publishedEyebrow: (items: number) => `Live · ${items} ${items === 1 ? "item" : "items"}`,
  publishedTitle: "Your menu is live.",
  publishedLede: "Guests can open it from your link or QR code.",
  liveBadge: "Live",
  updatedJustNow: "Updated just now",
  launchChecklist: "Launch checklist",
  stepsDone: (done: number) => `${done}/3 done`,
  nextPrefix: "Next:",
  allStepsDone: "All steps done.",
  yourMenu: "Your menu",
  emptyMenu: "Empty — add your first dish",
  copyLink: "Copy menu link",
  viewMenu: "View menu",
  qrCode: "QR code",
  addItems: "Add items",
  editMenu: "Edit menu",
  publishMenu: "Publish menu",
  getQr: "Get QR",
  viewQr: "View QR",
  stepItems: {
    title: "Add menu items",
    empty: "Start with one dish",
    ready: (items: number) => `${items} ${items === 1 ? "item" : "items"} ready`,
  },
  stepPublish: {
    title: "Publish your menu",
    pending: "Make it visible to diners",
    done: "Your menu is live",
  },
  stepQr: {
    title: "Download your QR",
    pending: "Available after publishing",
    done: "Print it for your tables",
  },
} as const;

/**
 * Settings tab chrome and sheets. Labels follow the approved dashboard
 * prototype (#8); password and validation strings follow `proposal/screen-flows`
 * §11.6 and the prototype's password sheet.
 */
export const settingsCopy = {
  title: "Settings",
  loading: "Loading settings…",
  loadErrorBody: "Couldn't load settings. Check your connection and try again.",
  tryAgain: "Try again",
  venueGroup: "Venue",
  venueDetails: "Venue details",
  qrCode: "QR code",
  qrReady: "Ready",
  qrPublishFirst: "Publish first",
  previewMenu: "Preview public menu",
  publicLink: "Public menu link",
  accountGroup: "Account",
  email: "Email",
  changePassword: "Change password",
  setPassword: "Set a password",
  signOut: "Sign out",
  supportGroup: "Support",
  sendFeedback: "Send feedback",
  whatsappSupport: "WhatsApp support",
  dangerZone: "Danger zone",
  pilotGroup: "Pilot",
  unpublish: "Unpublish menu",
  dangerHelperPublished:
    "Unpublishing stops printed QR codes from working. Deleting your account is permanent.",
  dangerHelperDraft: "Deleting your account is permanent.",
  footerTitle: "maed pilot · Free during the pilot",
  venueSheet: {
    title: "Venue details",
    helper: "These appear on your public menu.",
    logoLabel: "Logo (square)",
    coverLabel: "Cover photo (wide)",
    nameLabel: "Restaurant name",
    slugLabel: "Menu link",
    slugLockedHelper:
      "Locked after publishing because printed QR codes point here.",
    slugEditableHelper: "You can change this until you publish.",
    addressLabel: "Address",
    phoneLabel: "Phone",
    instagramLabel: "Instagram",
    optional: "Optional",
    addressPlaceholder: "Street, city",
    phonePlaceholder: "+251 11 123 4567",
    instagramPlaceholder: "@selamkitchen",
    saveAction: "Save changes",
    saving: "Saving…",
    uploading: "Uploading…",
    cancelAction: "Cancel",
    saved: "Venue saved",
    photoAdd: "Add photo",
    photoChange: "Change photo",
    photoRemove: "Remove",
    uploadError: "Couldn't upload. Check your connection and try again.",
    saveError: "Couldn't save. Check your connection and try again.",
    discardTitle: "Discard changes?",
    discardBody: "Your edits to your venue haven't been saved.",
    keepEditing: "Keep editing",
    discardAction: "Discard",
  },
  password: {
    changeTitle: "Change password",
    setTitle: "Set a password",
    helper: "You'll stay signed in on this device.",
    currentLabel: "Current password",
    newLabel: "New password",
    confirmLabel: "Confirm new password",
    placeholder: "At least 8 characters",
    saveAction: "Save password",
    saving: "Saving…",
    changed: "Password changed",
    set: "Password set",
    currentRequired: "Enter your current password.",
    tooShort: "Password must be at least 8 characters.",
    tooLong: "Use 128 characters or fewer.",
    mismatch: "The new passwords don't match.",
    wrongCurrent: "Current password is incorrect.",
    error: "Couldn't save your password. Please try again.",
  },
} as const;

export const emptyCopy = {
  noCategories: {
    title: "Your menu is empty",
    body: "Add your first category to get started.",
    action: "Add category",
  },
  noItems: (categoryName: string) => ({
    title: "No dishes yet",
    body: `Add your first dish to ${categoryName}.`,
    action: "Add dish",
  }),
} as const;
