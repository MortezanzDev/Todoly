import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
const base='http://127.0.0.1:5200/';
async function ready(server){for(let i=0;i<100;i++){if(server.exitCode!==null)throw Error('preview failed');try{if((await fetch(base)).ok)return;}catch{}await new Promise(r=>setTimeout(r,100));}throw Error('preview timed out');}
const centerDelta=element=>{const button=element.getBoundingClientRect(),svg=element.querySelector('svg')?.getBoundingClientRect();return svg?Math.abs(button.y+button.height/2-svg.y-svg.height/2):null;};
test('form icons are centered and routine controls have equal vertical spacing', {timeout:90000},async()=>{
 const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','5200','--strictPort'],{stdio:'ignore'});let browser;
 try {
  await ready(server);browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
  for(const width of [320,390,1440]){
   const page=await browser.newPage({viewport:{width,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.addInitScript(()=>localStorage.setItem('todoly_onboarding_done_v1','1'));await page.goto(base);await page.waitForSelector('#view-dashboard.active');
   await page.evaluate(()=>window.openTaskModal()); await page.waitForTimeout(300);
   for(const selector of ['#taskCat-button','#taskRepeat-button','#taskPrio-button','#taskModal .jalali-trigger']){
    const delta=await page.locator(selector).first().evaluate(centerDelta);assert.ok(delta!==null && delta<1,`${selector}: ${delta}px at ${width}`);
   }
   await page.keyboard.press('Escape');await page.evaluate(()=>window.switchView('pomodoro'));await page.waitForSelector('#view-pomodoro.active');
   const pomo=await page.locator('#pomoPickerButton').evaluate(centerDelta);assert.ok(pomo!==null&&pomo<1,`pomo: ${pomo}px at ${width}`);
   await page.evaluate(()=>window.switchView('routines'));await page.waitForSelector('#view-routines.active');
   if(width<=640){
    const gaps=await page.evaluate(()=>{const a=document.querySelector('#routineItemTitle').parentElement.getBoundingClientRect(),b=document.querySelector('#routineItemCat').getBoundingClientRect(),c=document.querySelector('#routineItemPrio').getBoundingClientRect(),d=[...document.querySelectorAll('#view-routines button')].find(x=>x.textContent.trim()==='ذخیره روتین').getBoundingClientRect();return [b.top-a.bottom,c.top-b.bottom,d.top-c.bottom]});
    assert.ok(gaps.every(g=>Math.abs(g-10)<1),`routine gaps ${gaps} at ${width}`);
   }
   for(const id of ['routineItemCat','routineItemPrio']){
    const position=await page.locator('#'+id).evaluate(el=>getComputedStyle(el).backgroundPositionY);assert.equal(position,'50%');
   }
   assert.deepEqual(errors,[]);await page.close();
  }
 }finally{await browser?.close();server.kill('SIGTERM');}
});
