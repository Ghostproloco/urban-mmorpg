import type {MapData,Rect,WorldMeta} from './types';
export const SIEGE_LAYOUT='base-siege-v1', GATE_HP=60, GATE_REBUILD_MS=45000;
export interface BaseGate {id:string;zone:string;rect:Rect;maxHp:number}
export interface GateState {id:string;hp:number;maxHp:number;open:boolean;rebuildAt:number}
export const inRect=(x:number,y:number,r:Rect)=>x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h;
/** Upgrade existing bases in place, keeping their entrances, original floor art and ownership keys. */
export function ensureBaseSiege(map:MapData,meta:WorldMeta):boolean {
 if(map.art?.includes(SIEGE_LAYOUT))return false;
 const T=map.tile,pal=(n:string)=>{let i=map.palette.indexOf(n);if(i<0){i=map.palette.length;map.palette.push(n);}return i;};
 map.baseGates=[];map.lowWalls=[];
 for(const [i,b]of(map.safehouses??[]).entries()){
  const r=b.room,tx=r.x/T,ty=r.y/T;
  const wall=['bssteel','bsbrick','bsconcrete','bsneon','bscontainer'][i%5];
  const floor=['fl_bs_steel','fl_bs_carpet','fl_bs_concrete','fl_bs_checker','fl_bs_rubber'][i%5];
  const tile=(x:number,y:number,n:string)=>{map.ground[(ty+y)*map.width+tx+x]=pal(meta.ground[n]?n:'fl_tile_dark');};
  // Repaint only the room interior, so saved maps receive exactly the same navigable layout.
  for(let y=2;y<17;y++)for(let x=1;x<18;x++)tile(x,y,floor);
  map.objects=map.objects.filter(o=>!inRect(o.x,o.y,r));
  const obj=(type:string,x:number,y:number)=>{if(meta.objects[type])map.objects.push({type,x:r.x+x*T,y:r.y+y*T});};
  obj(meta.objects.bs_safe_0?'bs_safe_0':'safe',9.5,5);obj('bs_banner',9.5,2.9);
  for(const [type,x,y]of [['bs_rack_0',3,3.8],['bs_rack_2',16,3.8],['bs_lockers',3,6.8],['bs_locker',16,6.8],['bs_crates',2,15.8],['bs_barrel_red',17,15.8],['bs_sandbags_0',6,11.8],['bs_sandbags_0',13,11.8],['bs_floodlight',1.8,10.8],['bs_floodlight',17.2,10.8]] as const)obj(type,x,y);
  const barrier=(row:number,gaps:number[],prefix:string)=>{
   for(let x=1;x<18;x++)for(let y=0;y<2;y++)if(!gaps.some(g=>x===g||x===g+1))tile(x,row+y,`wall_in_${wall}_${y?'b':'t'}`);
   map.lowWalls!.push({x:r.x+T,y:r.y+row*T,w:17*T,h:2*T});
   gaps.forEach((g,j)=>map.baseGates!.push({id:`gate_${i}_${prefix}_${j}`,zone:b.zone,maxHp:GATE_HP,rect:{x:r.x+g*T,y:r.y+row*T,w:2*T,h:2*T}}));
  };
  // Two breach options into the corridor, then a second gate into the vault chamber.
  barrier(12,i%2?[4,13]:[3,14],'entry');barrier(8,[9],'vault');
  for(const x of [6,12]){
   for(let y=3;y<=6;y++)tile(x,y,`wall_in_${wall}_b`);
   map.lowWalls.push({x:r.x+x*T,y:r.y+3*T,w:T,h:4*T});
  }
  map.labels=map.labels.filter(l=>!inRect(l.x,l.y,r));
  map.labels.push({x:r.x+9.5*T,y:r.y+15*T,text:'ROMPE UNA PUERTA PARA AVANZAR'}, {x:r.x+9.5*T,y:r.y+7.3*T,text:'CÁMARA DE LA CAJA FUERTE'});
 }
 map.art=[...(map.art??[]),SIEGE_LAYOUT];return true;
}
