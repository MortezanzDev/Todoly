import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
const base='http://127.0.0.1:5192/';
async function ready(server) { for(let i=0;i<100;i++){if(server.exitCode!==null)throw Error('preview failed');try{if((await fetch(base)).ok)return;}catch{}await new Promise(r=>setTimeout(r,100));}throw Error('preview timed out'); }

test('React notes toolbar retains selections, formatting and checklist on save', {timeout:90000}, async()=>{
  const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','5192','--strictPort'],{stdio:'ignore'}); let browser;
  try {
    await ready(server);
    browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
    const page=await browser.newPage({viewport:{width:900,height:900}}); const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>localStorage.setItem('todoly_onboarding_done_v1','1'));
    await page.route('https://cdn.jsdelivr.net/**',r=>r.abort());
    await page.goto(base+'#/notes'); await page.waitForSelector('#view-notes.active');
    await page.locator('#noteTitle').fill('یادداشت آزمایشی');
    await page.locator('#noteEditor').fill('متن آزمایشی');
    await page.locator('#noteEditor').evaluate(el=>{const range=document.createRange();range.selectNodeContents(el);const sel=window.getSelection();sel.removeAllRanges();sel.addRange(range);});
    await page.getByRole('button',{name:'پررنگ',exact:true}).click();
    assert.match(await page.locator('#noteEditor').innerHTML(),/<(b|strong)>/i);
    await page.locator('#noteEditor').evaluate(el=>{const r=document.createRange();r.selectNodeContents(el);r.collapse(false);const sel=window.getSelection();sel.removeAllRanges();sel.addRange(r);});
    await page.getByRole('button',{name:'☑ چک‌لیست'}).click();
    assert.equal(await page.locator('#noteEditor input[type=checkbox]').count(),1);
    await page.getByRole('button',{name:'ذخیره یادداشت',exact:true}).click();
    const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('taskbit_v3_clean')).notes[0]);
    assert.match(saved.content,/<(b|strong)>/i); assert.match(saved.content,/checkbox/);
    await page.reload(); await page.waitForSelector('#view-notes.active');
    await page.locator('#notesList .note-item').first().click();
    assert.match(await page.locator('#noteEditor').innerHTML(),/<(b|strong)>/i);
    assert.equal(await page.locator('#noteEditor input[type=checkbox]').count(),1);
    assert.deepEqual(errors,[]);
  } finally { await browser?.close();server.kill('SIGTERM'); }
});
