import { applicationDefault, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

/** No service-account key ever goes to the browser. ADC is supplied by the host. */
export function firebaseAdmin() {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  if (!projectId) throw new Error("FIREBASE_PROJECT_ID is required");
  if (process.env.NODE_ENV === "production" && (process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST)) {
    throw new Error("Firebase emulators are forbidden in production");
  }
  const app = getApps().find(a => a.name === "urban") ?? initializeApp({ projectId,
    ...(process.env.FIRESTORE_EMULATOR_HOST ? {} : { credential: applicationDefault() }) }, "urban");
  return { auth: getAuth(app), db: getFirestore(app) };
}

export function firebasePublicConfig() {
  if (process.env.STORE_BACKEND !== "firestore") return null;
  const projectId = process.env.FIREBASE_PROJECT_ID, apiKey = process.env.FIREBASE_API_KEY,
    authDomain = process.env.FIREBASE_AUTH_DOMAIN, appId = process.env.FIREBASE_APP_ID;
  if (!projectId || !apiKey || !authDomain || !appId) throw new Error("Incomplete Firebase web configuration");
  // Deliberate allowlist: never spread process.env or Admin credentials into this response.
  return { projectId, apiKey, authDomain, appId };
}
