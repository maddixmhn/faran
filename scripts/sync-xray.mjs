import {execFileSync} from 'node:child_process'
import {existsSync,mkdirSync,writeFileSync,readFileSync,readdirSync} from 'node:fs'
import {dirname,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const root=fileURLToPath(new URL('../',import.meta.url))
const pin='f84566b46130e6adbbe4e69b4e2ccae01224843f'
const dir=root+'desk/xray/', manifest=root+'scripts/xray-pin.json'
const git=(...args)=>execFileSync('git',['-C',resolve(root,'../../sievert'),...args],{stdio:['ignore','pipe','pipe'],maxBuffer:8000000})
function hashes(){
  return Object.fromEntries(readdirSync(dir,{recursive:true,withFileTypes:true}).filter(f=>!f.isDirectory()).map(f=>{
    const path=resolve(f.parentPath,f.name)
    return [path.slice(dir.length),createHash('sha256').update(readFileSync(path)).digest('hex')]
  }))
}
export function verify(){
  const files=hashes()
  assert.deepEqual({pin,files},JSON.parse(readFileSync(manifest)))
  if(existsSync(resolve(root,'../../sievert/.git'))){
    for(const path of Object.keys(files))assert.deepEqual(readFileSync(dir+path),git('show',pin+':'+path),path)
  }
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  for(const path of git('ls-tree','-r','--name-only',pin,'--','LICENSE','core.mjs','room/evaluate.mjs','run.mjs').toString().trim().split('\n')){
    mkdirSync(dirname(dir+path),{recursive:true})
    writeFileSync(dir+path,git('show',pin+':'+path))
  }
  writeFileSync(manifest,JSON.stringify({pin,files:hashes()},null,2)+'\n')
}

// Keep upstream bytes intact. The linked copies use the desk's name and routes.
if(process.argv[1]===fileURLToPath(import.meta.url)){
}

