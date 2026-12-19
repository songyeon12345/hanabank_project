// Run against the local files mounted at a GitHub Pages-like project URL.
// All HTTP requests, including those from the real Supabase SDK, are intercepted.
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium} = require('playwright-core');
const Board = require('../board.js');
const home = 'https://pages.test/hanabank_project/';
const api = 'https://preview.supabase.co';
const config = `window.BOARD_CONFIG={supabaseUrl:'${api}', publishableKey:'sb_publishable_for_test_only'}`;

function checkRules() {
  assert.equal(Board.suggest('세뱃돈 고민','엄마가 맡아 주신대요.'),'holiday');
  assert.equal(Board.suggest('용돈이 부족해요','간식을 사면 다 써요.'),'amount');
  assert.equal(Board.suggest('저금통','어떻게 모을까요?'),'saving');
  assert.ok(Board.check('비밀','저는 3학년 1반입니다.'));
  assert.ok(Board.check('안녕','010 1234 5678'));
  assert.ok(Board.check('학교','가나다초등학교'));
  assert.equal(Board.check('용돈','10,000원을 받았어요.'),'');
  const published = {title:'세뱃돈',body:'세뱃돈 세뱃돈',status:'published'};
  assert.deepEqual(Board.cloud([published,{...published,status:'pending'}]),[['세뱃돈',1]]);
}

async function setup(page, live) {
  page.setDefaultTimeout(4000);
  await page.route(home + '**', async route => {
    const url = new URL(route.request().url());
    const asset = url.pathname.substring(new URL(home).pathname.length) || 'index.html';
    if (live && asset === 'config.js') return route.fulfill({contentType:'text/javascript',body:config});
    await route.fulfill({path:path.resolve(__dirname,'..',asset)});
  });
}

async function demo(p) {
  await setup(p,false);
  await p.goto(home);
  await p.waitForSelector('.note');
  assert.equal(await p.locator('.note').count(),12);
  await p.click('#more');
  assert.equal(await p.locator('.note').count(),14);
  await p.click('#account');
  assert.match(await p.innerText('dialog'),/체험판/);
  await p.keyboard.press('Escape');
  await p.click('[data-topic=holiday]');
  assert.equal(await p.locator('.note').count(),2);
  await p.click('[data-topic=""]');
  await p.selectOption('#sort','popular');
  assert.match(await p.locator('.note').first().innerText(),/세뱃돈/);
  await p.click('#search-toggle');
  await p.fill('#search','사이클');
  assert.equal(await p.locator('.note').count(),0);
  await p.fill('#search','자전거');
  assert.equal(await p.locator('.note').count(),1);
  await p.click('.note');
  assert.match(await p.innerText('dialog'),/저금통/);
  await p.click('dialog .heart');
  assert.equal(await p.innerText('dialog .heart'),'9');
  await p.click('.close');
  await p.click('#clear-search');
  await p.click('nav a[href="#cloud"]');
  await p.click('[data-keyword="세뱃돈"]');
  assert.equal(await p.locator('.note').count(),3);
  await p.click('#clear-word');
  await p.click('nav a[href="#board"]');
  await p.click('#write');
  const title = '세뱃돈 <b>고민</b>';
  await p.fill('#title',title);
  await p.fill('#body','친구 010-1234-1234');
  await p.click('#editor button');
  assert.match(await p.innerText('#error'),/연락처/);
  await p.fill('#body','한 번에 다 써도 될까요?');
  assert.match(await p.innerText('#category option:first-child'),/세뱃돈/);
  await p.click('#editor button');
  await p.waitForSelector('dialog',{state:'hidden'});
  await p.reload();
  await p.click('a[href="#mine"]');
  await p.waitForSelector('.note');
  assert.equal(await p.locator('.note').count(),1);
  assert.equal(await p.innerText('.open-post'),title);
  assert.equal(await p.locator('.open-post b').count(),0);
  assert.equal(await p.innerText('.tag'),'세뱃돈');
  await p.click('.note');
  await p.click('[data-action=edit]');
  await p.fill('#title','다시 고친 글');
  await p.selectOption('#category','saving');
  await p.click('#editor button');
  await p.click('a[href="#mine"]');
  assert.equal(await p.innerText('.tag'),'저축');
  await p.click('.open-post');
  await p.click('[data-action=delete]');
  await p.click('[data-action=remove]');
  await p.waitForSelector('#empty');
  assert.equal(await p.locator('.note').count(),0);
  await p.click('nav a[href="#board"]');
  for (const width of [320,360,390,430,540,561,700,760,768,900,901,1024,1171,1280,1440]) {
    await p.setViewportSize({width,height:850});
    await p.evaluate(()=>document.fonts.ready);
    const layout = await p.evaluate(() => {
      const w = document.documentElement.clientWidth;
      const over = [...document.querySelectorAll('.note, .hero, nav, .toolbar, .header-bar')].some(el=>el.getBoundingClientRect().right>w+1);
      return {over, scroll:document.documentElement.scrollWidth>w+1};
    });
    assert.deepEqual(layout,{over:false,scroll:false},'width '+width);
  }
  await p.setViewportSize({width:360,height:740});
  await p.click('#write');
  await p.fill('#title','공백없는긴글'.repeat(6));
  await p.fill('#body','가'.repeat(500));
  await p.click('#editor button');
  await p.waitForSelector('.note');
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),360);
  await p.locator('.note').first().click();
  assert.equal((await p.innerText('.full-story')).length,500);
}

async function connected(p) {
  await setup(p,true);
  const requests = [];
  const fixture = {
    ...Board.examples()[0], mine:true, status:'pending', revision:1, reports:0,
    title:'검토할 사연',id:'11111111-1111-4111-8111-111111111111'
  };
  let state = [];
  let oauth;
  await p.route(api+'/**', async route => {
    const req = route.request();
    const url = new URL(req.url());
    const endpoint = url.pathname.split('/').pop();
    const headers = {'access-control-allow-origin':'*','access-control-allow-methods':'POST, GET, OPTIONS',
      'access-control-allow-headers':req.headers()['access-control-request-headers'] || '*'};
    if (req.method()==='OPTIONS') return route.fulfill({headers,status:204});
    if (endpoint==='authorize') {
      oauth=url;
      return route.fulfill({contentType:'text/html',body:'<meta http-equiv="refresh" content="0;url='+home+'?code=test-for-ui">'});
    }
    const params = req.postDataJSON();
    requests.push([endpoint,params]);
    let result;
    switch(endpoint) {
      case 'token':
        result = {access_token:'test-session-only',refresh_token:'test-refresh-only',expires_in:3600,
          token_type:'bearer',user:{id:fixture.id,app_metadata:{provider:'kakao'}}};
        break;
      case 'is_board_moderator': result=true; break;
      case 'board_feed': result=state; break;
      case 'save_story': state=[fixture]; result=fixture.id; break;
      case 'review_queue': result=state.filter(x=>x.status==='pending'); break;
      case 'review_story': state[0].status='published';result=null;break;
      default: return route.fulfill({headers,status:400,json:{message:'unexpected route'}});
    }
    await route.fulfill({headers,json:result});
  });
  await p.goto(home);
  await p.waitForSelector('#notice');
  await p.click('#write');
  assert.equal(await p.locator('#editor').count(),0);
  await p.click('[data-action="kakao"]');
  await p.waitForURL(home+'#board');
  await p.waitForSelector('#review');
  assert.equal(oauth.searchParams.get('provider'),'kakao');
  assert.equal(oauth.searchParams.get('redirect_to'), home);
  assert.ok(oauth.searchParams.get('code_challenge'));
  assert.ok(requests.find(([name])=>name==='token')[1].code_verifier);
  assert.equal(await p.locator('.note').count(),0);
  await p.click('#write');
  await p.fill('#title',fixture.title);
  await p.fill('#body','용돈을 얼마 받아요?');
  await p.click('#editor button');
  await p.waitForSelector('.note');
  assert.equal(requests.find(([name])=>name==='save_story')[1].new_category,'amount');
  assert.match(await p.innerText('.meta'),/확인 중/);
  await p.click('nav a[href="#board"]');
  assert.equal(await p.locator('.note').count(),0);
  await p.click('#review');
  await p.click('#approve');
  await p.waitForSelector('.note');
  await p.waitForSelector('dialog [data-action=close].wide');
  assert.equal(await p.innerText('.open-post'),fixture.title);
}

(async()=>{
  checkRules();
  const browser = await chromium.launch({channel:'chrome',headless:true});
  const errors=[];
  try {
    for (const test of process.argv.includes('--online-only') ? [connected] : [demo,connected]) {
      const page=await browser.newPage();
      page.on('pageerror',err=>errors.push(err.message));
      page.on('console',msg=>{if(msg.type()==='error') errors.push(msg.text())});
      try { await test(page); } catch(e) {
        console.error(e.message);
        console.error('Page:',await page.evaluate(()=>[location.href,document.getElementById('toast')?.textContent,document.querySelector('dialog')?.innerText,document.getElementById('empty')?.innerText]),errors);
        throw e;
      }
      await page.close();
      console.log(test.name,'passed');
    }
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
})();
