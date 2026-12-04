import {describe,it,expect,vi,afterEach} from 'vitest';
import {readFileSync} from 'node:fs';
import {Game,Player} from '../server/src/game';
import {FileStore} from '../server/src/store';
import {CollisionWorld,ensureBaseSiege,WEAPONS,type MapData,type WorldMeta} from '../shared/src';
const map=JSON.parse(readFileSync('shared/maps/city.json','utf8')) as MapData,meta=JSON.parse(readFileSync('client/public/assets/world/world.json','utf8')) as WorldMeta;
afterEach(()=>vi.useRealTimers());
function setup(){const g=new Game(structuredClone(map),meta,new FileStore(`/tmp/siege-${Math.random()}.json`));const d=g.map.baseGates![0],r=d.rect;
 const p=new Player('a','Alpha',{head:'default',body:'default'},{send:()=>{},close:()=>{}},r.x+r.w/2,r.y+r.h+45,null);g.players.set(p.id,p);p.gangId='raid';p.tag='RAID';p.infAmmo=true;p.dir='north';return{g,p,d};}
const attack=(g:Game,p:Player,id:string)=>{p.equipped=id;p.tokens=40;p.lastPunch=0;g.handle(p,{t:'attack',dir:'north'});};
function canReachVault(w:CollisionWorld,b:NonNullable<MapData['safehouses']>[number]){
 const T=map.tile,start=15*19+9,goal=6*19+9,queue=[start],seen=new Set(queue);
 while(queue.length){const n=queue.shift()!;if(n===goal)return true;const x=n%19,y=Math.floor(n/19);for(const [dx,dy]of[[0,1],[0,-1],[1,0],[-1,0]]){const nx=x+dx,ny=y+dy,k=ny*19+nx;if(nx<1||nx>17||ny<2||ny>16||seen.has(k)||w.playerBlocked(b.room.x+(nx+.5)*T,b.room.y+(ny+.85)*T))continue;seen.add(k);queue.push(k);}}
 return false;
}
describe('base breach layout',()=>{
 it('blocks entry with intact gates and offers a connected flanking route after a breach in every base',()=>{
  const w=new CollisionWorld(map,meta);expect(map.baseGates).toHaveLength(15);
  for(const b of map.safehouses!){expect(canReachVault(w,b),b.name).toBe(false);for(const d of map.baseGates!.filter(d=>d.zone===b.zone))w.barriers.delete(d.id);expect(canReachVault(w,b),b.name).toBe(true);}
  expect(ensureBaseSiege(structuredClone(map),meta)).toBe(false);
 });
 it('upgrades a saved pre-siege map without changing entrances, other halls or spawn points',()=>{
  const old=structuredClone(map);old.art=old.art!.filter(a=>a!=='base-siege-v1');delete old.baseGates;delete old.lowWalls;
  const entrances=structuredClone(old.doors),spawns=structuredClone(old.spawns),halls=old.objects.filter(o=>/^ad_|^ev_/.test(o.type));
  expect(ensureBaseSiege(old,meta)).toBe(true);expect(old.baseGates).toHaveLength(15);expect(old.doors).toEqual(entrances);expect(old.spawns).toEqual(spawns);expect(old.objects.filter(o=>/^ad_|^ev_/.test(o.type))).toEqual(halls);
 });
 it('swords damage the nearest gate, respect cooldown and open the collision only at zero',()=>{
  const {g,p,d}=setup();attack(g,p,'sword');const hp=g.siege.list().find(s=>s.id===d.id)!.hp;expect(hp).toBe(49);
  g.handle(p,{t:'attack',dir:'north'});expect(g.siege.list().find(s=>s.id===d.id)!.hp).toBe(hp);
  for(let i=0;i<5;i++)attack(g,p,'sword');expect(g.siege.list().find(s=>s.id===d.id)).toMatchObject({open:true,hp:0});expect(g.world.barriers.has(d.id)).toBe(false);
 });
 it('five shotgun pellets count as one attack against a gate',()=>{
  const {g,p,d}=setup();attack(g,p,'shotgun');for(let i=0;i<80;i++)(g as any).tickBullets();expect(g.siege.list().find(s=>s.id===d.id)!.hp).toBe(47);
 });
 it('a defender can use a nearby gate; enemies and remote requests cannot open it',()=>{
  const {g,p,d}=setup();g.turf.owners[d.zone]={gangId:'def',tag:'DEF'};
  if(d.zone==='Industrial Zone')(g as any).baseOwner='def';
  g.handle(p,{t:'gate',id:d.id});expect(g.world.barriers.has(d.id)).toBe(true);
  p.gangId='def';p.y+=200;g.handle(p,{t:'gate',id:d.id});expect(g.world.barriers.has(d.id)).toBe(true);
  p.y-=200;g.handle(p,{t:'gate',id:d.id});expect(g.world.barriers.has(d.id)).toBe(false);
 });
 it('gates rebuild after 45 seconds, deferring closure while a player occupies the opening',()=>{
  vi.useFakeTimers();const {g,p,d}=setup();for(let i=0;i<6;i++)attack(g,p,'sword');
  p.x=d.rect.x+30;p.y=d.rect.y+30;vi.advanceTimersByTime(45000);g.siege.tick();expect(g.world.barriers.has(d.id)).toBe(false);
  p.y=d.rect.y+d.rect.h+100;vi.advanceTimersByTime(1100);g.siege.tick();expect(g.siege.list().find(s=>s.id===d.id)).toMatchObject({hp:60,open:false});expect(g.world.barriers.has(d.id)).toBe(true);
 });
 it('ordinary bullets stop at walls while grenades arc over low walls and intact gates',()=>{
  vi.useFakeTimers();const {g,p}=setup(),b=g.map.safehouses![0];p.x=b.safe.x;p.y=b.room.y+15*48;
  const target=new Player('b','Bravo',p.look,p.conn,p.x,p.y-380,null);g.players.set(target.id,target);
  attack(g,p,'pistol');for(let i=0;i<100;i++)(g as any).tickBullets();expect(target.hp).toBe(100);
  attack(g,p,'launcher');const shots=[...(g as any).bullets.values()];expect(shots[0].y).toBe(p.y-WEAPONS.launcher.range);
  (g as any).tickBullets();expect(target.hp).toBe(100);vi.advanceTimersByTime(850);(g as any).tickBullets();expect(target.hp).toBeLessThan(100);
 });
 it('arcing grenades cannot leave a base through its outer wall or explode through a wall on the wrong side',()=>{
  const {g,p}=setup(),b=g.map.safehouses![0];p.x=b.room.x+2*48;p.y=b.room.y+6*48;p.equipped='launcher';g.handle(p,{t:'attack',dir:'west'});
  expect([...(g as any).bullets.values()][0].x).toBeGreaterThan(b.room.x+48);
  const t=new Player('b','Bravo',p.look,p.conn,b.room.x+9.5*48,b.room.y+7*48,null);g.players.set(t.id,t);
  (g as any).explode(9,{x:t.x,y:b.room.y+10.5*48,weapon:'launcher'},p);expect(t.hp).toBe(100);
 });
});
