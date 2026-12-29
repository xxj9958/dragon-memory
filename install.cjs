'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
require('node:sqlite');
const home=path.resolve(process.env.CODEX_HOME||path.join(os.homedir(),'.codex'));
const dir=path.join(home,'dragon-memory'),file=path.join(home,'hooks.json');
const uninstall=process.argv[2]==='remove';
function quoted(p){
  if(/["\r\n$%!\x60&|;<>]/.test(p))throw Error('Unsupported characters in installation path');
  const s=p.replaceAll('\\','/');
  return /[\s()]/.test(s)?'"'+s+'"':s;
}
const command=quoted(process.execPath)+' --no-warnings '+quoted(path.join(dir,'dragon.cjs'))+' hook';
const before=fs.existsSync(file)?fs.readFileSync(file,'utf8'):null;
const config=before===null?{hooks:{}}:JSON.parse(before.replace(/^\uFEFF/,''));
config.hooks??={};
if(typeof config.hooks!=='object'||Array.isArray(config.hooks))throw Error('Invalid hooks.json');
for(const name of ['UserPromptSubmit','Stop']){
  let groups=config.hooks[name]||[];
  if(!Array.isArray(groups))throw Error('Unrecognized hook format');
  groups=groups.filter(g=>!(g.hooks?.length===1&&g.hooks[0].command===command));
  if(!uninstall)groups.push({hooks:[{type:'command',command,timeout:5}]});
  if(groups.length)config.hooks[name]=groups;
  else delete config.hooks[name];
}
fs.mkdirSync(dir,{recursive:true,mode:0o700});
if(!uninstall){
  for(const f of ['memory.cjs','rules.cjs','dragon.cjs','install.cjs','README.md']){
    const src=path.join(__dirname,f),dst=path.join(dir,f);
    if(src!==dst)fs.copyFileSync(src,dst);
  }
}
if(before!==null&&before!==fs.readFileSync(file,'utf8'))throw Error('hooks.json changed during install');
const next=JSON.stringify(config,null,2)+'\n';
if(before!==next){
  if(before!==null)fs.writeFileSync(path.join(dir,'hooks-'+Date.now()+'.bak'),before,{flag:'wx',mode:0o600});
  fs.writeFileSync(file,next,{flag:before===null?'wx':'w',mode:0o600});
}
console.log(uninstall?'Hooks removed. Data preserved.':'Installed. Check /hooks for trust in Codex.');
console.log(command);
