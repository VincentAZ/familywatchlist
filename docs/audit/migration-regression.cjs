/* Additive migration check. Hardcoded disposable database only. No application secrets. */
const fs=require('node:fs'), path=require('node:path'), Module=require('node:module'), assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..'), req=Module.createRequire(path.join(root,'package.json'));
const {Pool}=req('pg'), ts=req('typescript');
const prefix='postgresql://audit:audit-local-only@127.0.0.1:55439/';
const admin=new Pool({connectionString:prefix+'watch_list_audit?sslmode=disable'});
let legacy;
function load(file) {
 const source=fs.readFileSync(file,'utf8');
 const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 const module=new Module(file); module.filename=file;
 module.require=id=>id.startsWith('@/')?load(path.join(root,id.slice(2)+'.ts')):req(id);
 module._compile(compiled,file);return module.exports;
}
(async()=>{try{
 assert.equal((await admin.query('SELECT current_database() AS name')).rows[0].name,'watch_list_audit');
 await admin.query('CREATE DATABASE watch_list_legacy_fixture');
 const url=prefix+'watch_list_legacy_fixture?sslmode=disable';
 legacy=new Pool({connectionString:url});
 await legacy.query('CREATE TABLE households(id TEXT PRIMARY KEY,name TEXT NOT NULL,created_at BIGINT NOT NULL)');
 await legacy.query("CREATE TABLE users(id TEXT PRIMARY KEY,email TEXT UNIQUE NOT NULL,name TEXT,image TEXT,password_hash TEXT,household_id TEXT NOT NULL REFERENCES households(id),role TEXT NOT NULL DEFAULT 'member',is_admin INTEGER NOT NULL DEFAULT 0,created_at BIGINT NOT NULL)");
 await legacy.query("INSERT INTO households VALUES('legacy-home','Legacy household',1)");
 await legacy.query("INSERT INTO users(id,email,household_id,created_at) VALUES('legacy-user','legacy@example.test','legacy-home',1)");
 process.env.DATABASE_URL=url;
 const db=load(path.join(root,'lib/db.ts'));await db.dbReady();
 let user=(await legacy.query("SELECT layout,color_mode,email_verified_at,household_id FROM users WHERE id='legacy-user'")).rows[0];
 assert.deepEqual(user,{layout:'classic',color_mode:'household',email_verified_at:null,household_id:'legacy-home'});
 await legacy.query("UPDATE users SET layout='shelves',color_mode='light' WHERE id='legacy-user'");
 globalThis.__wlDbReady=undefined;await db.dbReady();
 user=(await legacy.query("SELECT layout,color_mode,household_id FROM users WHERE id='legacy-user'")).rows[0];
 assert.deepEqual(user,{layout:'shelves',color_mode:'light',household_id:'legacy-home'});
 console.log(JSON.stringify({result:'passed',checks:['Legacy users receive Classic + household defaults','Existing household membership is unchanged','No existing email is implicitly verified','Re-running schema initialization preserves saved preferences'],productionAccess:false},null,2));
}finally{
 if(globalThis.__wlPool)await globalThis.__wlPool.end();if(legacy)await legacy.end();
 await admin.query('DROP DATABASE IF EXISTS watch_list_legacy_fixture');await admin.end();
}})().catch(e=>{console.error(e);process.exitCode=1;});
