import {chromium,webkit} from 'playwright';
import {spawn} from 'node:child_process';
import WebSocket from 'ws';
import {mkdir,mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
const origin='http://127.0.0.1:2568',data=await mkdtemp(tmpdir()+'/urban-safe-');
const server=spawn(process.execPath,['--import','tsx','server/src/index.ts'],{env:{...process.env,PORT:'2568',DEV_COMMANDS:'1',DATA_FILE:data+'/game.json',DATABASE_URL:'',ADMIN_USERS:'BaseTester,BurnTarget'},stdio:'inherit'});
const browsers=[],wait=ms=>new Promise(r=>setTimeout(r,ms));
const send=(page,m)=>page.evaluate(m=>window.__game.scene.net.send(m),m);
const tp=async(page,x,y)=>{await wait(80);await send(page,{t:'chat',text:`/tp ${x} ${y}`});await page.waitForFunction(({x,y})=>Math.abs(window.__game.player().x-x)<3&&Math.abs(window.__game.player().y-y)<3,{x,y});};
try{
 let ready=false;for(let i=0;i<120;i++){try{if((await fetch(origin+'/api/health')).ok){ready=true;break;}}catch{}await wait(250);}assert(ready);
 await mkdir('out/bases',{recursive:true});
 const r=await fetch(origin+'/api/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'BaseTester',password:'qa-safes-only',look:{head:'default',body:'default'}})});assert(r.ok);const account=await r.json();
 const map=await fetch(origin+'/api/map').then(r=>r.json());assert(map.safehouses.length>0,'capturable base present');
 for(const [name,size,mobile,engine] of [['iphone',{width:844,height:390},true,webkit],['iphone-bars',{width:844,height:270},true,webkit],['desktop',{width:1280,height:720},false,chromium]]){
  const browser=await engine.launch({headless:true,...(!mobile?{args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}: {})});browsers.push(browser);
  const context=await browser.newContext({locale:"es-ES",viewport:size,isMobile:mobile,hasTouch:mobile});const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(({token,name})=>{localStorage.setItem('urban.token',token);localStorage.setItem('urban.name',name);localStorage.setItem('urban.help.v1','1');localStorage.setItem('urban.lang','es');},account);
  await page.goto(origin);await page.waitForSelector('.menu.open[data-tab="news"]',{timeout:60000});await page.click('.menu-close');await page.waitForFunction(()=>window.__game?.online());
  await page.evaluate(()=>{window.__events=[];window.__game.scene.net.on(m=>window.__events.push(m));});
  await send(page,{t:'chat',text:'/god'});await wait(100);await send(page,{t:'chat',text:'/arms'});await wait(100);
  if(name==='iphone'){
   await send(page,{t:'chat',text:'/money 10000'});await wait(200);await send(page,{t:'gang',op:'create',name:'Safe Keepers',tag:'SAFE'});await page.waitForFunction(()=>window.__events.some(m=>m.t==='social'&&m.gang));
  }
  for(const [i,b] of map.safehouses.entries()){
   console.log(`${name}: ${b.name}`);
   const entrance=map.doors.find(d=>d.to.x===b.safe.x && d.to.y===b.room.y+15*map.tile);
   assert(entrance,`entrance for ${b.name}`);
   await tp(page,b.entrance.x,b.entrance.y);await wait(250);await page.screenshot({path:`out/bases/${name}-${i}-entrance.png`});
   await send(page,{t:'door',id:entrance.id});await page.waitForFunction(x=>Math.abs(window.__game.player().x-x)<3,b.safe.x);
   if(name==='iphone'&&i===0){
    await send(page,{t:'weapon',op:'equip',id:'sword'});await wait(250);
    for(const d of map.baseGates.filter(d=>d.zone===b.zone&&d.id.endsWith('_0'))){
     console.log('breaching',d.id);const r=d.rect;await tp(page,r.x+r.w/2,r.y+r.h+45);
     assert(await page.evaluate(r=>window.__game.scene.world.playerBlocked(r.x+r.w/2,r.y+r.h/2),r),'Intact gate blocks prediction');
     await page.screenshot({path:`out/bases/iphone-${d.id}-intact.png`});
     for(let hit=0;hit<6;hit++){await send(page,{t:'attack',dir:'north'});await wait(900);}
     await page.waitForFunction(id=>window.__events.filter(m=>m.t==='gates').at(-1)?.list.find(g=>g.id===id)?.open,d.id);
     assert(!(await page.evaluate(r=>window.__game.scene.world.playerBlocked(r.x+r.w/2,r.y+r.h/2),r)),'Breach opens prediction');
     await page.keyboard.down('w');
     try{await page.waitForFunction(y=>window.__game.player().y<y,r.y,{timeout:5000});}finally{await page.keyboard.up('w');}
     assert((await page.evaluate(()=>window.__game.player().y))<r.y,'Walked through the real breach');
     await page.screenshot({path:`out/bases/iphone-${d.id}-broken.png`});
    }
   }
   await tp(page,b.safe.x,b.safe.y+65);await wait(250);
   assert(await page.evaluate(z=>window.__game.scene.turfViews.get(z)?.title.text.includes('/50 HP'),b.zone),'HP label drawn');
   await page.screenshot({path:`out/bases/${name}-${i}-safe.png`});
   if(name==='iphone'&&i===0){
    await send(page,{t:'weapon',op:'equip',id:'sword'});await page.waitForFunction(()=>window.__game.scene.player.weapon==='sword');
    const pad=await page.locator('#attack-pad').boundingBox();await page.touchscreen.tap(pad.x+pad.width/2,pad.y+pad.height*.15);
    await page.waitForFunction(()=>window.__game.scene.turfList.find(t=>t.zone==='Industrial Zone')?.hp===49);
    await wait(900);await send(page,{t:'chat',text:'/ammo'});await wait(100);await send(page,{t:'weapon',op:'equip',id:'pistol'});await wait(200);
    for(let hit=0;hit<49;hit++){await send(page,{t:'attack',dir:'north'});await wait(450);}
    await page.waitForFunction(()=>{let b=window.__game.scene.turfList.find(t=>t.zone==='Industrial Zone');return b?.hp===50&&b?.owner==='SAFE';});
    await page.screenshot({path:'out/bases/iphone-captured.png'});
    const ownedGate=map.baseGates.find(d=>d.zone===b.zone&&d.id.endsWith('entry_1'));assert(ownedGate);
    await tp(page,ownedGate.rect.x+ownedGate.rect.w/2,ownedGate.rect.y+ownedGate.rect.h+40);await wait(250);
    assert.match(await page.locator('.prompt').innerText(),/Tu puerta/);await page.locator('#btns .b-hand').tap();
    await page.waitForFunction(id=>window.__events.filter(m=>m.t==='gates').at(-1)?.list.find(g=>g.id===id)?.open,ownedGate.id);
    await page.screenshot({path:'out/bases/iphone-defender-door.png'});
    // A second real WebSocket client takes a flame hit; no client or server state is fabricated.
    const response=await fetch(origin+'/api/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'BurnTarget',password:'qa-burn-only',look:{head:'default',body:'default'}})});assert(response.ok);const targetAccount=await response.json();
    const targetEvents=[],target=new WebSocket(origin.replace('http','ws')+'/ws');
    target.on('message',raw=>targetEvents.push(JSON.parse(raw.toString())));
    await new Promise((resolve,reject)=>{target.on('open',()=>{target.send(JSON.stringify({t:'hello',token:targetAccount.token}));resolve();});target.on('error',reject);});
    for(let n=0;n<50&&!targetEvents.some(m=>m.t==='welcome');n++)await wait(100);
    const targetId=targetEvents.find(m=>m.t==='welcome')?.you.id;assert(targetId);
    const targetPoint={x:b.safe.x+65,y:b.safe.y+85};target.send(JSON.stringify({t:'chat',text:`/tp ${targetPoint.x} ${targetPoint.y}`}));await wait(250);
    await tp(page,targetPoint.x-80,targetPoint.y);await send(page,{t:'weapon',op:'equip',id:'flamer'});await wait(300);await send(page,{t:'attack',dir:'east'});
    await page.waitForFunction(id=>window.__game.scene.remotes.get(id)?.ch.burning,targetId);
    const hp=targetEvents.filter(m=>m.t==='snap').at(-1).players.find(p=>p.id===targetId).hp;
    await page.screenshot({path:'out/bases/iphone-player-burning.png'});await wait(750);
    assert(targetEvents.filter(m=>m.t==='snap').at(-1).players.find(p=>p.id===targetId).hp<hp,'Afterburn continues after firing stops');
    const waterIndex=map.ground.findIndex(p=>/^water/.test(map.palette[p])&&map.palette[p]!=='water_shore');assert(waterIndex>=0);
    target.send(JSON.stringify({t:'chat',text:`/tp ${(waterIndex%map.width+.5)*map.tile} ${(Math.floor(waterIndex/map.width)+.5)*map.tile}`}));await wait(400);
    assert.equal(targetEvents.filter(m=>m.t==='snap').at(-1).players.find(p=>p.id===targetId).burnUntil,0,'Water extinguishes a real player');target.close();
    await send(page,{t:'chat',text:'/mobs clear'});await wait(100);await send(page,{t:'chat',text:'/mob boss 1'});await wait(300);
    const mobAim=await page.evaluate(r=>{
     const scene=window.__game.scene,list=window.__events.filter(m=>m.t==='mobs').at(-1)?.list??[];
     for(const m of list.filter(m=>m.k==='boss'&&m.x>r.x&&m.x<r.x+r.w&&m.y>r.y&&m.y<r.y+r.h))for(const [dx,dy,dir]of[[-75,0,'east'],[75,0,'west'],[0,-75,'south'],[0,75,'north']]){
      const x=m.x+dx,y=m.y-16+dy;let free=true;for(let t=0;t<=1;t+=.05)if(scene.world.playerBlocked(x-dx*t,y-dy*t)){free=false;break;}if(free)return{id:m.id,x,y,dir};
     }return null;
    },b.room);assert(mobAim,'A free firing line to the spawned combat NPC');
    await tp(page,mobAim.x,mobAim.y);await send(page,{t:'attack',dir:mobAim.dir});
    await page.waitForFunction(id=>window.__game.scene.mobLayer.views.get(id)?.ch.burning,mobAim.id);
    await page.screenshot({path:'out/bases/iphone-npc-burning.png'});
    // Low walls remain intact after capture; the current map can contain a single base.
    const other=map.safehouses[1]??b;await tp(page,other.safe.x,other.room.y+15*map.tile);await send(page,{t:'weapon',op:'equip',id:'grenadier'});await wait(1150);await send(page,{t:'attack',dir:'north'});await page.waitForFunction(()=>window.__events.some(m=>m.t==='swing'&&m.weapon==='grenadier'));await wait(250);
    const lob=await page.evaluate(()=>window.__events.filter(m=>m.t==='swing'&&m.weapon==='grenadier').at(-1));assert(lob&&lob.endY<other.room.y+8*map.tile,'Grenade clears both wall lines');
    await page.screenshot({path:'out/bases/iphone-grenade-over-wall.png'});await wait(800);

   }
   const exit=map.doors.find(d=>d.id===`safehouse_${i}_out`);await tp(page,exit.rect.x+exit.rect.w/2,exit.rect.y-8);await send(page,{t:'door',id:exit.id});
   await page.waitForFunction(({x,y})=>Math.abs(window.__game.player().x-x)<3&&Math.abs(window.__game.player().y-y)<3,b.entrance);
  }
  assert.deepEqual(errors,[],`${name}: no rendering exceptions`);await context.close();await browser.close();
 }
}finally{for(const b of browsers)await b.close();server.kill();}
