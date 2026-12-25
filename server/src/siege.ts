import {GATE_REBUILD_MS,WEAPONS,type BaseGate,type GateState} from '@urban/shared';
import type {Game,Player} from './game';
export class SiegeWorld {
 private states=new Map<string,GateState>();
 constructor(private g:Game){}
 sync(){for(const d of this.g.map.baseGates??[]){let s=this.states.get(d.id);if(!s){s={id:d.id,hp:d.maxHp,maxHp:d.maxHp,open:false,rebuildAt:0};this.states.set(d.id,s);}if(!s.open)this.g.world.barriers.set(d.id,d.rect);else this.g.world.barriers.delete(d.id);}}
 list(){this.sync();return [...this.states.values()];}
 message(){return {t:'gates' as const,list:this.list()};}
 at(x:number,y:number){this.sync();return (this.g.map.baseGates??[]).find(d=>!this.states.get(d.id)!.open&&x>=d.rect.x-12&&x<=d.rect.x+d.rect.w+12&&y>=d.rect.y-2&&y<=d.rect.y+d.rect.h+12);}
 hit(d:BaseGate,p:Player,weapon:string,hits:Set<string>,factor=1){
  if(this.g.inSafeZone(d.rect.x+d.rect.w/2,d.rect.y+d.rect.h/2))return;
  const key='gate:'+d.id;if(hits.has(key))return;hits.add(key);
  const s=this.states.get(d.id)!;if(s.open)return;
  s.hp=Math.max(0,s.hp-Math.max(1,Math.round((WEAPONS[weapon]?.damage??12)*.7*factor)));
  if(!s.hp){s.open=true;s.rebuildAt=Date.now()+GATE_REBUILD_MS;this.g.world.barriers.delete(d.id);p.conn.send({t:'notice',text:'Puerta destruida. ¡Avanza a la siguiente sala!'});this.g.intro.event(p,'base');}
  this.g.broadcast(this.message());
 }
 blast(x:number,y:number,radius:number,p:Player,weapon:string,hits:Set<string>){
  this.sync();for(const d of this.g.map.baseGates??[]){
   if(this.states.get(d.id)!.open)continue;
   const r=d.rect,tx=Math.max(r.x-12,Math.min(r.x+r.w+12,x)),ty=Math.max(r.y-2,Math.min(r.y+r.h+12,y)),dist=Math.hypot(tx-x,ty-y);if(dist>radius)continue;
   let clear=true;for(let t=0;t<dist;t+=4)if(this.g.world.playerBlocked(x+(tx-x)*t/dist,y+(ty-y)*t/dist,d.id)){clear=false;break;}
   if(clear)this.hit(d,p,weapon,hits,1-.5*dist/radius);
  }
 }
 use(p:Player,id:string){
  this.sync();const d=this.g.map.baseGates?.find(d=>d.id===id);if(!d||p.deadUntil||p.carOf)return;
  const r=d.rect,dist=Math.hypot(Math.max(r.x-p.x,0,p.x-r.x-r.w),Math.max(r.y-p.y,0,p.y-r.y-r.h));if(dist>85)return;
  const owner=d.zone==='Industrial Zone'?this.g.baseOwnerId():this.g.turf.owners[d.zone]?.gangId;
  if(!owner||owner!==p.gangId){p.conn.send({t:'notice',text:'Puerta enemiga: atácala para abrir una brecha.'});return;}
  const s=this.states.get(id)!;s.open=true;s.rebuildAt=Date.now()+5000;this.g.world.barriers.delete(id);this.g.broadcast(this.message());
 }
 tick(){
  this.sync();const now=Date.now();let changed=false;
  for(const d of this.g.map.baseGates??[]){const s=this.states.get(d.id)!;if(!s.open||now<s.rebuildAt)continue;
   const r=d.rect;if([...this.g.players.values(),...this.g.mobs.mobs.values()].some(p=>!p.deadUntil&&p.x>r.x-30&&p.x<r.x+r.w+30&&p.y>r.y-30&&p.y<r.y+r.h+30)){s.rebuildAt=now+1000;continue;}
   s.open=false;s.hp=s.maxHp;s.rebuildAt=0;changed=true;
  }
  if(changed)this.g.broadcast(this.message());
 }
}
