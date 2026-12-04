import { NAME_RE, type Appearance } from "@urban/shared";
import type { DecodedIdToken } from "firebase-admin/auth";
import { newToken, verifyPassword } from "./auth";
import type { FirestoreStore } from "./firestore-store";

export class AuthError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
/** Identity is derived only from Admin SDK verification, never from a browser uid/email/balance. */
export async function exchangeFirebase(store: FirestoreStore, b: Record<string, unknown>, look: Appearance,
  verify: (token: string) => Promise<DecodedIdToken>) {
  if (typeof b.idToken !== "string" || b.idToken.length > 8000) throw new AuthError(401, "Identificación no válida.");
  let identity: DecodedIdToken;
  try { identity = await verify(b.idToken); } catch { throw new AuthError(401, "Sesión de Google/Firebase caducada. Vuelve a entrar."); }
  if (!identity.email_verified || !["google.com", "password"].includes(identity.firebase.sign_in_provider)) {
    throw new AuthError(403, "Verifica tu correo antes de entrar.");
  }
  let user = await store.firebaseUser(identity.uid);
  if (b.linkLegacy === true) {
    const old = typeof b.name === "string" && NAME_RE.test(b.name) ? await store.userByName(b.name) : null;
    if (!old || typeof b.legacyPassword !== "string" || b.legacyPassword.length > 200 ||
      !(await verifyPassword(b.legacyPassword, old.pass))) throw new AuthError(401, "Usuario o contraseña anterior incorrectos.");
    try { user = await store.linkFirebase(identity.uid, old.id); }
    catch { throw new AuthError(409, "Esta cuenta ya está vinculada. Entra con su cuenta de Google/Firebase."); }
  }
  if (!user) {
    if (typeof b.name !== "string" || !NAME_RE.test(b.name)) throw new AuthError(400, "Elige un apodo: 3–16 letras, números o _.");
    try { user = await store.registerFirebase(identity.uid, b.name, look); }
    catch (e) { if ((e as Error).message === "NAME_TAKEN") throw new AuthError(409, "Apodo ocupado. Si es tu cuenta anterior, utiliza Vincular cuenta anterior."); throw e; }
  }
  const token = newToken(); await store.createSession(token, user.id);
  return { token, name: user.name };
}
