'use strict';
const fs=require('node:fs'),path=require('node:path');
const {open}=require('./memory.cjs');
const folder=path.join(__dirname,'data');
const [action,...rest]=process.argv.slice(2);
async function main(){
  if(action==='hook'){
    let raw='';
    process.stdin.setEncoding('utf8');
    for await (const chunk of process.stdin){
      raw+=chunk;
      if(raw.length>1024*1024)return;
    }
    const input=JSON.parse(raw);
    if(!input.cwd||!path.isAbsolute(input.cwd))return;
    const m=open(folder,input.cwd);
    try{
      const text=m.hook(input);
      if(text)console.log(JSON.stringify({hookSpecificOutput:{hookEventName:'UserPromptSubmit',additionalContext:text}}));
    }finally{m.close()}
  }else{
    const m=open(folder,process.cwd());
    try{console.log(JSON.stringify(m.command(action||'status',rest.join(' ')),null,2))}
    finally{m.close()}
  }
}
main().catch(e=>{
  if(action==='hook')return; // Do not block Codex or echo user text on failure.
  console.error(e.message);process.exitCode=1;
});
