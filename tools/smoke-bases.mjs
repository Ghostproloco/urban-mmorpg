import {chromium,webkit} from 'playwright';
import {spawn} from 'node:child_process';
import {mkdir,mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
const origin='http://127.0.0.1:2568',data=await mkdtemp(tmpdir()+'/urban-safe-');
const server=spawn(process.execPath,['--import','tsx','server/src/index.ts'],{env:{...process.env,PORT:'2568',DEV_COMMANDS:'1',DATA_FILE:data+'/game.json',DATABASE_URL:''},stdio:'inherit'});
const browsers=[],wait=ms=>new Promise(r=>setTimeout(r,ms));
const send=(page,m)=>page.evaluate(m=>window.__game.scene.net.send(m),m);
const tp=async(page,x,y)=>{await wait(80);await send(page,{t:'chat',text:`/tp ${x} ${y}`});await page.waitForFunction(({x,y})=>Math.abs(window.__game.player().x-x)<3&&Math.abs(window.__game.player().y-y)<3,{x,y});};
try{
 let ready=false;for(let i=0;i<120;i++){try{if((await fetch(origin+'/api/health')).ok){ready=true;break;}}catch{}await wait(250);}assert(ready);
 await mkdir('out/bases',{recursive:true});
 const r=await fetch(origin+'/api/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'BaseTester',password:'qa-safes-only',look:{head:'default',body:'default'}})});assert(r.ok);const account=await r.json();
 const map=await fetch(origin+'/api/map').then(r=>r.json());assert.equal(map.safehouses.length,5);
 for(const [name,size,mobile,engine] of [['iphone',{width:844,height:390},true,webkit],['iphone-bars',{width:844,height:270},true,webkit],['desktop',{width:1280,height:720},false,chromium]]){
  const browser=await engine.launch({headless:true,...(!mobile?{args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}: {})});browsers.push(browser);
  const context=await browser.newContext({viewport:size,isMobile:mobile,hasTouch:mobile});const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(({token,name})=>{localStorage.setItem('urban.token',token);localStorage.setItem('urban.name',name);localStorage.setItem('urban.help.v1','1');},account);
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
   }
   const exit=map.doors.find(d=>d.id===`safehouse_${i}_out`);await tp(page,exit.rect.x+exit.rect.w/2,exit.rect.y-8);await send(page,{t:'door',id:exit.id});
   await page.waitForFunction(({x,y})=>Math.abs(window.__game.player().x-x)<3&&Math.abs(window.__game.player().y-y)<3,b.entrance);
  }
  assert.deepEqual(errors,[],`${name}: no rendering exceptions`);await context.close();await browser.close();
 }
}finally{for(const b of browsers)await b.close();server.kill();}
