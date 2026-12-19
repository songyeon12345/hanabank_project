// scripts/build.mjs prepends the same Board rules that run in the browser.
const site = 'https://songyeon12345.github.io/hanabank_project/';
const origin = new URL(site).origin;
const headers = {
  'Access-Control-Allow-Origin': origin,
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff'
};
const json = (data,status=200) => Response.json(data,{headers,status});
const reject = (error,status=400) => json({error},status);
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;

async function visitorKey(token) {
  const bytes = new TextEncoder().encode(token);
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),
    b => b.toString(16).padStart(2,'0')).join('');
}

async function state(db) {
  const query = db.prepare('SELECT version,minute,writes FROM board_changes WHERE slot=1');
  let value = await query.first();
  if (!value) {
    const seed = db.prepare(`INSERT OR IGNORE INTO stories
      (id,title,body,category,avatar,created_at,edited_at,initial_hearts) VALUES(?,?,?,?,?,?,?,?)`);
    await db.batch([
      ...Board.examples().map(p => seed.bind(p.id,p.title,p.body,p.category,p.avatar,p.created_at,p.created_at,p.hearts)),
      db.prepare('INSERT OR IGNORE INTO board_changes(slot,version) VALUES(1,1)')
    ]);
    value = await query.first();
  }
  return value;
}

async function handle(db, data) {
  if (!data || typeof data.device !== 'string' || !uuid.test(data.device)) return reject('invalid');
  const {action,id,revision} = data;
  const info = await state(db);
  if (action === 'list' && data.version === info.version) return json({version:info.version});
  const who = await visitorKey(data.device);
  if (action === 'list') {
    // Never send visitor keys, drafts or other browsers' activity histories.
    const {results} = await db.prepare(`SELECT id,title,body,category,avatar,created_at,edited_at,revision,
      coalesce(author=?1,0) AS mine,
      initial_hearts+(SELECT count(*) FROM hearts WHERE story_id=s.id AND revision=s.revision) AS hearts,
      EXISTS(SELECT 1 FROM hearts WHERE story_id=s.id AND revision=s.revision AND visitor=?1) AS liked
      FROM stories s ORDER BY edited_at DESC,id LIMIT 500`).bind(who).all();
    return json({version:info.version,posts:results});
  }

  const minute = Math.floor(Date.now()/60000);
  if (info.minute === minute && info.writes >= 120) return reject('busy',429);
  const now = new Date().toISOString();
  if (action !== 'create' && (typeof id !== 'string' || !(/^(example-\d{1,2})$/.test(id) || uuid.test(id))
      || !Number.isSafeInteger(revision) || revision < 1)) return reject('invalid');
  let statement;
  if (action === 'create' || action === 'edit') {
    const {title,body,category} = data;
    if (typeof title !== 'string' || typeof body !== 'string' || typeof category !== 'string' ||
        !Object.hasOwn(Board.topics,category) || Board.check(title,body) ||
        /[\x00-\x08\x0b\x0c\x0e-\x1f\u202a-\u202e]/.test(title+body)) return reject('invalid');
    if (action === 'create') {
      statement = db.prepare(`INSERT INTO stories(id,author,title,body,category,avatar,created_at,edited_at)
        SELECT ?,?,?,?,?,?,?,? WHERE (SELECT count(*) FROM stories)<500 RETURNING id`)
        .bind(crypto.randomUUID(),who,title.trim(),body.trim(),category,Math.floor(Math.random()*8),now,now);
    } else {
      // Public editing leaves authorship intact. An old draft cannot replace a newer version.
      statement = db.prepare(`UPDATE stories SET title=?,body=?,category=?,edited_at=?,
        revision=revision+1,initial_hearts=0 WHERE id=? AND revision=? RETURNING id`)
        .bind(title.trim(),body.trim(),category,now,id,revision);
    }
  } else if (action === 'remove') {
    statement = db.prepare('DELETE FROM stories WHERE id=? AND author=? AND revision=? RETURNING id')
      .bind(id,who,revision);
  } else if (action === 'heart' && typeof data.wanted === 'boolean') {
    statement = data.wanted
      ? db.prepare(`INSERT INTO hearts(story_id,visitor,revision)
          SELECT id,?,revision FROM stories WHERE id=? AND revision=?
          ON CONFLICT(story_id,visitor) DO UPDATE SET revision=excluded.revision RETURNING story_id`)
        .bind(who,id,revision)
      : db.prepare('DELETE FROM hearts WHERE story_id=? AND visitor=? AND revision=? RETURNING story_id')
        .bind(id,who,revision);
  } else return reject('invalid');

  const commands = [statement,db.prepare(`UPDATE board_changes SET version=version+1,
    writes=CASE WHEN minute=? THEN writes+1 ELSE 1 END, minute=? WHERE slot=1`).bind(minute,minute)];
  if (action === 'heart') commands.push(db.prepare(`SELECT initial_hearts+
    (SELECT count(*) FROM hearts WHERE story_id=s.id AND revision=s.revision) AS total
    FROM stories s WHERE id=?`).bind(id));
  const [change,,count] = await db.batch(commands);
  if (!change.results.length) return reject(action === 'create' ? 'full' : 'conflict',409);
  return json({id:change.results[0].id || id,hearts:count?.results[0]?.total});
}

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path === '/' && request.method === 'GET') return Response.redirect(site,302);
    if (path !== '/api/board') return reject('missing',404);
    if (request.headers.get('Origin') !== origin) return reject('origin',403);
    if (request.method === 'OPTIONS') return new Response(null,{status:204,headers});
    if (request.method !== 'POST') return reject('method',405);
    if (!/^text\/plain\b/i.test(request.headers.get('Content-Type') || '')) return reject('invalid',415);
    if (+request.headers.get('Content-Length') > 8192) return reject('invalid',413);
    let data;
    try {
      const body = await request.text();
      if (body.length > 8192) return reject('invalid',413);
      data = JSON.parse(body);
    } catch { return reject('invalid'); }
    try { return await handle(env.DB,data); }
    catch (error) {
      console.error('Board storage error',error.name);
      return reject('storage',503);
    }
  }
};
