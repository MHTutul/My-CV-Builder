/**
 * University sign-in settings, read at build time from environment variables (set as GitHub
 * repository variables for the deployed site; see docs/SIGN_IN_SETUP.md). These Firebase values
 * are public identifiers, not secrets: access is enforced by firestore.rules on Google's servers.
 *
 * When they are not set, sign-in is off and CV Studio works without an account, as before.
 */
const env = import.meta.env;

export const AUTH_CONFIG = {
  apiKey: env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  appId: env.VITE_FIREBASE_APP_ID as string | undefined,
};

/** The only email domain allowed to sign in (also fixed in firestore.rules). */
export const ALLOWED_DOMAIN = (
  (env.VITE_ALLOWED_EMAIL_DOMAIN as string | undefined) || 'just.edu.bd'
).toLowerCase();
export const MAX_DEVICES = 2;
/** How long the app keeps working without internet after the last successful check. */
export const OFFLINE_GRACE_DAYS = 30;
/** Local emulators for tests: "host" (Auth on :9099, Firestore on :8080). Never set in production. */
export const EMULATOR_HOST = env.VITE_FIREBASE_EMULATOR as string | undefined;

export const authEnabled = Boolean(AUTH_CONFIG.apiKey && AUTH_CONFIG.projectId);

export function isAllowedEmail(email: string): boolean {
  return new RegExp(`^[^@\\s]+@${ALLOWED_DOMAIN.replace(/[.]/g, '[.]')}$`, 'i').test(email.trim());
}
