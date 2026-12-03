import { TRASH_CAPACITY, TRASH_REWARD } from "@urban/shared";
export class Recycler {
  private root=document.createElement("div");
  private summary:HTMLElement;
  private sell:HTMLButtonElement;
  count=()=>0;
  onSell=()=>{};
  onOpenChange=(_open:boolean)=>{};
  constructor(){
    this.root.className="recycler-dialog";
    this.root.innerHTML='<section role="dialog" aria-modal="true" aria-label="Milo, recycler"><button class="recycler-close" aria-label="Close recycler">×</button><h2>Milo · Recycling Depot</h2><p>Bring me the rubbish you collect. I pay $15 for each bag.</p><p class="recycler-summary"></p><button class="recycler-sell"></button><p class="muted">The trash picker is free. Use the hand near street trash, stay close until the pickup finishes, then return here.</p></section>';
    this.summary=this.root.querySelector(".recycler-summary")!;
    this.sell=this.root.querySelector(".recycler-sell")!;
    this.sell.onclick=()=>this.onSell();
    this.root.querySelector(".recycler-close")!.addEventListener("click",()=>this.close());
    this.root.addEventListener("click",e=>{if(e.target===this.root)this.close();});
    document.addEventListener("keydown",e=>{if(e.key==="Escape" && this.isOpen())this.close();});
    document.body.append(this.root);
  }
  isOpen(){return this.root.classList.contains("open");}
  open(){this.root.classList.add("open");this.refresh();this.onOpenChange(true);}
  close(){this.root.classList.remove("open");this.onOpenChange(false);}
  refresh(){const n=this.count();this.summary.textContent=`Your bag: ${n}/${TRASH_CAPACITY} · Value: $${n*TRASH_REWARD}`;this.sell.textContent=n?`Sell ${n} bags · $${n*TRASH_REWARD}`:"Your bag is empty";this.sell.disabled=!n;}
}
