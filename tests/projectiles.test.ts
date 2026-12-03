import {describe,it,expect,vi,afterEach} from 'vitest';
import {Game,Player} from '../server/src/game';
import {FileStore} from '../server/src/store';
import {WEAPONS,type MapData,type WorldMeta,type ServerMsg} from '../shared/src';
afterEach(()=>vi.useRealTimers());
function setup(){
 const map={tile:48,width:40,height:30,palette:['asphalt'],ground:Array(1200).fill(0),objects:[],decals:[],buildings:[],zones:[],doors:[],shops:[],labels:[],spawns:[{x:300,y:300}]} as MapData;
 const g=new Game(map,{objects:{}} as WorldMeta,new FileStore('/tmp/projectiles-test.json'));
 const got:ServerMsg[]=[];const conn={send:(m:ServerMsg)=>got.push(m),close:()=>{}};
 const p=new Player('a','Alpha',{head:'default',body:'default'},conn,300,300,null);p.dir='east';g.players.set(p.id,p);
 const target=new Player('b','Bravo',p.look,conn,680,300,null);g.players.set(target.id,target);
 return {g,p,target,got};
}
describe('weapon projectiles',()=>{
 for(const id of ['shotgun','pump','drum'])it(`${id} emits five spread pellets for one shell`,()=>{
  const {g,p,got}=setup();p.equipped=id;p.ammo[id]=6;g.handle(p,{t:'attack'});
  const shots=got.filter(m=>m.t==='swing' && m.from===p.id); // broadcasts arrive once for each nearby player
  const unique=new Map(shots.map(m=>[m.t==='swing'?m.projectile:0,m]));
  expect(unique.size).toBe(5);expect(p.ammo[id]).toBe(5);
  const ys=[...unique.values()].map(m=>m.t==='swing'?m.endY:0);expect(Math.min(...ys)).toBeLessThan(300);expect(Math.max(...ys)).toBeGreaterThan(300);
 });
 it('grenade waits for landing and damages multiple targets with falloff',()=>{
  vi.useFakeTimers();const {g,p,target,got}=setup();p.equipped='launcher';
  const other=new Player('c','Charlie',p.look,target.conn,730,300,null);g.players.set(other.id,other);
  g.handle(p,{t:'attack'});(g as any).tickBullets();expect(target.hp).toBe(100);
  vi.advanceTimersByTime(WEAPONS.launcher.flightMs!);(g as any).tickBullets();
  expect(target.hp).toBe(5);expect(other.hp).toBeGreaterThan(target.hp);expect(other.hp).toBeLessThan(100);expect(got.some(m=>m.t==='blast')).toBe(true);
 });
 it('blast respects safe zones and cover',()=>{
  const {g,p,target}=setup();g.map.zones.push({name:'Safe',x:670,y:290,w:30,h:30,safe:true});
  (g as any).explode(1,{x:660,y:300,weapon:'launcher'},p);expect(target.hp).toBe(100);
  g.map.zones=[];g.world.addRect({x:665,y:270,w:8,h:60});
  (g as any).explode(2,{x:650,y:300,weapon:'launcher'},p);expect(target.hp).toBe(100);
 });
});

describe('directional attack input', () => {
 for (const [dir, x, y] of [['north',300,270], ['south',300,330], ['west',270,300], ['east',330,300]] as const) {
  it(`turns and hits ${dir} without a preceding move packet`, () => {
   const {g,p,target}=setup(); target.x=x; target.y=y; p.dir='east';
   g.handle(p,{t:'attack',dir});
   expect(p.dir).toBe(dir); expect(target.hp).toBe(88);
  });
 }
 it('ignores malformed directions without damage or consuming cooldown', () => {
  const {g,p,target}=setup(); target.x=330;
  g.handle(p,{t:'attack',dir:'diagonal'} as any);
  expect(target.hp).toBe(100); expect(p.lastPunch).toBe(0);
 });
 it('still enforces cooldown when the aim changes', () => {
  const {g,p,target}=setup(); target.x=330;
  g.handle(p,{t:'attack',dir:'east'}); g.handle(p,{t:'attack',dir:'west'});
  expect(target.hp).toBe(88); expect(p.dir).toBe('east');
 });
});
