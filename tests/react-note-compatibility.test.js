import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
const base='http://127.0.0.1:5199/';
async function ready(server){for(let i=0;i<100;i++){if(server.exitCode!==null)throw Error('preview failed');try{if((await fetch(base)).ok)return;}catch{}await new Promise(r=>setTimeout(r,100));}throw Error('preview timed out');}
test('legacy notes retain mixed list order, formatting and checkbox state', {timeout:90000}, async()=>{
 const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','5199','--strictPort'],{stdio:'ignore'});let browser;
 try {
  await ready(server);browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{localStorage.setItem('todoly_onboarding_done_v1','1');localStorage.setItem('taskbit_v3_clean',JSON.stringify({version:3,tasks:[],routines:[],goals:[],trash:[],notes:[{id:'mixed',title:'قدیمی ترکیبی',content:'<p><b>شروع</b></p><ul><li>اول عادی</li><li><input type="checkbox" checked> دوم تیک‌دار</li><li>سوم عادی</li><li><input type="checkbox"> چهارم بدون تیک</li></ul><input type="checkbox" checked> پنجم مستقل<p>پایان</p>',updatedAt:1}],settings:{userName:'کاربر',userHandle:'@user',dailyGoal:5}}));});
  await page.goto(base+'#/notes'); await page.locator('#notesList .note-item').click();
  const editor=page.locator('#noteEditor'); await editor.waitFor(); const boxes=editor.locator('input[type=checkbox]');
  assert.equal(await boxes.count(),3);assert.equal(await boxes.nth(0).isChecked(),true);assert.equal(await boxes.nth(1).isChecked(),false);assert.equal(await boxes.nth(2).isChecked(),true);
  await page.getByRole('button',{name:'ذخیره یادداشت'}).click();
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('taskbit_v3_clean')).notes[0].content);
  for(const text of ['شروع','اول عادی','دوم تیک‌دار','سوم عادی','چهارم بدون تیک','پنجم مستقل','پایان'])assert.ok(saved.includes(text),`missing ${text}`);
  const positions=['اول عادی','دوم تیک‌دار','سوم عادی','چهارم بدون تیک','پنجم مستقل'].map(x=>saved.indexOf(x));assert.deepEqual(positions,[...positions].sort((a,b)=>a-b));assert.match(saved,/<(b|strong)>/i);
  await page.reload();await page.locator('#notesList .note-item').click();assert.equal(await page.locator('#noteEditor input[type=checkbox]').count(),3);assert.deepEqual(errors,[]);
 } finally {await browser?.close();server.kill('SIGTERM');}
});
