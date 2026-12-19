// Exercise our SQL on local PostgreSQL with the Supabase auth functions simulated.
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {PGlite} = require('@electric-sql/pglite');

(async () => {
  const db = new PGlite();
  const first = '11111111-1111-4111-8111-111111111111';
  const second = '22222222-2222-4222-8222-222222222222';
  const mod = '33333333-3333-4333-8333-333333333333';
  const query = async (sql, params = []) => (await db.query(sql,params)).rows;
  async function login(id, method='oauth', provider='kakao') {
    await db.exec('reset role');
    const jwt = JSON.stringify({sub:id, app_metadata:{provider}, amr:[{method}]});
    await query("select set_config('test.claims',$1,false)", [jwt]);
    await db.exec('set role authenticated');
  }
  const feed = () => query('select * from public.board_feed(null)');
  const queue = () => query('select * from public.review_queue()');
  const save = (id, title='용돈 금액', body='저는 5천 원을 받아요.') =>
    query("select public.save_story($1,$2,$3,'amount') id", [id,title,body]);
  const heart = (id, value) => query('select public.heart_story($1,$2) hearts', [id, value]);
  const remove = id => query('select public.remove_story($1)',[id]);
  const review = (id, rev, publish) => query('select public.review_story($1,$2,$3)',[id,rev,publish]);
  try {
    await db.exec(`create role anon; create role authenticated;
      create schema auth;
      create table auth.users(id uuid primary key);
      create table auth.identities(user_id uuid,provider text);
      create function auth.jwt() returns jsonb language sql stable as
        $$select current_setting('test.claims', true)::jsonb$$;
      create function auth.uid() returns uuid language sql stable as
        $$select (auth.jwt()->>'sub')::uuid$$;
      insert into auth.users values ('${first}'), ('${second}'), ('${mod}');
      insert into auth.identities select id, 'kakao' from auth.users;`);
    const schema = readFileSync(__dirname + '/../supabase/schema.sql','utf8');
    await db.exec(schema);
    await db.exec(schema); // rerunnable
    await query('insert into board_private.moderators values ($1)',[mod]);
    await db.exec('set role anon');
    await assert.rejects(feed(), /permission denied/);
    await assert.rejects(save(null), /permission denied/);
    await login(first, 'password');
    await assert.rejects(feed(), /kakao_required/);
    await login(first, 'oauth', 'google');
    await assert.rejects(save(null), /kakao_required/);
    await login(first);
    await assert.rejects(query('select * from board_private.stories'), /permission denied/);
    await assert.rejects(save(null, '연락처', '010-0000-0000'), /invalid_story/);
    await assert.rejects(save(null, '학교', '가나다초등학교'), /invalid_story/);
    const [{id}] = await save(null);
    await assert.rejects(save(null), /wait_a_bit/);
    assert.equal((await feed())[0].status,'pending');
    await login(second);
    assert.equal((await feed()).length, 0);
    await assert.rejects(save(id), /missing_story/);
    await assert.rejects(remove(id), /missing_story/);
    await assert.rejects(heart(id,true), /missing_story/);
    await assert.rejects(review(id,1,true), /not_moderator/);
    await assert.rejects(queue(), /not_moderator/);
    await login(mod);
    assert.equal((await queue()).length,1);
    await review(id,1,true);
    await login(second);
    const [post] = await feed();
    assert.equal(post.mine,false);
    assert.equal(post.author_id,undefined);
    assert.equal(post.status,'published');
    await heart(id,true);
    assert.equal((await heart(id,true))[0].hearts,1);
    assert.equal((await heart(id,false))[0].hearts,0);
    await query('select public.report_story($1)',[id]);
    assert.equal((await feed()).length,0);
    await login(mod);
    assert.equal((await queue())[0].reports,1);
    await login(first);
    await save(id,'고친 제목');
    await login(mod);
    await assert.rejects(review(id,2,true), /missing_story/);
    await review(id,3,false);
    await login(first);
    assert.equal((await feed())[0].status,'hidden');
    await remove(id);
    assert.equal((await feed()).length,0);
    console.log('Database checks passed');
  } finally { await db.close(); }
})().catch(err => {console.error(err.message,err.where,err.detail,err.stack?.slice(0,700));process.exitCode=1;});
