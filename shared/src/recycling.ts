import type { MapData } from "./types";
export const TRASH_CAPACITY = 20;
/** Prefer the industrial dumpster; edited maps can use the next outdoor green dumpster. */
export function recyclingPoint(map: MapData): {x:number;y:number} | null {
  const zone=map.zones.find(z=>z.name==="Industrial Zone");
  const bin=map.objects.find(o=>o.type==="dumpster_green" && (!zone || o.x>=zone.x && o.x<zone.x+zone.w && o.y>=zone.y && o.y<zone.y+zone.h)) ?? map.objects.find(o=>o.type==="dumpster_green");
  return bin ? {x:bin.x,y:bin.y+30} : null;
}
