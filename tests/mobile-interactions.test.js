import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const base='http://127.0.0.1:5198/';
async function waitForServer(server) { for(let i=0;i<100;i++){if(server.exitCode!==null)throw Error('preview failed');try{if((await fetch(base)).ok)return;}catch{}await new Promise(r=>setTimeout(r,100));}throw Error('preview timed out'); }

test('mobile draft guards, save sound, folder counts and persistent actions', {timeout:90000}, async()=>{
 const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','5198','--strictPort'],{stdio:'ignore'});let browser;
 try {
  await waitForServer(server);
  browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:320,height:700},hasTouch:true,isMobile:true});
  await page.addInitScript(()=>{
    localStorage.setItem('todoly_onboarding_done_v1','1');
    localStorage.setItem('todoly_sound_v2','true'); window.__tones=0;
    class FakeAudio {constructor(){this.state='running';this.currentTime=0;this.destination={};} resume(){return Promise.resolve();}createOscillator(){window.__tones++;return {type:'',frequency:{setValueAtTime(){}},connect(){},start(){},stop(){}};}createGain(){return {gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){}};}}
    window.AudioContext=FakeAudio;window.webkitAudioContext=FakeAudio;
  });
  const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.locator('#mobileQuickAdd').click(); await page.locator('[data-quick-add-option=task]').click();
  await page.locator('#taskTitle').fill('تست محافظت');
  await page.locator('#taskExtra summary').click();
  await page.locator('#taskModal .modal').evaluate(el=>el.scrollTop=el.scrollHeight);
  const modal=await page.locator('#taskModal .modal').boundingBox(), save=await page.locator('#taskModal [type=submit]').boundingBox();
  assert.ok(save.y>=modal.y && save.y+save.height<=modal.y+modal.height+1);
  await page.locator('#taskModal button[aria-label="بستن"]').click();await page.locator('[data-confirm-cancel]').click();
  assert.equal(await page.locator('#taskTitle').inputValue(),'تست محافظت');
  await page.locator('#taskModal form').evaluate(f=>f.requestSubmit());
  assert.ok(await page.evaluate(()=>window.__tones>0));
  assert.match(await page.locator('#toastMsg').innerText(),/ذخیره شد/);
  assert.equal(await page.locator('#taskModal').evaluate(e=>e.classList.contains('open')),false);
  await page.locator('#mobileQuickAdd').click(); await page.locator('[data-quick-add-option=task]').click(); await page.locator('#taskTitle').fill('خطای ذخیره');
  await page.evaluate(()=>{window.__setItem=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw new DOMException('full','QuotaExceededError');};});
  await page.locator('#taskModal form').evaluate(f=>f.requestSubmit());
  assert.equal(await page.locator('#taskModal').evaluate(e=>e.classList.contains('open')),true);
  assert.match(await page.locator('#toastMsg').innerText(),/ذخیره نشد/);
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('taskbit_v3_clean')).tasks.length),1);
  await page.evaluate(()=>{Storage.prototype.setItem=window.__setItem;});
  await page.locator('#taskModal button[aria-label="بستن"]').click();await page.locator('[data-confirm-accept]').click();
  await page.evaluate(()=>window.switchView('notes'));
  await page.getByRole('button',{name:'+ یادداشت جدید',exact:true}).click();await page.evaluate(()=>window.openFolderForm());await page.locator('#newFolderName').fill('پوشه آزمایشی');
  await page.locator('#folderModal button[aria-label="بستن"]').click();await page.locator('[data-confirm-cancel]').click();
  assert.equal(await page.locator('#folderModal').evaluate(e=>e.classList.contains('open')),true);
  await page.locator('#newFolderForm').evaluate(f=>f.requestSubmit());
  await page.locator('#noteTitle').fill('یادداشت یک');await page.locator('#noteEditor').fill('متن');
  await page.getByRole('button',{name:'ذخیره یادداشت',exact:true}).click();
  assert.match(await page.locator('#noteFolderFilter').innerText(),/پوشه آزمایشی.*۱/);
  await page.getByRole('button',{name:'+ یادداشت جدید',exact:true}).click();await page.locator('#noteTitle').fill('یادداشت دو');
  await page.locator('#noteFolder').selectOption('پوشه آزمایشی');
  await page.getByRole('button',{name:'ذخیره یادداشت',exact:true}).click();assert.match(await page.locator('#noteFolderFilter').innerText(),/پوشه آزمایشی.*۲/);
  await page.evaluate(()=>window.switchView('settings'));await page.locator('#setName').fill('تغییر ذخیره نشده');
  await page.locator('[data-mobile-view="tasks"]').click();await page.locator('[data-confirm-cancel]').click();assert.equal(await page.locator('#view-settings').isVisible(),true);
  await page.getByRole('button', { name: 'ذخیره تنظیمات' }).click();assert.match(await page.locator('#toastMsg').innerText(),/تنظیمات ذخیره شد/);
  const err=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);assert.equal(err,false);assert.deepEqual(errors,[]);
 } finally {await browser?.close();server.kill('SIGTERM');}
});
