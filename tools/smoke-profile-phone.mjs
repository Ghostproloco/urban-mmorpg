import { chromium, webkit } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';

const origin='http://127.0.0.1:2567';
const server=spawn(process.execPath,['--import','tsx','server/src/index.ts'],{env:{...process.env,PORT:'2567',DEV_COMMANDS:'1'},stdio:'inherit'});
const browsers=[];
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function send(page,msg){await page.evaluate(m=>window.__game.scene.net.send(m),msg);}
async function openHome(page){await page.click('.menu-btn');await page.waitForSelector('.menu.open[data-tab="home"]');}
async function assertHud(page,touch){
 const selectors=['.hud-top','.hud-tools','.menu-btn','.weapon-dock',...(touch?['#joy','#attack-pad','#btns .b-hand']:[])];
 const rectangles=[];
 for(const selector of selectors){
  const box=await page.locator(selector).boundingBox();assert(box,`${selector} is visible`);rectangles.push({selector,...box});
  assert(box.x>=-1 && box.y>=-1 && box.x+box.width<=page.viewportSize().width+1 && box.y+box.height<=page.viewportSize().height+1,`${selector} fits visible viewport`);
 }
 for(let i=0;i<rectangles.length;i++)for(let j=i+1;j<rectangles.length;j++){
  const a=rectangles[i],b=rectangles[j];
  const overlap=Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x)>1 && Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y)>1;
  assert(!overlap,`${a.selector} overlaps ${b.selector}`);
 }
 const hpHeight=await page.locator('.hp-fill').evaluate(e=>e.getBoundingClientRect().height);assert(hpHeight>=10,'Health fill must be visibly tall');
 assert(await page.locator('.admin-toggle').isVisible(),'Authorized admin keeps the admin shortcut');
 const admin=await page.locator('.admin-toggle').boundingBox(),health=await page.locator('.hud-top').boundingBox();
 assert(admin.x>=health.x+health.width || admin.y>=health.y+health.height || admin.x+admin.width<=health.x || admin.y+admin.height<=health.y,'Admin shortcut must not overlap health');
 assert(!(await page.locator('.mini-wrap').isVisible()),'Map is folded by default');
 assert((await page.locator('.dock-equip.selected').count())>=1,'Current weapon must be in a visible shortcut');
}
try{
 let ready=false;for(let i=0;i<120;i++){try{if((await fetch(origin+'/api/health')).ok){ready=true;break;}}catch{}await wait(250);}assert(ready,'server ready');
 await mkdir('out/profile-phone',{recursive:true});
 const r=await fetch(origin+'/api/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'LayoutAdmin',password:'layout-test-only',look:{head:'default',body:'default'}})});
 assert(r.ok,'temporary test account');const account=await r.json();
 const cb=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});browsers.push(cb);
 const wb=await webkit.launch({headless:true});browsers.push(wb);
 const map=await fetch(origin+'/api/map').then(r=>r.json());const zone=map.zones.find(z=>z.name==='Industrial Zone');
 for(const [name,viewport,touch,browser] of [
  ['iphone-safari-bars',{width:844,height:270},true,wb],
  ['iphone-small',{width:568,height:250},true,wb],
  ['iphone-full',{width:844,height:390},true,wb],
  ['desktop',{width:1280,height:720},false,cb],
 ]){
  const context=await browser.newContext({locale:"es-ES",viewport,hasTouch:touch,isMobile:touch,deviceScaleFactor:touch?2:1});
  const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(({token,name})=>{localStorage.setItem('urban.help.v1','1');localStorage.setItem('urban.lang','es');localStorage.setItem('urban.token',token);localStorage.setItem('urban.name',name);},account);
  await page.goto(origin);await page.waitForSelector('.menu.open[data-tab="news"]',{timeout:60000});await page.click('.menu-close');
  await page.waitForFunction(()=>window.__game?.online());await assertHud(page,touch);
  await page.screenshot({path:`out/profile-phone/${name}-hud.png`});
  await openHome(page);assert.equal(await page.locator('.phone-app').count(),19);
  assert.equal(await page.locator('.phone-apps').evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length),3);
  await page.screenshot({path:`out/profile-phone/${name}-phone.png`});
  await page.click('[data-app="account"]');await page.waitForSelector('.account-admin');
  await page.click('.phone-back');await page.click('[data-app="profile"]');await page.waitForSelector('.player-panel.open');
  assert.match(await page.locator('.citizen-rows').innerText(),/Tiempo/);
  await page.screenshot({path:`out/profile-phone/${name}-profile.png`});
  await page.click('.profile-tabs [data-page="1"]');assert.match(await page.locator('.citizen-rows').innerText(),/Bajas/);
  await page.click('.footer-achievements');assert((await page.locator('.citizen-achievement').count())>0);
  await page.click('.profile-footer .footer-back');
  if(name==='iphone-safari-bars'){
   await page.evaluate(()=>{window.__qaEvents=[];window.__game.scene.net.on(m=>window.__qaEvents.push(m));});
   await send(page,{t:'chat',text:'/arms'});await page.waitForFunction(()=>window.__qaEvents.some(m=>m.t==='arsenal'&&m.owned.includes('cryo')));
   await wait(100);await send(page,{t:'chat',text:'/god'});await wait(100);await send(page,{t:'chat',text:`/tp ${zone.x+5*map.tile} ${zone.y+11*map.tile}`});await wait(150);
   for(const [id,title] of [['flamer','BRASA F-40'],['acid','VÍBORA A-12'],['tesla','ARCO T-24'],['grenadier','Lanzagranadas MGL-6'],['cryo','CERO K-20']]){
    await page.locator('.dock-edit').first().click();await page.locator('.weapon-choice').filter({hasText:title}).click();
    await page.waitForFunction(id=>window.__game.scene.player.weapon===id,id);
    await assertHud(page,true);
    const pad=await page.locator('#attack-pad').boundingBox();
    for(const [dir,dx,dy] of [['north',0,-.35],['east',.35,0],['south',0,.35],['west',-.35,0]]){
     await wait(id==='grenadier'?1150:id==='acid'?580:250);
     await page.touchscreen.tap(pad.x+pad.width*(.5+dx),pad.y+pad.height*(.5+dy));
     await page.waitForFunction(({id,dir})=>window.__game.scene.player.held.weapon.texture.key===`wp_${id}_${dir}`,{id,dir});
    }
    await page.screenshot({path:`out/profile-phone/weapon-${id}.png`});
    await page.waitForFunction(id=>window.__qaEvents.some(m=>m.t==='swing'&&m.weapon===id),id);
    assert(await page.evaluate(()=>window.__game.scene.audio.context?.state==='running'),'Web Audio running after touch');
    const ammo=await page.evaluate(id=>window.__qaEvents.filter(m=>m.t==='arsenal'&&m.equipped===id).at(-1)?.ammo,id);assert(ammo!==undefined);
    const before=await page.locator('.dock-reload').evaluate(e=>{window.__reloadButton=e;return e.textContent;});assert(before.length>0);
    await page.click('.dock-reload');assert(await page.locator('.dock-reload').evaluate(e=>e===window.__reloadButton),'Ammunition updates retain the tapped button');
   }
   await page.setViewportSize({width:740,height:260});await wait(250);await assertHud(page,true);
   await page.screenshot({path:'out/profile-phone/safari-resize.png'});
  }
  assert.deepEqual(errors,[],`${name}: uncaught errors`);await context.close();
 }
}finally{for(const browser of browsers)await browser.close();server.kill();}
