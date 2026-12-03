import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { advanceContract, claimContract, contractStatus, invCount, type MapData, type ServerMsg, type WorldMeta } from "../shared/src";
import { Game, Player } from "../server/src/game";
import { FileStore } from "../server/src/store";

afterEach(()=>vi.useRealTimers());

describe("daily contracts",()=>{
  it("caps progress, prevents repeat rewards and resets on the next UTC day",()=>{
    const inv:Record<string,number>={}, today=Date.UTC(2026,11,3,12);
    for(let i=0;i<8;i++) advanceContract(inv,"cleanup",today);
    expect(contractStatus(inv,"cleanup",today)).toEqual({progress:5,claimed:false});
    expect(claimContract(inv,"cleanup",today)).toBe(100);
    expect(claimContract(inv,"cleanup",today)).toBe(0);
    expect(claimContract(inv,"unknown",today)).toBe(0);
    expect(invCount(inv)).toBe(0);
    const tomorrow=today+86400000;
    expect(contractStatus(inv,"cleanup",tomorrow)).toEqual({progress:0,claimed:false});
    expect(claimContract(inv,"cleanup",tomorrow)).toBe(0);
    advanceContract(inv,"cleanup",tomorrow);
    expect(contractStatus(inv,"cleanup",tomorrow)).toEqual({progress:1,claimed:false});
  });
  it("only advances cleanup on successful pickups and credits a completed reward once",async()=>{
    const map=JSON.parse(readFileSync("shared/maps/city.json","utf8")) as MapData;
    const meta=JSON.parse(readFileSync("client/public/assets/world/world.json","utf8")) as WorldMeta;
    const store=new FileStore(`/tmp/urban-contract-${Math.random()}.json`);await store.init();
    const user=await store.createUser("ContractTest","hash",{head:"default",body:"default"});
    const game=new Game(map,meta,store), messages:ServerMsg[]=[];
    const p=new Player("contract",user.name,user.look,{send:m=>messages.push(m),close:()=>{}},map.spawns[0].x,map.spawns[0].y,user.id);
    game.join(p);vi.useFakeTimers();
    game.handle(p,{t:"collect",id:-1});expect(contractStatus(p.inv,"cleanup").progress).toBe(0);
    for(let i=0;i<5;i++){p.lastCollect=0;game.pickups.set(10000+i,{id:10000+i,x:p.x,y:p.y});game.handle(p,{t:"collect",id:10000+i});vi.advanceTimersByTime(650);}
    expect(contractStatus(p.inv,"cleanup").progress).toBe(5);
    const balance=p.money;
    game.handle(p,{t:"contract",id:"cleanup"});expect(p.money).toBe(balance+100);
    p.lastEcon=0;game.handle(p,{t:"contract",id:"cleanup"});expect(p.money).toBe(balance+100);
    game.stop();game.leave(p.id);
  });
});
