import {describe,it,expect,vi,afterEach} from 'vitest';
import {readFileSync} from 'node:fs';
import {Game,Player} from '../server/src/game';
import {FileStore} from '../server/src/store';
import {CollisionWorld,ensureSafehouses,type MapData,type WorldMeta} from '../shared/src';
const map=JSON.parse(readFileSync('shared/maps/city.json','utf8')) as MapData;
const meta=JSON.parse(readFileSync('client/public/assets/world/world.json','utf8')) as WorldMeta;
afterEach(()=>vi.useRealTimers());
function setup(zone='Industrial Zone'){
 const store=new FileStore(`/tmp/safe-test-${Math.random()}.json`),g=new Game(structuredClone(map),meta,store);
 const s=map.safehouses!.find(b=>b.zone===zone)!.safe;
 const p=new Player('a','Attacker',{head:'default',body:'default'},{send:()=>{},close:()=>{}},s.x,s.y+65,null);
 p.gangId='raiders';p.tag='RAID';p.dir='north';g.players.set(p.id,p);p.infAmmo=true;
 return {g,p,s,store};
}
function swing(g:Game,p:Player,id:string){p.tokens=40;p.equipped=id;p.lastPunch=0;g.handle(p,{t:'attack',dir:'north'});}
function bullets(g:Game){for(let i=0;i<80;i++)(g as any).tickBullets();}
describe('district safehouses',()=>{
 it('has one reachable entrances, exits and walkable assault lanes, and upgrades idempotently',()=>{
  const m=structuredClone(map),w=new CollisionWorld(m,meta);expect(m.safehouses).toHaveLength(1);
  expect(ensureSafehouses(m,meta)).toBe(false);
  for(const b of m.safehouses!){
   expect(w.playerBlocked(b.entrance.x,b.entrance.y),b.name).toBe(false);
   for(let d=40;d<=100;d+=8)expect(w.playerBlocked(b.safe.x,b.safe.y+d),`${b.name} lane ${d}`).toBe(false);
   for(const a of [{x:-55,y:0},{x:55,y:0},{x:0,y:-55}])expect(w.playerBlocked(b.safe.x+a.x,b.safe.y+a.y),b.name).toBe(false);
  }
  for(const b of m.buildings.filter(b=>b.id.startsWith('safehouse'))){expect(meta.building[b.wall]).toBeTruthy();expect(meta.building[b.roof]).toBeTruthy();expect(meta.building[b.door!.piece]).toBeTruthy();}
 });
 it('upgrades an old saved map without replacing unrelated content',()=>{
  const m=JSON.parse(readFileSync('shared/maps/city.json','utf8')) as MapData;
  // Use the pre-upgrade version from the repository fixture created by stripping only this extension.
  const old=structuredClone(m);old.safehouses=undefined;
  old.buildings=old.buildings.filter(b=>!b.id.startsWith('safehouse'));
  old.doors=old.doors.filter(d=>!d.id.startsWith('safehouse'));
  const spawn=structuredClone(old.spawns),buildings=old.buildings.length;
  expect(ensureSafehouses(old,meta)).toBe(true);expect(old.safehouses).toHaveLength(1);
  expect(old.spawns).toEqual(spawn);expect(old.buildings.length).toBe(buildings+1);
 });
 it('50 sword hits capture for the attacker, restore health and ignore friendly hits',()=>{
  const {g,p}=setup();
  for(let i=0;i<49;i++)swing(g,p,'sword');
  expect(g.turf.health('Industrial Zone')).toBe(1);expect(g.baseOwnerId()).toBeFalsy();
  swing(g,p,'sword');expect(g.baseOwnerId()).toBe('raiders');expect(g.turf.health('Industrial Zone')).toBe(50);
  swing(g,p,'sword');expect(g.turf.health('Industrial Zone')).toBe(50);
  p.gangId='rival';p.tag='RIV';swing(g,p,'sword');expect(g.turf.health('Industrial Zone')).toBe(49);
 });
 for(const id of ['pistol','shotgun','flamer','acid','tesla','cryo'])it(`${id} removes exactly one HP per trigger, independent of damage and pellets`,()=>{
  const {g,p}=setup();swing(g,p,id);bullets(g);expect(g.turf.health('Industrial Zone')).toBe(49);
 });
 for(const [dir,dx,dy] of [['north',0,65],['south',0,-75],['east',-75,0],['west',75,0]] as const)it(`sword can attack the safe from ${dir}`,()=>{
  const {g,p,s}=setup();p.x=s.x+dx;p.y=s.y+dy;p.equipped='sword';g.handle(p,{t:'attack',dir});expect(g.turf.health('Industrial Zone')).toBe(49);
 });
 it('grenade blast removes one HP without penetrating cover',()=>{
  const {g,p,s}=setup();(g as any).explode(1,{x:s.x,y:s.y+60,weapon:'launcher'},p);expect(g.turf.health('Industrial Zone')).toBe(49);
  g.world.addRect({x:s.x-50,y:s.y+25,w:100,h:8});
  (g as any).explode(2,{x:s.x,y:s.y+60,weapon:'launcher'},p);expect(g.turf.health('Industrial Zone')).toBe(49);
 });
 it('enforces weapon range, direction, cooldown, walls, death and gang membership',()=>{
  const {g,p,s}=setup();p.gangId=null;swing(g,p,'sword');expect(g.turf.health('Industrial Zone')).toBe(50);
  p.gangId='raiders';p.y=s.y+200;swing(g,p,'sword');expect(g.turf.health('Industrial Zone')).toBe(50);
  p.y=s.y+65;p.equipped='sword';p.lastPunch=0;g.handle(p,{t:'attack',dir:'south'});expect(g.turf.health('Industrial Zone')).toBe(50);
  swing(g,p,'sword');g.handle(p,{t:'attack',dir:'north'});expect(g.turf.health('Industrial Zone')).toBe(49);
  p.deadUntil=Date.now()+10000;swing(g,p,'sword');expect(g.turf.health('Industrial Zone')).toBe(49);p.deadUntil=0;
  g.world.addRect({x:s.x-50,y:s.y+25,w:100,h:8});swing(g,p,'sword');swing(g,p,'pistol');bullets(g);expect(g.turf.health('Industrial Zone')).toBe(49);
 });
 it('captures Industrial Base using the same 50-hit rule',()=>{
  const {g,p}=setup('Industrial Zone');for(let i=0;i<50;i++)swing(g,p,'sword');expect(g.baseOwnerId()).toBe('raiders');expect(g.baseOwnerTag()).toBe('RAID');
 });
 it('persists damaged safes and ownership through restart',async()=>{
  const {g,p,store}=setup();await store.init();const user=await store.createUser('Tester','hash',p.look);const gang=await store.createGang('Raiders','RAID',user.id);p.gangId=gang.id;
  for(let i=0;i<50;i++)swing(g,p,'sword');p.gangId='enemy';swing(g,p,'sword');
  await new Promise(r=>setTimeout(r,600));
  const again=new FileStore((store as any).file);await again.init();const restored=new Game(map,meta,again);await restored.initializeBase();
  expect(restored.baseOwnerId()).toBe(gang.id);expect(restored.turf.health('Industrial Zone')).toBe(49);
 });
});
