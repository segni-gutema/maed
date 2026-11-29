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

export const WHATSAPP_URL =
  "https://wa.me/251935969017?text=Hi%20maed%20%E2%80%94%20I%20need%20help%20signing%20in.";
