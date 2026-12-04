import { chromium, webkit } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
const dir = await mkdtemp(join(tmpdir(),'urban-auth-layout-'));
const origin='http://127.0.0.1:2581', server=spawn(process.execPath,['--import','tsx','server/src/index.ts'],{env:{...process.env,PORT:'2581',DATA_FILE:join(dir,'dev.json')},stdio:'inherit'});
const browsers=[];
try {
 for(let i=0;i<100;i++){try{if((await fetch(origin+'/api/health')).ok)break;}catch{}await new Promise(r=>setTimeout(r,100));}
 await mkdir('out/auth',{recursive:true});
 for(const [engine,name] of (process.env.AUTH_LAYOUT_CHROMIUM_ONLY === "1" ? [[chromium,"chromium"]] : [[chromium,"chromium"],[webkit,"webkit"]])) {
  const browser=await engine.launch({headless:true});browsers.push(browser);
  for(const viewport of [{width:844,height:390},{width:844,height:270},{width:568,height:250}]) {
   const context=await browser.newContext({viewport,hasTouch:true,isMobile:true,locale:'es-ES'}), page=await context.newPage();
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   // Only runtime configuration is mocked, solely to inspect an enabled form. This does not claim Google OAuth works.
   await page.route('**/api/auth/config',route=>route.fulfill({json:{firebase:{projectId:'demo-urban-city',apiKey:'demo-key',authDomain:'localhost',appId:'demo-app'}}}));
   await page.goto(origin);await page.locator('#l-google').waitFor({state:'visible'});
   for(const selector of ['#l-google','#l-email','#l-link','#l-reset','#l-pass','#l-login','#a-guest']) {
    await page.locator(selector).scrollIntoViewIfNeeded();
    const b=await page.locator(selector).boundingBox();assert(b,`${selector} visible`);
    assert(b.x>=0&&b.x+b.width<=viewport.width+1&&b.y>=0&&b.y+b.height<=viewport.height+1,`${selector} reachable in ${name} ${viewport.width}x${viewport.height}`);
   }
   await page.locator('#l-link').check();await page.locator('#l-legacy-pass').waitFor({state:'visible'});
   await page.locator('#l-google').scrollIntoViewIfNeeded();await page.screenshot({path:`out/auth/${name}-${viewport.width}-${viewport.height}.png`});
   assert.deepEqual(errors,[]);await context.close();
  }
  // Unconfigured installations retain working legacy login and guest access.
  const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
  await page.goto(origin);assert.equal(await page.locator('#l-google').isVisible(),false);
  await page.locator('#a-guest').click();await page.waitForFunction(()=>window.__game?.online(),{timeout:60000});await page.close();
 }
 console.log(`Auth layout passed in ${process.env.AUTH_LAYOUT_CHROMIUM_ONLY === '1' ? 'Chromium only' : 'Chromium and WebKit'}: 844x390, 844x270, 568x250; legacy guest still connects. Real Google OAuth not exercised.`);
} finally {for(const browser of browsers)await browser.close();server.kill('SIGTERM');await rm(dir,{recursive:true,force:true});}
