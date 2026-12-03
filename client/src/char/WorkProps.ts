import Phaser from "phaser";
import type { Dir } from "@urban/shared";

/** Work objects and hands share the character's feet coordinate system. */
export class WorkProps {
  private item: Phaser.GameObjects.Image;
  private hand: Phaser.GameObjects.Sprite;
  private support: Phaser.GameObjects.Sprite;
  readonly objects: Phaser.GameObjects.GameObject[];
  constructor(scene:Phaser.Scene) {
    this.item=scene.add.image(0,0,"job_pizza_box").setVisible(false);
    this.hand=scene.add.sprite(0,0,"hands",0).setVisible(false);
    this.support=scene.add.sprite(0,0,"hands",0).setVisible(false);
    this.objects=[this.item,this.hand,this.support];
  }
  update(carry:"pizza"|"trashpick"|undefined,dir:Dir,bob:number,reach:number,visible:boolean){
    const show=!!carry && visible;
    for(const obj of [this.item,this.hand,this.support])obj.setVisible(show);
    if(!show)return;
    const d=["south","north","west","east"].indexOf(dir);
    const side=dir==="west"?-1:1, vertical=dir==="north"||dir==="south";
    if(carry==="pizza"){
      const x=vertical?0:side*16,y=(dir==="north"?-34:-25)+bob;
      this.item.setTexture("job_pizza_box").setOrigin(.5).setDisplaySize(32,23).setRotation(0).setFlipX(dir==="west").setPosition(x,y);
      this.hand.setFrame(5*4+d).setPosition(x-11,y+7);
      this.support.setFrame(5*4+d).setPosition(x+11,y+7);
    }else{
      const x=vertical?12:side*12,y=-23+bob;
      const angle=dir==="north"?-Math.PI/2:dir==="south"?Math.PI/2:dir==="west"?Math.PI:0;
      this.item.setTexture("job_trashpick").setOrigin(.12,.5).setDisplaySize(43+reach*8,12).setFlipX(false).setRotation(angle).setPosition(x,y);
      this.hand.setFrame(3*4+d).setPosition(x,y);
      this.support.setVisible(false);
    }
  }
}
