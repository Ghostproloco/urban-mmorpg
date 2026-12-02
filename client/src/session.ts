import type { Appearance } from "@urban/shared";

/** Who is playing; filled by the login screen before the game starts. */
export const session = {
  name: "Guest",
  token: "" as string,
  look: { head: "default", body: "default" } as Appearance,
  wsUrl: "",
  httpUrl: "",
};
