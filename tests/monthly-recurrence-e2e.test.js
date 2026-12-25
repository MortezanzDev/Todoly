import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
const base='http://127.0.0.1:5202/';
async function ready(server){for(let i=0;i<100;i++){if(server.exitCode!==null)throw Error('preview failed');try{if((await fetch(base)).ok)return;}catch{}await new Promise(r=>setTimeout(r,100));}throw Error('preview timed out');}
test('monthly task is saved, completed and recreated on the next Persian month', {timeout:90000},async()=>{
 const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','5202','--strictPort'],{stdio:'ignore'});let browser;
 try {
  await ready(server);browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
  const context=await browser.newContext({viewport:{width:900,height:900},timezoneId:'Asia/Tehran'}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{localStorage.setItem('todoly_onboarding_done_v1','1');localStorage.setItem('test-clock',localStorage.getItem('test-clock')||'2026-04-21T12:00:00+03:30');const NativeDate=Date;window.Date=class extends NativeDate{constructor(...args){super(...(args.length?args:[localStorage.getItem('test-clock')]));}static now(){return new NativeDate(localStorage.getItem('test-clock')).valueOf();}};});
  await page.goto(base+'#/tasks');await page.waitForSelector('#view-tasks.active');await page.evaluate(()=>window.openTaskModal());
  await page.locator('#taskTitle').fill('تکرار ماهانه شمسی');await page.locator('#taskRepeat-button').click();await page.locator('#tdSelectList [role=option]').filter({hasText:'ماهانه'}).click();await page.locator('#taskModal form').evaluate(el=>el.requestSubmit());
  let tasks=await page.evaluate(()=>JSON.parse(localStorage.getItem('taskbit_v3_clean')).tasks);assert.equal(tasks[0].dueDate,'2026-04-21');assert.equal(tasks[0].recurrenceDay,1);
  await page.locator('#fullTaskList .check-btn').first().click();assert.match(await page.locator('#toastMsg').innerText(),/۱ خرداد/);
  await page.evaluate(()=>localStorage.setItem('test-clock','2026-05-22T12:00:00+03:30'));await page.reload();await page.waitForSelector('#view-tasks.active');
  tasks=await page.evaluate(()=>JSON.parse(localStorage.getItem('taskbit_v3_clean')).tasks);const active=tasks.find(t=>t.title==='تکرار ماهانه شمسی'&&!t.completed);assert.ok(active);assert.equal(active.dueDate,'2026-05-22');assert.equal(active.recurrenceDay,1);assert.deepEqual(errors,[]);await context.close();
 }finally{await browser?.close();server.kill('SIGTERM');}
});
