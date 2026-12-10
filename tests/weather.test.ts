import { describe, expect, it } from "vitest";
import { FISH, WEATHER_SLOT_MS, rollFish, walkerShare, weatherAt } from "../shared/src";

describe("weather", () => {
  it("same sky for a whole 5-minute slot, and every kind shows up over a day", () => {
    const t0 = Math.floor(Date.now() / WEATHER_SLOT_MS) * WEATHER_SLOT_MS;
    expect(weatherAt(t0 + 1000)).toBe(weatherAt(t0 + WEATHER_SLOT_MS - 1000));
    const seen = new Set<string>();
    for (let i = 0; i < 288 * 3; i++) seen.add(weatherAt(t0 + i * WEATHER_SLOT_MS));
    expect([...seen].sort()).toEqual(["clear", "fog", "rain", "storm"]);
  });

  it("rain brings out rare fish and empties the beach", () => {
    const rare = (boost: number) => { let n = 0; for (let i = 0; i < 4000; i++) if (["rara", "épica", "legendaria"].includes(rollFish(0, (i + .5) / 4000, boost).rarity)) n++; return n; };
    expect(rare(2.2)).toBeGreaterThan(rare(1) * 1.6);
    expect(FISH.length).toBeGreaterThan(0);
    expect(walkerShare("beach", 0.55, true)).toBeLessThan(walkerShare("beach", 0.55) * 0.2);
  });
});
