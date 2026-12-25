import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
const base='http://127.0.0.1:5193/';
async function ready(server){for(let i=0;i<100;i++){if(server.exitCode!==null)throw Error('preview failed');try{if((await fetch(base)).ok)return;}catch{}await new Promise(r=>setTimeout(r,100));}throw Error('preview timed out');}
test('React notes and trash retain legacy data, checkbox changes and safe recovery', {timeout:90000}, async()=>{
 const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','5193','--strictPort'],{stdio:'ignore'});let browser;
 try{
  await ready(server);browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://cdn.jsdelivr.net/**',r=>r.abort());
  await page.addInitScript(()=>{localStorage.setItem('todoly_onboarding_done_v1','1');localStorage.setItem('taskbit_v3_clean',JSON.stringify({version:3,tasks:[],routines:[],goals:[],trash:[],notes:[{id:'old-note',title:'یادداشت قدیمی',folder:'کار',content:'<p><input type="checkbox" contenteditable="false"> مورد</p>',updatedAt:1}],settings:{userName:'کاربر',userHandle:'@user',dailyGoal:5}}));});
  await page.goto(base+'#/notes');await page.locator('#notesList .note-item').click();
  const checkbox=page.locator('#noteEditor input[type=checkbox]');await checkbox.check();await page.getByRole('button',{name:'ذخیره یادداشت'}).click();
  let saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('taskbit_v3_clean')));assert.match(saved.notes[0].content,/checked/);assert.equal(saved.notes[0].folder,'کار');
  await page.locator('#notePinBtn').click();assert.equal(await page.locator('#notePinBtn').getAttribute('aria-pressed'),'true');
  await page.locator('#noteTitle').fill('تغییر ذخیره نشده');
  await page.evaluate(()=>{window.__setItem=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw new DOMException('full','QuotaExceededError');};});
  await page.getByRole('button',{name:'ذخیره یادداشت'}).click();assert.match(await page.locator('#toastMsg').innerText(),/ذخیره نشد/);
  saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('taskbit_v3_clean')));assert.equal(saved.notes[0].title,'یادداشت قدیمی');
  await page.evaluate(()=>{Storage.prototype.setItem=window.__setItem;});await page.getByRole('button',{name:'ذخیره یادداشت'}).click();
  await page.locator('#view-notes').getByRole('button',{name:'حذف',exact:true}).click();await page.locator('[data-confirm-accept]').click();
  await page.evaluate(()=>window.switchView('trash'));await page.locator('[data-trash-filter="note"]').click();assert.match(await page.locator('#trashList').innerText(),/تغییر ذخیره نشده/);
  await page.locator('#trashList button[aria-label="بازیابی"]').click();await page.evaluate(()=>window.switchView('notes'));assert.match(await page.locator('#notesList').innerText(),/تغییر ذخیره نشده/);
  await page.locator('#notesList .note-item').click();assert.equal(await page.locator('#noteEditor input[type=checkbox]').isChecked(),true);
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();server.kill('SIGTERM');}
});
