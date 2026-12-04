import type {Game,Player} from './game';
export const BURN_MS=3000,BURN_TICK_MS=600,BURN_DAMAGE=1;
interface Burn {kind:'player'|'mob';id:string|number;from:string;until:number;next:number}
/** Refreshable afterburn; repeated flames never create stacked ticking timers. */
export class BurningWorld {
 private burns=new Map<string,Burn>();
 constructor(private g:Game){}
 ignite(from:Player,kind:Burn['kind'],id:string|number){
  const target=kind==='player'?this.g.players.get(String(id)):this.g.mobs.mobs.get(Number(id));
  if(!target||target.deadUntil||target.hp<=0||this.g.inSafeZone(target.x,target.y)||this.g.world.isWater(target.x,target.y)||('god'in target&&target.god))return;
  const key=kind+':'+id,now=Date.now(),old=this.burns.get(key),until=now+BURN_MS;
  this.burns.set(key,{kind,id,from:from.id,until,next:old?.next??now+BURN_TICK_MS});target.burnUntil=until;
 }
 clear(kind:Burn['kind'],id:string|number){const target=kind==='player'?this.g.players.get(String(id)):this.g.mobs.mobs.get(Number(id));if(target)target.burnUntil=0;this.burns.delete(kind+':'+id);}
 tick(){
  const now=Date.now();for(const b of this.burns.values()){
   const p=this.g.players.get(b.from),target=b.kind==='player'?this.g.players.get(String(b.id)):this.g.mobs.mobs.get(Number(b.id));
   if(!p||!target||target.deadUntil||target.hp<=0||now>=b.until||('god'in target&&target.god)||this.g.inSafeZone(target.x,target.y)||this.g.world.isWater(target.x,target.y)){this.clear(b.kind,b.id);continue;}
   if(now<b.next)continue;b.next=now+BURN_TICK_MS;
   if(b.kind==='mob'){this.g.mobs.damage(p,this.g.mobs.mobs.get(Number(b.id))!,BURN_DAMAGE);continue;}
   const victim=this.g.players.get(String(b.id))!,dmg=this.g.dmgTo(p,victim,BURN_DAMAGE,false);victim.hp=Math.max(0,victim.hp-dmg);
   this.g.broadcastNear(victim.x,victim.y,{t:'hit',target:victim.id,from:p.id,dmg,hp:victim.hp});
   if(!victim.hp){p.kills++;this.g.addWanted(p);this.g.addXp(p,40);this.g.kill(victim);this.clear('player',victim.id);}
  }
 }
}
