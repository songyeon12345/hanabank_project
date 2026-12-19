const { DatabaseSync } = require('node:sqlite');
const { readFileSync } = require('node:fs');
const assert = require('node:assert/strict');
const origin = 'https://songyeon12345.github.io';
const endpoint = require('node:path').resolve(__dirname,'../board-api');

// Use the built Worker and the hosted migration with an in-memory SQLite database.
async function openBoard() {
  const worker = (await import('../board-api/dist/server/index.js')).default;
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys=ON');
  db.exec(readFileSync(endpoint+'/drizzle/0000_open_board.sql','utf8'));
  function prepare(sql,args=[]) {
    const stmt=db.prepare(sql);
    // SQLite's Node binding uses named objects for indexed ?1 arguments.
    const params=sql.includes('?1') ? [{'?1':args[0]}] : args;
    return {
      bind: (...values) => prepare(sql,values),
      first: () => stmt.get(...params),
      all: () => ({results:stmt.all(...params)})
    };
  }
  const DB = { prepare, batch(commands) {
    db.exec('BEGIN');
    try { const result=commands.map(stmt=>stmt.all()); db.exec('COMMIT'); return result; }
    catch(error) { db.exec('ROLLBACK'); throw error; }
  }};
  const send=(data,from=origin)=>worker.fetch(new Request('https://board.test/api/board',{
    method:'POST', headers:{Origin:from,'Content-Type':'text/plain'},body:JSON.stringify(data)
  }),{DB});
  return {send,close:()=>db.close()};
}

async function testApi() {
  const {send,close}=await openBoard();
  const a=crypto.randomUUID(),b=crypto.randomUUID();
  async function request(device,action,fields={},status=200){
    const r=await send({...fields,action,device});
    const data=await r.json();
    assert.equal(r.status,status,JSON.stringify(data.error));
    return data;
  }
  try {
    assert.equal((await send({action:'list',device:a},'https://unrelated.test')).status,403);
    const start=await request(a,'list');
    assert.equal(start.posts.length,14);
    assert.equal((await request(a,'list',{version:start.version})).posts,undefined);
    const story={title:'저축은 얼마씩 할까요?',body:'매주 조금씩 모으려고 해요.',category:'saving'};
    await request(a,'create',{...story,body:'010 0000 0000'},400);
    const {id}=await request(a,'create',story);
    const first={id,revision:1};
    const feed=await request(b,'list');
    assert.equal(feed.posts.find(p=>p.id===id).mine,0);
    assert(!JSON.stringify(feed).includes('author'));
    await request(b,'remove',first,409);
    assert.equal((await request(b,'heart',{...first,wanted:true})).hearts,1);
    await request(b,'edit',{...first,...story,title:'세뱃돈도 같이 모을까요?'});
    await request(a,'edit',{...first,...story},409);
    const updated=(await request(a,'list')).posts.find(p=>p.id===id);
    assert.equal(updated.title,'세뱃돈도 같이 모을까요?');
    assert.equal(updated.mine,1);
    assert.equal(updated.hearts,0);
    await request(a,'remove',{id,revision:2});
    assert(!(await request(b,'list')).posts.some(p=>p.id===id));
    console.log('Public board, validation, permissions, shared edits, conflicts and deletion passed');
  } finally {close();}
}
module.exports={openBoard,testApi};
if(require.main===module) testApi().catch(e=>{console.error(e);process.exitCode=1});
