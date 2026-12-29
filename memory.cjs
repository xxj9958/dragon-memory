'use strict';
const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const {DatabaseSync}=require('node:sqlite');
const {safe,clean,limit,digest,tone,learn,recall}=require('./rules.cjs');
const hash=s=>createHash('sha256').update(s).digest('hex');
const DAY=86400000;
function open(folder,cwd,now=Date.now){
  fs.mkdirSync(folder,{recursive:true,mode:0o700});
  const db=new DatabaseSync(path.join(folder,'memory.sqlite'));
  const root=path.resolve(cwd),scope=hash(process.platform==='win32'?root.toLowerCase():root);
  db.exec('PRAGMA busy_timeout=2000; PRAGMA secure_delete=ON; CREATE TABLE IF NOT EXISTS projects(id TEXT PRIMARY KEY, state TEXT NOT NULL);CREATE TABLE IF NOT EXISTS settings(id INTEGER PRIMARY KEY,paused INTEGER NOT NULL)');
  const fresh=()=>({notes:[],prefs:{},seen:{},pending:{},muted:{},next:1,stats:{recalls:0,chars:0}});
  function run(action){
    db.exec('BEGIN IMMEDIATE');
    try{
      const s=JSON.parse(db.prepare('SELECT state FROM projects WHERE id=?').get(scope)?.state||'null')||fresh();
      const t=now();
      s.notes=s.notes.filter(x=>x.manual||t-x.ts<30*DAY);
      for(const key of ['seen','pending','muted'])s[key]=Object.fromEntries(Object.entries(s[key]).filter(([,v])=>t-v.ts<7*DAY).sort((a,b)=>b[1].ts-a[1].ts).slice(0,64));
      const paused=!!db.prepare('SELECT paused FROM settings WHERE id=1').get()?.paused;
      const result=action(s,t,paused);
      if(result?.clearAll)db.exec('DELETE FROM projects');
      else if(result?.clear)db.prepare('DELETE FROM projects WHERE id=?').run(scope);
      else if(!result?.skip)db.prepare('INSERT OR REPLACE INTO projects VALUES(?,?)').run(scope,JSON.stringify(s));
      db.exec('COMMIT');
      return result;
    }catch(e){db.exec('ROLLBACK');throw e}
  }
  function note(s,t,text,manual){
    if(!safe(text)||!(text=limit(clean(text),144)))throw Error('内容为空或含疑似敏感信息，未记录。');
    const same=s.notes.find(n=>n.text===text);
    if(same){same.ts=t;same.manual||=manual;return same.id}
    if(manual&&s.notes.filter(n=>n.manual).length>=12)throw Error('已达 12 条固定记忆，请先删除旧条目。');
    const id=s.next++;
    s.notes.unshift({id,text,manual,ts:t});
    let count=0;
    s.notes=s.notes.filter(n=>n.manual||++count<=20);
    return id;
  }
  function hook(input){
    if(!input.session_id||typeof input.session_id!=='string'||!['UserPromptSubmit','Stop'].includes(input.hook_event_name))return '';
    return run((s,t,paused)=>{
      if(paused)return {skip:true};
      const id=hash(input.session_id).slice(0,24);
      if(input.hook_event_name==='Stop'){
        const pending=s.pending[id];
        if(!pending)return {skip:true};
        delete s.pending[id];
        if(pending.turn&&input.turn_id&&pending.turn!==hash(input.turn_id))return {};
        const text=digest(input.last_assistant_message);
        if(text)note(s,t,text,false);
        return {};
      }
      delete s.pending[id];
      if(typeof input.prompt!=='string'||input.prompt.length>5000)return {};
      let q=input.prompt.trim();
      if(/^# Files mentioned by the user:/i.test(q))q=(q.split(/^## My request:\s*$/im)[1]||'').trim();
      if(/^(?:记忆恢复|恢复记忆|开启记忆)[。！! ]*$/.test(q))delete s.muted[id];
      if(/^(?:停止记忆|暂停记忆|关闭记忆)[。！! ]*$/.test(q))s.muted[id]={ts:t};
      if(s.muted[id]||!safe(q)||/别记|不要记|不记录|勿记|隐私模式|do not (?:save|remember)/i.test(q))return {};
      if(/^忘掉语气偏好[。！! ]*$/.test(q)){s.prefs={};return {}}
      const pinned=q.match(/^(?:记住|记忆固定|remember)\s*[:：]\s*([^\n]{1,144})$/i);
      if(pinned){note(s,t,pinned[1],true);return {}}
      const first=!s.seen[id],old=tone(s.prefs);
      s.prefs=learn(q,s.prefs);
      const style=tone(s.prefs);
      const explicit=/回忆|上次|记得|记忆查询|recall|last time/i.test(q);
      const resume=/继续|接着|进度|做到哪|接上|resume|continue/i.test(q);
      s.seen[id]={ts:t};
      if(!explicit)s.pending[id]={ts:t,turn:input.turn_id?hash(input.turn_id):null};
      if(!first&&!explicit&&old===style)return {};
      const out=recall(first||explicit?s.notes:[],q,first||style!==old?style:'',explicit||resume);
      if(out){s.stats.recalls++;s.stats.chars+=Array.from(out).length}
      return {out};
    }).out||'';
  }
  function command(cmd,value){
    return run((s,t,paused)=>{
      switch(cmd){
      case 'status':return {paused,notes:s.notes.length,tone:tone(s.prefs),...s.stats,maxChars:300};
      case 'list':return s.notes;
      case 'remember':return {id:note(s,t,value,true)};
      case 'forget':{const before=s.notes.length;s.notes=s.notes.filter(x=>x.id!==Number(value));return {removed:before-s.notes.length}}
      case 'reset-tone':s.prefs={};return {reset:true};
      case 'pause':case 'resume':db.prepare('INSERT OR REPLACE INTO settings VALUES(1,?)').run(cmd==='pause'?1:0);return {paused:cmd==='pause',skip:true};
      case 'clear':case 'clear-all':if(value!=='--yes')throw Error('需要 --yes 确认');return cmd==='clear'?{clear:true}:{clearAll:true};
      default:throw Error('status | list | remember TEXT | forget ID | reset-tone | pause | resume | clear --yes | clear-all --yes');
      }
    });
  }
  return {hook,command,close:()=>db.close()};
}
module.exports={open};
