import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { Game, Player } from '../server/src/game';
import { FileStore } from '../server/src/store';
import { WEAPONS, type MapData, type WorldMeta, type ServerMsg } from '../shared/src';
const ids=['flamer','acid','tesla','grenadier','cryo'];
afterEach(()=>vi.useRealTimers());
function setup(id:string) {
 const map={tile:48,width:40,height:30,palette:['asphalt'],ground:Array(1200).fill(0),objects:[],decals:[],buildings:[],zones:[],doors:[],shops:[{id:'arm',kind:'armory',x:300,y:300}],labels:[],spawns:[{x:300,y:300}]} as unknown as MapData;
 const g=new Game(map,{objects:{}} as WorldMeta,new FileStore('/tmp/special-weapons-test.json'));
 const got:ServerMsg[]=[];const conn={send:(m:ServerMsg)=>got.push(m),close:()=>{}};
 const p=new Player('a','Alpha',{head:'default',body:'default'},conn,300,300,null);
 p.weapons.push(id);p.equipped=id;p.dir='east';g.players.set(p.id,p);
 return {g,p,got};
}
describe('special arsenal',()=>{
 for(const id of ids) {
  it(`${id}: complete transparent art and cardinal metadata`,()=>{
   const art=JSON.parse(readFileSync('client/public/assets/weapons/weapons.json','utf8')).weapons[id];
   for(const direction of ['north','south','east','west']) {
    const v=art.views[direction];expect(v.grip[0]).toBeGreaterThanOrEqual(0);expect(v.grip[0]).toBeLessThan(v.w);expect(v.tip).toHaveLength(2);
    expect(existsSync(`client/public/assets/weapons/${id}_${direction}.png`)).toBe(true);
   }
   for(const name of ['shot','trail','impact','ammo','icon']) {
    const png=readFileSync(`client/public/assets/weapons/${id}_${name}.png`);
    expect(png[25]).toBe(6); // PNG colour type RGBA, no baked checkerboard background.
   }
  });
  it(`${id}: consumes a round and respects server cadence`,()=>{
   const {g,p,got}=setup(id);const w=WEAPONS[id];g.handle(p,{t:'attack',dir:'east'});
   expect(p.ammo[id]).toBe(w.magazine-1);
   const n=got.filter(m=>m.t==='swing').length;expect(n).toBe(w.pellets??1);
   g.handle(p,{t:'attack',dir:'north'});expect(p.ammo[id]).toBe(w.magazine-1);expect(got.filter(m=>m.t==='swing')).toHaveLength(n);
  });
  it(`${id}: reload is completed by the server`,()=>{
   vi.useFakeTimers();const {g,p}=setup(id);p.ammo[id]=0;
   g.handle(p,{t:'weapon',op:'reload'});expect(p.reloadUntil).toBeGreaterThan(Date.now());
   vi.advanceTimersByTime(WEAPONS[id].reload);expect(p.ammo[id]).toBe(WEAPONS[id].magazine);expect(p.reloadUntil).toBe(0);
  });
 }
 it('special guns cannot bypass safe zones',()=>{
  const {g,p,got}=setup('flamer');g.map.zones.push({name:'Safe',x:200,y:200,w:200,h:200,safe:true});
  g.handle(p,{t:'attack'});expect(got.some(m=>m.t==='swing')).toBe(false);expect(p.ammo.flamer).toBeUndefined();
 });
 it('new projectile types apply damage at their own speed',()=>{
  const {g,p}=setup('acid');const q=new Player('b','Bravo',p.look,p.conn,350,300,null);g.players.set(q.id,q);
  g.handle(p,{t:'attack'});(g as any).tickBullets();expect(q.hp).toBe(100);
  for(let i=0;i<8;i++)(g as any).tickBullets();expect(q.hp).toBe(73);
 });
 it('grenade impacts carry the correct effect identifier',()=>{
  vi.useFakeTimers();const {g,p,got}=setup('grenadier');g.handle(p,{t:'attack'});
  (g as any).tickBullets();expect(got.some(m=>m.t==='blast')).toBe(false);
  vi.advanceTimersByTime(WEAPONS.grenadier.flightMs!);(g as any).tickBullets();expect(got).toContainEqual(expect.objectContaining({t:'blast',weapon:'grenadier'}));
 });
 it('armory purchases charge the server price and reject remote purchases',()=>{
  const {g,p}=setup('acid');p.weapons=p.weapons.filter(id=>id!=='acid');p.money=10000;
  p.x=700;g.handle(p,{t:'weapon',op:'buy',id:'acid'});expect(p.money).toBe(10000);expect(p.weapons).not.toContain('acid');
  p.x=300;g.handle(p,{t:'weapon',op:'buy',id:'acid'});expect(p.money).toBe(10000-WEAPONS.acid.price);expect(p.weapons).toContain('acid');
 });
});
