import {describe,it,expect,vi,afterEach} from 'vitest';
import {Game,Player} from '../server/src/game';
import {FileStore} from '../server/src/store';
import {WEAPONS,type MapData,type WorldMeta} from '../shared/src';
afterEach(()=>vi.useRealTimers());
function setup(){vi.useFakeTimers();const map={tile:48,width:30,height:30,palette:['asphalt','water1'],ground:Array(900).fill(0),objects:[],buildings:[],decals:[],doors:[],labels:[],spawns:[{x:300,y:300}],zones:[]} as MapData;
 const g=new Game(map,{objects:{}}as WorldMeta,new FileStore(`/tmp/burn-${Math.random()}.json`)),p=new Player('p','Alpha',{head:'default',body:'default'},{send:()=>{},close:()=>{}},300,300,null),t=new Player('t','Target',p.look,p.conn,360,300,null);g.players.set('p',p);g.players.set('t',t);p.dir='east';p.equipped='flamer';return{g,p,t};}
describe('BRASA afterburn',()=>{
 it('a confirmed flame hit ignites a player, ticks after the shot and expires without stacking',()=>{
  const {g,p,t}=setup();g.handle(p,{t:'attack',dir:'east'});for(let i=0;i<20;i++)(g as any).tickBullets();expect(t.burnUntil).toBe(Date.now()+3000);const hp=t.hp;
  vi.advanceTimersByTime(600);g.burning.tick();expect(t.hp).toBe(hp-2);
  g.burning.ignite(p,'player',t.id);g.burning.ignite(p,'player',t.id);vi.advanceTimersByTime(600);g.burning.tick();expect(t.hp).toBe(hp-4);
  vi.advanceTimersByTime(3000);g.burning.tick();expect(t.burnUntil).toBe(0);
 });
 it('burns combat NPCs and awards their normal reward once when afterburn kills them',()=>{
  const {g,p}=setup();g.mobs.spawnNear('thug',360,300);const mob=[...g.mobs.mobs.values()][0];mob.x=360;mob.y=316;mob.hp=19;
  g.handle(p,{t:'attack'});for(let i=0;i<20;i++)(g as any).tickBullets();expect(mob.burnUntil).toBeGreaterThan(0);expect(mob.hp).toBe(1);
  vi.advanceTimersByTime(600);g.burning.tick();expect(mob.hp).toBe(0);expect(p.npcKills).toBe(1);const money=p.money;g.burning.tick();expect(p.money).toBe(money);
 });
 it('cover prevents ignition and friendly reload/ammo rules remain enforced',()=>{
  const {g,p,t}=setup();g.world.addRect({x:330,y:260,w:10,h:100});g.handle(p,{t:'attack'});for(let i=0;i<40;i++)(g as any).tickBullets();expect(t.burnUntil).toBe(0);expect(t.hp).toBe(100);expect(p.ammo.flamer).toBe(WEAPONS.flamer.magazine-1);
  g.handle(p,{t:'attack'});expect(p.ammo.flamer).toBe(WEAPONS.flamer.magazine-1);
 });
 it('safe zones, water and god mode extinguish existing burns',()=>{
  const {g,p,t}=setup();for(const mode of ['safe','water','god']){
   g.burning.ignite(p,'player',t.id);expect(t.burnUntil).toBeGreaterThan(0);
   if(mode==='safe')g.map.zones.push({name:'Safe',safe:true,x:350,y:280,w:50,h:50});if(mode==='water')(g.world as any).isWater=()=>true;if(mode==='god')t.god=true;
   const hp=t.hp;vi.advanceTimersByTime(600);g.burning.tick();expect(t.hp).toBe(hp);expect(t.burnUntil).toBe(0);
   g.map.zones=[];(g.world as any).isWater=()=>false;t.god=false;
  }
 });
 it('afterburn credits a player kill once and cannot follow a respawn',()=>{
  const {g,p,t}=setup();t.hp=1;g.burning.ignite(p,'player',t.id);vi.advanceTimersByTime(600);g.burning.tick();expect(t.hp).toBe(0);expect(t.deaths).toBe(1);expect(p.kills).toBe(1);expect(t.burnUntil).toBe(0);g.burning.tick();expect(p.kills).toBe(1);
 });
});
