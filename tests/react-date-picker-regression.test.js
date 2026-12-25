import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
const base = 'http://127.0.0.1:5198/';
async function ready(server) { for (let i=0;i<100;i++){if(server.exitCode!==null)throw Error('preview failed');try{if((await fetch(base)).ok)return;}catch{}await new Promise(r=>setTimeout(r,100));}throw Error('preview timed out'); }
test('selected date stays legible on hover and navigation icons and weekdays are aligned', {timeout:90000}, async()=>{
 const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','5198','--strictPort'],{stdio:'ignore'}); let browser;
 try {
  await ready(server); browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
  for (const width of [390,1440]) for (const theme of ['dark','light']) {
   const page=await browser.newPage({viewport:{width,height:900}}); const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.addInitScript(theme=>{localStorage.setItem('todoly_onboarding_done_v1','1');localStorage.setItem('todoly_appearance_v1',theme);},theme);
   await page.goto(base); await page.waitForSelector('#view-dashboard.active');
   await page.evaluate(()=>window.openTaskModal()); await page.locator('#taskModal .jalali-trigger').first().click();
   const day=page.locator('#jalaliDays button').filter({hasText:/^۵$/}); await day.click(); await page.locator('#taskModal .jalali-trigger').first().click();
   const selected=page.locator('#jalaliDays button.selected'); assert.equal(await selected.innerText(),'۵');
   const style=async()=>selected.evaluate(el=>{const s=getComputedStyle(el);return {color:s.color,bg:s.backgroundColor};});
   await page.mouse.move(1,1); await page.waitForTimeout(300); const normal=await style();
   await selected.hover(); await page.waitForTimeout(300); const hovered=await style();
   assert.deepEqual(hovered,normal,`selected date changed on hover (${theme}, ${width}px)`);
   const contrast=await selected.evaluate(el=>{const c=s=>s.match(/[\d.]+/g).slice(0,3).map(n=>{n=Number(n)/255;return n<=0.04045?n/12.92:((n+0.055)/1.055)**2.4;});const s=getComputedStyle(el),l=x=>{const [r,g,b]=c(x);return .2126*r+.7152*g+.0722*b;},a=l(s.color),b=l(s.backgroundColor);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);});
   assert.ok(contrast>=4.5,`contrast ${contrast} (${theme}, ${width}px)`);
   for (const nav of await page.locator('.jalali-nav-btn').all()) {
    const rect=await nav.evaluate(el=>{const b=el.getBoundingClientRect(),s=el.querySelector('svg').getBoundingClientRect();return {x:Math.abs(b.x+b.width/2-s.x-s.width/2),y:Math.abs(b.y+b.height/2-s.y-s.height/2)};});
    assert.ok(rect.x<1 && rect.y<1,`misaligned icon: ${JSON.stringify(rect)}`);
   }
   const alignment=await page.evaluate(()=>{const w=[...document.querySelectorAll('.jalali-weekdays span')].map(x=>x.getBoundingClientRect()),d=[...document.querySelectorAll('.jalali-days>*')].slice(0,7).map(x=>x.getBoundingClientRect());return w.map((x,i)=>Math.abs(x.x+x.width/2-d[i].x-d[i].width/2));});
   assert.ok(alignment.every(x=>x<1),`misaligned weekdays: ${alignment}`);assert.deepEqual(errors,[]);await page.close();
  }
 } finally {await browser?.close();server.kill('SIGTERM');}
});
