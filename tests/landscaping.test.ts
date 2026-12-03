import {it,expect} from 'vitest';
import {tidyStreetTrees,type MapData,type WorldMeta} from '../shared/src';
it('moves road trees to paving, spaces trunks and is idempotent',()=>{
 const m={tile:48,width:12,height:12,palette:['sidewalk1','asphalt'],ground:Array(144).fill(0),objects:[{type:'tree',x:240,y:240},{type:'tree',x:242,y:242}],decals:[],buildings:[],doors:[],zones:[],spawns:[],labels:[]} as MapData;
 m.ground[5*12+5]=1;
 const meta={objects:{tree:{kind:'tree',w:70,h:90,body:[20,10],file:'tree.png'}}} as WorldMeta;
 expect(tidyStreetTrees(m,meta)).toBe(2);expect(m.objects).toHaveLength(2);
 for(const o of m.objects)expect(m.ground[Math.floor(o.y/48)*12+Math.floor(o.x/48)]).toBe(0);
 expect(Math.hypot(m.objects[0].x-m.objects[1].x,m.objects[0].y-m.objects[1].y)).toBeGreaterThanOrEqual(64);
 expect(tidyStreetTrees(m,meta)).toBe(0);
});
