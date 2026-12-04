import { describe, expect, it, vi } from "vitest";
import type { DecodedIdToken } from "firebase-admin/auth";
import type { FirestoreStore } from "../server/src/firestore-store";
import { exchangeFirebase } from "../server/src/firebase-auth";
import { hashPassword } from "../server/src/auth";
import { firebasePublicConfig } from "../server/src/firebase";
const look = { head: "default", body: "default" };
function fixture(provider = "google.com", verified = true) {
  const store = { firebaseUser: vi.fn().mockResolvedValue(null), userByName: vi.fn().mockResolvedValue(null),
    registerFirebase: vi.fn().mockResolvedValue({ id: "server-owned", name: "Citizen" }), linkFirebase: vi.fn(), createSession: vi.fn() };
  const verify = vi.fn().mockResolvedValue({ uid: "verified-google-uid", email_verified: verified, firebase: { sign_in_provider: provider } } as DecodedIdToken);
  return { store, verify, exchange: (b: Record<string, unknown>) => exchangeFirebase(store as unknown as FirestoreStore, { idToken: "signed-token", name: "Citizen", ...b }, look, verify) };
}
describe("Firebase identity exchange", () => {
  it("rejects forged tokens before touching accounts", async () => {
    const f = fixture(); f.verify.mockRejectedValue(new Error("forged"));
    await expect(f.exchange({ uid: "admin", money: 999999 })).rejects.toMatchObject({ status: 401 });
    expect(f.store.registerFirebase).not.toHaveBeenCalled(); expect(f.store.createSession).not.toHaveBeenCalled();
  });
  it.each([["password", false], ["anonymous", true]])("requires verified email and supported provider %s", async (provider, verified) => {
    const f = fixture(provider, verified); await expect(f.exchange({})).rejects.toMatchObject({ status: 403 });
    expect(f.store.registerFirebase).not.toHaveBeenCalled();
  });
  it("ignores submitted uid, money, role and inventory", async () => {
    const f = fixture(); const r = await f.exchange({ uid: "attacker-uid", money: 1e9, role: "admin", inv: { car: 99 } });
    expect(f.store.registerFirebase).toHaveBeenCalledWith("verified-google-uid", "Citizen", look);
    expect(f.store.createSession).toHaveBeenCalledWith(r.token, "server-owned");
    expect(r.token.length).toBeGreaterThan(30);
  });
  it("cannot hijack an old username or link with the wrong password", async () => {
    const f = fixture(); f.store.userByName.mockResolvedValue({ id: "old", pass: await hashPassword("old-password") });
    await expect(f.exchange({ linkLegacy: true, legacyPassword: "wrong" })).rejects.toMatchObject({ status: 401 });
    expect(f.store.linkFirebase).not.toHaveBeenCalled();
    f.store.linkFirebase.mockResolvedValue({ id: "old", name: "Citizen" });
    await f.exchange({ linkLegacy: true, legacyPassword: "old-password" });
    expect(f.store.linkFirebase).toHaveBeenCalledWith("verified-google-uid", "old");
    expect(f.store.registerFirebase).not.toHaveBeenCalled();
  });
  it("restores an existing identity without trusting a new nickname", async () => {
    const f = fixture(); f.store.firebaseUser.mockResolvedValue({ id: "original", name: "Original" });
    expect((await f.exchange({ name: "Admin" })).name).toBe("Original");
    expect(f.store.registerFirebase).not.toHaveBeenCalled();
  });
  it("exposes only the public web configuration", () => {
    vi.stubEnv("STORE_BACKEND", "firestore"); vi.stubEnv("FIREBASE_PROJECT_ID", "demo-urban"); vi.stubEnv("FIREBASE_API_KEY", "public");
    vi.stubEnv("FIREBASE_AUTH_DOMAIN", "demo-urban.firebaseapp.com"); vi.stubEnv("FIREBASE_APP_ID", "webapp"); vi.stubEnv("PRIVATE_KEY", "must-never-leak");
    try { expect(firebasePublicConfig()).toEqual({ projectId: "demo-urban", apiKey: "public", authDomain: "demo-urban.firebaseapp.com", appId: "webapp" }); }
    finally { vi.unstubAllEnvs(); }
  });
});
