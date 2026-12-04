import { initializeApp, type FirebaseOptions } from "firebase/app";
import { browserLocalPersistence, createUserWithEmailAndPassword, getAuth, GoogleAuthProvider,
  sendEmailVerification, sendPasswordResetEmail, setPersistence, signInWithEmailAndPassword, signInWithPopup, signOut } from "firebase/auth";

let auth: ReturnType<typeof getAuth> | null = null;
export async function prepareFirebase(config: FirebaseOptions) {
  auth = getAuth(initializeApp(config)); auth.languageCode = "es";
  await setPersistence(auth, browserLocalPersistence);
  await auth.authStateReady();
  return auth.currentUser;
}
export function googleLogin() {
  if (!auth) throw new Error("Firebase no está listo.");
  // Called directly from a click, with no preceding network await: Safari can open the popup.
  const provider = new GoogleAuthProvider(); provider.setCustomParameters({ prompt: "select_account" });
  return signInWithPopup(auth, provider);
}
export async function emailLogin(email: string, password: string, register: boolean) {
  if (!auth) throw new Error("Firebase no está listo.");
  if (register) {
    const { user } = await createUserWithEmailAndPassword(auth, email, password);
    await sendEmailVerification(user);
    throw new Error("Te hemos enviado un correo. Verifícalo y pulsa Entrar.");
  }
  return signInWithEmailAndPassword(auth, email, password);
}
export async function firebaseIdToken() {
  if (!auth?.currentUser) throw new Error("Entra con Google o con tu correo.");
  await auth.currentUser.reload();
  return auth.currentUser.getIdToken(true);
}
export function hasFirebaseUser() { return !!auth?.currentUser; }
export async function resetFirebasePassword(email: string) {
  if (!auth) throw new Error("Firebase no está listo.");
  await sendPasswordResetEmail(auth, email);
}
export async function logoutFirebase() { if (auth) await signOut(auth); }
export function friendlyAuthError(error: unknown) {
  const code = (error as { code?: string })?.code;
  const messages: Record<string, string> = {
    "auth/popup-blocked": "Safari ha bloqueado la ventana. Permite ventanas emergentes para esta web y pulsa Google otra vez.",
    "auth/popup-closed-by-user": "Has cerrado la ventana de Google.",
    "auth/unauthorized-domain": "Falta autorizar este dominio en Firebase. Contacta con el administrador.",
    "auth/operation-not-allowed": "El administrador debe activar este método de acceso en Firebase.",
    "auth/email-already-in-use": "Este correo ya tiene cuenta. Pulsa Entrar o recuperar contraseña.",
    "auth/invalid-email": "Introduce un correo válido.",
    "auth/invalid-credential": "Correo o contraseña incorrectos.",
    "auth/weak-password": "Utiliza una contraseña de al menos 8 caracteres.",
    "auth/too-many-requests": "Demasiados intentos. Espera un momento.",
    "auth/network-request-failed": "No se ha podido conectar. Revisa tu conexión.",
  };
  return code ? messages[code] ?? "No se ha podido iniciar sesión. Inténtalo de nuevo." : error instanceof Error ? error.message : "Error al entrar.";
}
