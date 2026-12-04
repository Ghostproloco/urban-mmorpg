import Phaser from 'phaser';
import type {MapData,CollisionWorld,GateState} from '@urban/shared';
export class GateLayer {
 private views=new Map<string,{image:Phaser.GameObjects.Image;label:Phaser.GameObjects.Text}>();
 private states:GateState[]=[];
 constructor(private scene:Phaser.Scene,private map:MapData,private world:()=>CollisionWorld){}
 apply(states:GateState[]){this.states=states;this.rebind();
  for(const d of this.map.baseGates??[]){const s=states.find(s=>s.id===d.id);if(!s)continue;const r=d.rect;let v=this.views.get(d.id);
   if(!v){const image=this.scene.add.image(r.x+r.w/2,r.y+r.h,'obj_ad_vault_door').setOrigin(.5,1).setDisplaySize(r.w,r.h).setDepth(r.y+r.h+1);
    const label=this.scene.add.text(r.x+r.w/2,r.y+r.h+12,'',{fontFamily:'Inter, sans-serif',fontSize:'16px',color:'#ffe5a0',backgroundColor:'#101a28dd',padding:{x:4,y:3}}).setOrigin(.5).setDepth(r.y+r.h+2);v={image,label};this.views.set(d.id,v);}
   v.image.setVisible(!s.open).setTint(s.hp<=s.maxHp/3?0xee9977:0xffffff);
   v.label.setText(s.open?(s.hp===0?'BRECHA ABIERTA':'PASO ABIERTO'):`PUERTA ${s.hp}/${s.maxHp}`).setAlpha(s.open?.55:1);
  }
 }
 rebind(){for(const d of this.map.baseGates??[]){const s=this.states.find(s=>s.id===d.id);if(s?.open)this.world().barriers.delete(d.id);else this.world().barriers.set(d.id,d.rect);}}
 nearest(x:number,y:number){return (this.map.baseGates??[]).find(d=>!this.states.find(s=>s.id===d.id)?.open&&Math.hypot(Math.max(d.rect.x-x,0,x-d.rect.x-d.rect.w),Math.max(d.rect.y-y,0,y-d.rect.y-d.rect.h))<80);}
}
