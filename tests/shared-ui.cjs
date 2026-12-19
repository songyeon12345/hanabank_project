// The default test is fully offline. The opt-in live check only edits its own temporary note.
const assert = require('node:assert/strict');
const {chromium} = require('playwright-core');
const path = require('node:path');
const home = 'https://songyeon12345.github.io/hanabank_project/';
const api = 'https://yongdon-board-7w4k.palemedal2.chatgpt.site/api/board';
const live = process.argv.includes('--live');
const staged = process.argv.includes('--staged');

(async()=>{
  const board = live || staged ? null : await require('./shared.cjs').openBoard();
  const browser=await chromium.launch({channel:'chrome',headless:true});
  const errors=[];
  async function visitor(width) {
    const p=await browser.newPage({viewport:{width,height:860},locale:'ko-KR'});
    p.setDefaultTimeout(16000);
    p.on('pageerror',e=>errors.push(e.message));
    p.on('response',r=>{ if (r.status()>=400 && r.status()!==409) errors.push([r.status(),r.url()]); });
    p.on('requestfailed',r=>{if(r.url()===api)errors.push(r.failure()?.errorText)});
    if (!live) await p.route(home+'**',route=>{
      const asset=new URL(route.request().url()).pathname.slice(new URL(home).pathname.length);
      return route.fulfill({path:path.resolve(__dirname,'..',asset||'index.html')});
    });
    if (board) await p.route(api,async route=>{
      const response=await board.send(route.request().postDataJSON());
      await route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:await response.text()});
    });
    const res=await p.goto(home,{waitUntil:'networkidle'});
    assert.equal(res.status(),200);
    await p.waitForSelector('#demo-badge');
    assert.equal(await p.innerText('#demo-badge'),'공개 연습장');
    assert.equal(await p.innerText('#account'),'주소 복사');
    await p.waitForSelector('.note',{timeout:14000}).catch(async e=>{
      console.log(await p.innerText('#toast'),await p.innerText('#empty'));throw e;
    });
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
    return p;
  }
  let a,b;
  const suffix = crypto.randomUUID().slice(0,5);
  const title = '용돈 모으기 연습 '+suffix;
  const changed = '세뱃돈 저축 연습 '+suffix;
  const note = (p,text) => p.locator('.open-post').filter({hasText:text});
  try {
    a=await visitor(1280);
    b=await visitor(390);
    if (live) {
      for (const [p,size] of [[a,'desktop'],[b,'mobile']]) {
        await p.evaluate(()=>document.fonts.ready);
        const clip=await p.evaluate(()=>({x:0,y:0,width:innerWidth,height:Math.ceil(document.querySelector('#notice').getBoundingClientRect().bottom)+5}));
        await p.screenshot({path:path.resolve('preview/shared-'+size+'.png'),clip});
      }
    }
    await b.locator('.open-post').first().click();
    await b.waitForSelector('[data-action=edit]');
    await b.click('.close');
    console.log('Guest board opened in independent PC and mobile browser sessions');
    await a.click('#write');
    await a.fill('#title',title);
    await a.fill('#body','매주 용돈을 조금씩 저축하고 싶어요.');
    await a.click('#editor button');
    await note(a,title).waitFor();
    await note(b,title).click();
    assert.equal(await b.locator('[data-action=delete]').count(),0);
    await note(a,title).click();
    await b.click('[data-action=edit]');
    await b.fill('#title',changed);
    await b.fill('#body','세뱃돈을 저금통에 넣어 볼까요?');
    await b.click('#editor button');
    await a.waitForFunction(t=>document.querySelector('dialog #dialog-title')?.textContent===t,changed);
    assert.match(await a.innerText('.full-story'),/저금통/);
    console.log('A created, B edited, A saw the edit without reloading');
    await a.click('.close');
    await b.close();
    b=await visitor(320);
    await note(b,changed).waitFor();
    await a.reload();
    await a.click('nav a[href="#mine"]');
    await note(a,changed).click();
    await a.click('[data-action=delete]');
    await a.click('[data-action=remove]');
    await note(b,changed).waitFor({state:'detached'});
    assert.deepEqual(errors,[]);
    console.log('New browser saw saved changes. Original browser deleted the temporary post. Removal synchronized.');
  } catch(e) {
    console.log('Errors',errors);
    for (const p of [a,b]) if(p && !p.isClosed()){
      console.log(await p.evaluate(()=>[location.href,document.querySelector('#error')?.textContent,document.querySelector('#toast').textContent]));
    }
    throw e;
  } finally { await browser.close();board?.close(); }
})().catch(e=>{console.error(e.message);process.exitCode=1});
