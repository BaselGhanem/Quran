const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('app.js','utf8');
const ids={'ticker-window':{hidden:false,clientWidth:520},'ticker-line':{style:{},offsetWidth:1360,animate(frames,options){state.calls++;assert.equal(frames.at(-1).transform,'translate3d(840px,0,0)');assert.equal(options.duration,40000);return {play(){this.playState='running'},pause(){this.playState='paused'},cancel(){state.cancels++},playState:'running'}}}};
const state={calls:0,cancels:0}, audio={currentTime:10,playbackRate:1,readyState:4,paused:false};
const sim={audio,document:{hidden:false},performance:{now:()=>5000},row:{start:10000,end:50000},by:id=>ids[id],cancelAnimationFrame(){},requestAnimationFrame(){return 1}};
vm.createContext(sim);
vm.runInContext(source.match(/let tickerRow=.*?;/)[0]+source.slice(source.indexOf('function tickerTick'),source.indexOf('function showVersePage'))+';tickerRow=row;startTicker();',sim);
assert.equal(state.calls,1);
for(let i=0;i<5;i++)vm.runInContext('startTicker()',sim);
assert.equal(state.calls,1);
audio.paused=true;assert.equal(vm.runInContext('startTicker();tvTicker.playState',sim),'paused');
audio.currentTime=29;audio.paused=false;
assert.equal(vm.runInContext('startTicker(true);tvTicker.currentTime',sim),19000);
assert.equal(vm.runInContext('tvTicker.playState',sim),'running');
assert.equal(state.cancels,0);
ids['ticker-window'].hidden=true;assert.equal(vm.runInContext('startTicker();tvTicker',sim),null);
assert.equal(state.cancels,1);
const gateSource=fs.readFileSync('update-gate.js','utf8');
async function gate({required,online=true,nextBuild=29}){
 let clicks=0,requests=0,lockEvents=0,dest=null,created=[];
 const el=tag=>({tag,children:[],setAttribute(){},append(...x){this.children.push(...x)},focus(){},contains(){return false}});
 const doc={baseURI:'https://example.test/site/tv/',hidden:false,body:el('body'),createElement(tag){const e=el(tag);created.push(e);return e},querySelector(){return {content:'28'}},querySelectorAll(){return []},dispatchEvent(){lockEvents++},addEventListener(){}};
 const window={};
 vm.runInNewContext(gateSource,{URL,Promise,AbortController,window,navigator:{onLine:online},setTimeout,clearTimeout,setInterval(){},document:doc,addEventListener(){},Event:class{},location:{href:'https://example.test/site/tv/',replace(url){dest=url}},DOMParser:class{parseFromString(){return {querySelector(){return {content:nextBuild}}}}},fetch:async url=>{requests++;return {ok:true,text:async()=>url.pathname.endsWith('release.json')?JSON.stringify({schema:1,minimumBuild:required}):'<html>'}}});
 await new Promise(r=>setImmediate(r));
 const button=created.find(x=>x.tag==='button');
 if(button){await button.onclick();clicks++;}
 return {lock:window.SakinahUpdate.blocked(),lockEvents,requests,dest,clicks};
}
(async()=>{
 assert.deepEqual(await gate({required:28}),{lock:false,lockEvents:0,requests:1,dest:null,clicks:0});
 assert.deepEqual(await gate({required:99,online:false}),{lock:false,lockEvents:0,requests:0,dest:null,clicks:0});
 const ready=await gate({required:29});
 assert(ready.lock&&ready.lockEvents===1&&new URL(ready.dest).searchParams.has('refresh'));
 const notReady=await gate({required:29,nextBuild:28});assert(notReady.lock&&!notReady.dest);
 console.log('PASS: compositor stays attached; pause/resume/seek; verified online gate, retry and offline');
})().catch(e=>{console.error(e);process.exitCode=1});
