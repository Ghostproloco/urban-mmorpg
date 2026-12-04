import type { MapData, Rect, WorldMeta } from './types';
import { CollisionWorld } from './collision';
import { growMap } from './housing';

export const SAFE_HP = 50;
/** one gang base for now (the Industrial Base); more districts can be added here later */
export const BASE_DISTRICTS = ['Industrial Zone'] as const;
export interface Safehouse { zone: string; name: string; entrance: {x:number;y:number}; safe: {x:number;y:number}; room: Rect }
/** Add small district bunkers and independent battle rooms without replacing existing shops or homes. */
export function ensureSafehouses(map: MapData, meta: WorldMeta): boolean {
  if (map.safehouses?.length === BASE_DISTRICTS.length) return false;
  if (map.safehouses?.length) throw new Error('Incomplete safehouse map');
  const T=map.tile, x0=map.width+2;
  growMap(map,x0+21,Math.max(map.height,114));
  const pal=(name:string)=>{let i=map.palette.indexOf(name);if(i<0){i=map.palette.length;map.palette.push(name);}return i;};
  const set=(x:number,y:number,n:string)=>{map.ground[y*map.width+x]=pal(n);};
  map.safehouses=[];
  for(const [i,zone] of BASE_DISTRICTS.entries()) {
    const z=map.zones.find(z=>z.name===zone); if(!z) throw new Error(`Missing district ${zone}`);
    const world=new CollisionWorld({...map, objects:[]},meta), choices:{x:number;y:number;score:number}[]=[];
    // Choose a compact plot inside the district; never cover an existing building or a door arrival.
    for(let y=Math.ceil(z.y/T);y+3<=(z.y+z.h)/T;y++)for(let x=Math.ceil(z.x/T);x+3<=(z.x+z.w)/T;x++){
      let ok=true;
      for(let dy=0;dy<3&&ok;dy++)for(let dx=0;dx<3;dx++){
        const n=map.palette[map.ground[(y+dy)*map.width+x+dx]];
        if(!/^(grass|dirt|concrete|pavers|plaza|arm_gravel|sidewalk_dark|cobble|asphalt|parking)/.test(n)||world.boxBlocked((x+dx)*T,(y+dy)*T,T,T)){ok=false;break;}
      }
      if(map.doors.some(d=>d.to.x>x*T&&d.to.x<(x+3)*T&&d.to.y>y*T&&d.to.y<(y+3)*T))ok=false;
      if(ok)choices.push({x,y,score:Math.hypot((x+2)*T-z.x-z.w/2,(y+2)*T-z.y-z.h/2)});
    }
    choices.sort((a,b)=>a.score-b.score);
    const hq=(zone as string)==='Eastside'?map.buildings.find(b=>b.sign==='HQ'):undefined;
    const oldDoor=hq?map.doors.find(d=>d.id===`door_${hq.id}`):undefined;
    const loc=hq?{x:hq.x,y:hq.y}:choices[0]; if(!loc) throw new Error(`No clear bunker plot in ${zone}`);
    // Clear only loose props in the chosen plot; existing buildings and all shop entrances remain intact.
    map.objects=map.objects.filter(o=>{const a=meta.objects[o.type];if(!a)return true;return o.x+a.w/2<=loc.x*T||o.x-a.w/2>=(loc.x+3)*T||o.y<=loc.y*T||o.y-a.h>=(loc.y+3)*T;});
    const name=zone==='Industrial Zone'?'Industrial Base':`${zone} Base`;
    const bx=loc.x,by=loc.y,id=`safehouse_${i}`, entrance=oldDoor?{x:oldDoor.rect.x+oldDoor.rect.w/2,y:oldDoor.rect.y+30}:{x:(bx+1.5)*T,y:(by+2)*T+28};
    if(!hq)map.buildings.push({id,x:bx,y:by,w:3,h:2,facade:1,wall:'wall_dark',roof:'roof_flat',flat:true,windows:[],door:{piece:'door_double_dark',x:1.5*T-(meta.building.door_double_dark?.w??48)/2},sign:'BASE'});
    if(!hq)for(let dx=0;dx<3;dx++)set(bx+dx,by+2,'sidewalk_dark');
    const ry=2+i*22, room={x:x0*T,y:ry*T,w:19*T,h:18*T};
    for(let dy=0;dy<18;dy++)for(let dx=0;dx<19;dx++){
      const edge=dx===0||dx===18||dy===17;
      set(x0+dx,ry+dy,edge?'wall_in_edge':dy<2?`wall_in_${i%2?'brick_black':'concrete'}_${dy?'b':'t'}`:i%2?'fl_walnut':'fl_tile_dark');
    }
    const safe={x:(x0+9.5)*T,y:(ry+5)*T};
    const obj=(type:string,dx:number,dy:number)=>map.objects.push({type,x:(x0+dx)*T,y:(ry+dy)*T});
    obj('safe',9.5,5);
    // Cover on the flanks leaves the central assault lane and all four sides of the safe accessible.
    for(const dx of [4,14]){obj('crate_stack',dx,9);obj('crate',dx,10);obj('arm_locker',dx,3.8);}
    obj('arm_rack_rifles',3,5);obj('arm_rack_pistols',16,5);
    obj('lamp_floor',2,14);obj('lamp_floor',17,14);
    const entry={x:(x0+9.5)*T,y:(ry+15)*T};
    if(oldDoor){oldDoor.to={...entry,dir:'north'};oldDoor.label=`Entrar · ${name}`;}
    map.doors.push(...(oldDoor?[]:[{id:`${id}_in`,rect:{x:entrance.x-26,y:(by+2)*T-2,w:52,h:26},to:{...entry,dir:'north'},label:`Entrar · ${name}`} as import('./types').Door]),
      {id:`${id}_out`,rect:{x:entry.x-40,y:(ry+16)*T,w:80,h:T},to:{...entrance,dir:'south'},label:'Volver al distrito'});
    map.rooms??=[];map.rooms.push({...room,title:name});
    map.zones.push({...room,name});
    map.labels.push({x:entrance.x,y:entrance.y-150,text:`${name.toUpperCase()} · BASE`},
      {x:entry.x,y:(ry+13)*T,text:'CAJA FUERTE · 50 HP · 1 POR IMPACTO'},
      {x:entry.x,y:(ry+16.5)*T,text:'SALIDA AL DISTRITO'});
    map.safehouses.push({zone,name,entrance,safe,room});
  }
  return true;
}
