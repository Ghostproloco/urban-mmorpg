import Phaser from "phaser";
import type { MapData } from "@urban/shared";

/** Decorative city traffic; wheels are independent rotating sprites. */
export class CityMotion {
  private cars:{node:Phaser.GameObjects.Container;wheels:Phaser.GameObjects.Image[];lane:number;offset:number;sign:number}[]=[];
  private waters=new Map<string,Phaser.GameObjects.Graphics>();
  constructor(private scene:Phaser.Scene,private map:MapData){

    // Use only continuous asphalt lanes. Custom maps without these roads get no traffic.
    for(let row=0;row<4;row++){
      const lane=(3+row*22+4.5)*map.tile;
      if(lane>=map.height*map.tile)continue;
      const y=Math.floor(lane/map.tile);
      if(Array.from({length:90},(_,i)=>map.palette[map.ground[y*map.width+i+4]]??"").some(name=>!/(asphalt|road|crosswalk)/.test(name)))continue;
      const body=scene.add.image(0,-29,"job_car").setOrigin(.5,1);
      const rear=scene.add.image(-34,-39,"job_wheel"),front=scene.add.image(33,-39,"job_wheel");   // arch centres of the 108x52 car sprite
      const shadow=scene.add.ellipse(0,-29,100,13,0,0.28);
      const node=scene.add.container(0,lane,[shadow,body,rear,front]);
      if(row%2)node.setScale(-1,1);
      this.cars.push({node,wheels:[rear,front],lane,offset:row*831,sign:row%2?-1:1});
    }
  }
  update(time:number){
    const left=3*this.map.tile,right=Math.min(98,this.map.width-3)*this.map.tile,span=right-left;
    for(const car of this.cars){
      const pos=((time/1000*78+car.offset)%span+span)%span;
      car.node.setPosition(car.sign===1?left+pos:right-pos,car.lane).setDepth(car.lane);
      for(const wheel of car.wheels)wheel.setRotation(time/1000*7.8);
    }
    for(const water of this.waters.values())water.clear();
    for(const fountain of this.map.objects.filter(o=>o.type==="fountain")){
      const x=fountain.x,y=fountain.y,key=`${x},${y}`;
      let water=this.waters.get(key);if(!water){water=this.scene.add.graphics().setDepth(y+0.1);this.waters.set(key,water);}
      // Ripples stay inside the basin; falling droplets follow the existing water streams.
      for(let i=0;i<3;i++){
        const phase=(time/1300+i/3)%1;
        water.lineStyle(1,0xc3f6ff,(1-phase)*.55).strokeEllipse(x,y-38,28+phase*66,9+phase*15);
      }
      for(let i=0;i<12;i++){
        const phase=(time/700+i/12)%1,a=i*Math.PI*2/12;
        const px=x+Math.cos(a)*(12+phase*22),py=y-86+phase*45+Math.sin(a)*8;
        water.fillStyle(i%2?0xa9edff:0xffffff,.8).fillRect(Math.round(px),Math.round(py),2,3);
      }
    }
  }
}
