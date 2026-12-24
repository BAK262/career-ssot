#!/usr/bin/env node
'use strict';
const fs=require('node:fs'), path=require('node:path');
const root=path.resolve(__dirname,'..'), C=require('../templates/offer-board/core.js');
const seedPattern=/<script id="offer-data" type="application\/json">([\s\S]*?)<\/script>/g;
function boardData(html){
  const seeds=Array.from(html.matchAll(seedPattern));
  if(seeds.length!==1)throw Error('Expected exactly one offer-data block');
  return C.validate(JSON.parse(seeds[0][1]));
}
function read(file){
  const text=fs.readFileSync(file,'utf8').replace(/^\uFEFF/,'');
  return text.trimStart().startsWith('<')?boardData(text):C.validate(JSON.parse(text));
}
function render(data, existing=null){
  C.validate(data);
  if(data.conflicts?.length)throw Error('Resolve exported conflicts before writing the board.');
  let html=existing;
  if(html!==null){
    if(boardData(html).boardId!==data.boardId)throw Error('Missing or different target board');
  }else{
    const dir=path.join(root,'templates/offer-board');
    html=fs.readFileSync(path.join(dir,'board.html'),'utf8');
    for(const [marker,file] of [['STYLE','board.css'],['CORE','core.js'],['APP','app.js']]){
      const token='/*'+marker+'*/';
      if(html.split(token).length!==2)throw Error('Missing or duplicate template marker: '+marker);
      html=html.replace(token,()=>fs.readFileSync(path.join(dir,file),'utf8'));
    }
    boardData(html);
  }
  const payload=JSON.stringify({schema:1,boardId:data.boardId,records:data.records,updatedAt:data.updatedAt}).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
  return html.replace(seedPattern,()=>'<script id="offer-data" type="application/json">'+payload+'</script>');
}
if(require.main===module){
  try{
    const args=process.argv.slice(2), option=k=>args[args.indexOf(k)+1];
    if(!args.includes('--input')||!args.includes('--out'))throw Error('Usage: node render_offer_board.js --input data.json|board.html --out board.html [--merge export.json]');
    let data=read(option('--input'));
    if(args.includes('--merge')){const incoming=read(option('--merge'));if(incoming.boardId!==data.boardId)throw Error('Different board IDs');if(incoming.conflicts?.length)throw Error('Export has unresolved conflicts');if(!incoming.base)throw Error('Export needs its baseline for safe merging');const result=C.merge(C.validate(incoming.base),incoming,data);if(result.conflicts.length)throw Error('Conflicting fields: '+result.conflicts.map(x=>x.id+'/'+x.key).join(', '));data=result.data;}
    const out=path.resolve(option('--out'));
    const source=fs.existsSync(out)?out:option('--input');
    const existing=/\.html?$/i.test(source)?fs.readFileSync(source,'utf8'):null;
    if(args.includes('--merge'))data.updatedAt=new Date().toISOString();
    const html=render(data,existing);
    fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,html,'utf8');
    console.log(JSON.stringify({output:out,records:data.records.length}));
  }catch(e){console.error(e.message);process.exitCode=1;}
}
module.exports={read,render};
