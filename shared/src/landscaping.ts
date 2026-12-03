import {CollisionWorld} from './collision';
import {homeAreaAt} from './housing';
import type {MapData,WorldMeta} from './types';

/** Repair street-tree placement on both generated and previously saved maps. Homes are untouched. */
export function tidyStreetTrees(map:MapData,meta:WorldMeta):number {
 const trees=map.objects.filter(o=>meta.objects[o.type]?.kind==='tree' && homeAreaAt(map,o.x,o.y)<0);
 const treeSet=new Set(trees),fixed=map.objects.filter(o=>!treeSet.has(o));
 const world=new CollisionWorld({...map,objects:fixed},meta),placed:typeof trees=[];
 const valid=(x:number,y:number)=>{
  const tile=map.palette[map.ground[Math.floor(y/map.tile)*map.width+Math.floor(x/map.tile)]] ?? '';
  if(!/^(grass|dirt|sand|sidewalk|pavers|plaza|cobble|brick_paving)/.test(tile) || world.playerBlocked(x,y))return false;
  if(map.doors.some(d=>Math.hypot(x-(d.rect.x+d.rect.w/2),y-(d.rect.y+d.rect.h/2))<80))return false;
  if(map.shops?.some(s=>Math.hypot(x-s.x,y-s.y)<72))return false;
  return !placed.some(o=>Math.hypot(o.x-x,o.y-y)<64);
 };
 let changed=0;
 for(const o of trees){
  if(valid(o.x,o.y)){placed.push(o);continue;}
  let spot:{x:number;y:number}|null=null;
  for(let r=map.tile;r<=map.tile*4 && !spot;r+=map.tile)for(let k=0;k<8;k++){
   const x=Math.round(o.x+Math.cos(k*Math.PI/4)*r),y=Math.round(o.y+Math.sin(k*Math.PI/4)*r);
   if(valid(x,y)){spot={x,y};break;}
  }
  changed++;if(spot)placed.push({...o,...spot});
 }
 map.objects=[...fixed,...placed];return changed;
}
