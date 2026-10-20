const {Pool}=require('pg'), bcrypt=require('bcryptjs'), assert=require('node:assert/strict');
const connectionString='postgresql://audit:audit-local-only@127.0.0.1:55439/watch_list_audit?sslmode=disable';
const pool=new Pool({connectionString});
(async()=>{try{
 assert.equal((await pool.query('SELECT current_database() AS name')).rows[0].name,'watch_list_audit');
 const now=Date.now(), household='visual-fixture-household', user='visual-fixture-user';
 await pool.query('INSERT INTO households(id,name,created_at) VALUES($1,$2,$3) ON CONFLICT(id) DO UPDATE SET name=excluded.name',[household,'Our screening room',now]);
 await pool.query(`INSERT INTO users(id,email,name,password_hash,household_id,role,created_at,email_verified_at) VALUES($1,$2,$3,$4,$5,'owner',$6,$6) ON CONFLICT(id) DO UPDATE SET layout='classic',color_mode='household'`,[user,'visual@example.test','Jordan',await bcrypt.hash('fixture-only-password',10),household,now]);
 await pool.query('DELETE FROM title_seasons WHERE title_id IN (SELECT id FROM titles WHERE household_id=$1)',[household]);
 await pool.query('DELETE FROM titles WHERE household_id=$1',[household]);
 const titles=require('./example-titles.json');
 for(const [i,t] of titles.entries()) {
  const id='visual-'+t.id;
  await pool.query(`INSERT INTO titles (id,household_id,title,type,status,rating,imdb_id,imdb_rating,poster_url,trailer_key,description,year,genres,watch_providers,notes,release_date,added_by,sort_order,enriched_at,seasons_checked_at,created_at,updated_at,status_changed_at)
  VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$19,$19,$19,$19)`,[id,household,t.title,t.type,t.status,t.rating,t.imdbId,t.imdbRating,t.posterUrl?'http://127.0.0.1:3199'+t.posterUrl:null,t.trailer?'example-trailer':null,t.description,t.year,t.genres,'Example streaming service',t.notes,t.status==='staging'?'2999-01-01':'2020-01-01',user,100000-i*1024,now]);
  if(t.type==='series'||t.type==='mini_series') {
   const n=Number(t.title.match(/\(S(\d+)\)/)?.[1]??1);
   await pool.query(`INSERT INTO title_seasons(id,title_id,season_number,episode_count,aired_episodes,premiere_date,finale_date,status,status_source,rating,created_at,updated_at,status_changed_at)
   VALUES($1,$2,$3,10,$4,$5,$5,$6,'user',$7,$8,$8,$8)`,[id+'-s'+n,id,n,t.status==='staging'?0:10,t.status==='staging'?'2999-01-01':'2020-01-01',t.status,t.rating,now]);
  }
 }
 console.log('Seeded 18 nonprivate example titles in the dedicated fixture database.');
}finally{await pool.end();}})().catch(e=>{console.error(e);process.exitCode=1;});
