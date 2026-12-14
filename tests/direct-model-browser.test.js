"use strict";
// Optional UI smoke test: node tests/motion-browser.test.js "C:\\...\\msedge.exe"
// Uses an isolated profile and a local file URL. No application/user data is read.
const assert = require("node:assert/strict");
const {spawn} = require("node:child_process");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const {pathToFileURL} = require("node:url");
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const index = pathToFileURL(path.join(__dirname,"../app/src/main/assets/index.html")).href;
const appState = {basic:{interests:["home","play"],budget:"free",window:"weekday",frequency:"off"},version:1};
async function poll(get) {
  for (let i=0;i<100;i++) { const v=await get(); if (v) return v; await sleep(50); }
  throw new Error("Timed out");
}
(async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(),"px-motion-"));
  const edge = spawn(process.argv[2], ["--headless=new","--disable-gpu","--disable-background-networking","--disable-extensions","--no-first-run","--remote-debugging-port=0","--user-data-dir="+dir,"about:blank"], {windowsHide:true,stdio:"ignore"});
  let ws;
  try {
    const file = await poll(() => fs.readFile(path.join(dir,"DevToolsActivePort"),"utf8").catch(()=>""));
    const port = file.split(/\r?\n/)[0];
    const tab = await poll(async () => (await (await fetch("http://127.0.0.1:"+port+"/json/list")).json()).find(t => t.type==="page" && t.url==="about:blank"));
    ws = new WebSocket(tab.webSocketDebuggerUrl);
    await new Promise((resolve,reject) => { ws.onopen=resolve; ws.onerror=reject; });
    let seq=0;
    const callbacks=new Map();
    ws.onmessage = ({data}) => { const r=JSON.parse(data); if (callbacks.has(r.id)) { const [a,b]=callbacks.get(r.id); callbacks.delete(r.id); r.error ? b(Error(JSON.stringify(r.error))) : a(r.result); } };
    const send = (method,params={}) => new Promise((resolve,reject) => { const id=++seq; callbacks.set(id,[resolve,reject]); ws.send(JSON.stringify({id,method,params})); });
    const ev = async expression => {
      const r = await send("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true});
      if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    };
    await send("Page.enable");
    await send("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:true});
    await send("Emulation.setEmulatedMedia",{features:[{name:"prefers-reduced-motion",value:"no-preference"}]});
    await send("Page.addScriptToEvaluateOnNewDocument",{source:`window.motionLog=[];addEventListener("animationstart",e=>motionLog.push(e.animationName));`});
    const opened = await send("Page.navigate",{url:index+"#home"});
    assert.ok(!opened.errorText, opened.errorText);

    const check=async expr=>assert.ok(await ev(expr),expr);
    const jump=async (selector,desired)=>{
      await ev('document.querySelector('+JSON.stringify(selector)+').click()');
      await poll(()=>ev('location.hash==='+JSON.stringify(desired)));
      await poll(()=>ev('Boolean(document.querySelector("#screen h1"))'));
    };
    await poll(()=>ev('Boolean(document.querySelector(".shell-tabs"))'));
    assert.deepEqual(await ev('[...document.querySelectorAll(".shell-tabs a")].map(a=>a.textContent)'),["首页","聊天","信箱","设置"]);
    await check('!document.querySelector("#screen form") && !document.body.innerText.includes("随口说一句") && !document.body.innerText.includes("先认识一下") && !document.querySelector("dialog[open]")');
    assert.equal(await ev('localStorage.getItem("sakura-treat-v1")'),null);
    await jump('a[href="#letters"]','#letters');
    await poll(()=>ev('document.querySelector("h1").textContent==="留下的信"'));
    await jump('a[href="#prefs"]','#prefs');
    await poll(()=>ev('document.querySelectorAll(".menu-link").length===6'));
    await jump('a[href="#boundaries"]','#boundaries');
    await poll(()=>ev('Boolean(document.querySelector("#quiet-boundaries"))'));
    await check('!document.querySelector("#quiet-boundaries [required]") && !document.querySelector("#quiet-boundaries input:checked")');
    await ev('window.sakuraBack()');
    await poll(()=>ev('location.hash==="#prefs"'));
    await jump('a[href="#notifications"]','#notifications');

    await poll(()=>ev('Boolean(document.querySelector(\'[role="switch"]\'))'));
    await check('document.querySelectorAll("#screen [role=switch]").length===1 && document.querySelector("#screen [role=switch]").getAttribute("aria-checked")==="false" && !document.querySelector("#screen fieldset")');
    await ev('document.querySelector("#screen [role=switch]").click()');
    await check('JSON.parse(localStorage.getItem("sakura-treat-v1")).basic.frequency==="on" && JSON.parse(localStorage.getItem("sakura-treat-v1")).basic.window==="natural"');
    await ev('document.querySelector("#screen [role=switch]").click()');
    await check('document.querySelector("#goodbye").open && JSON.parse(localStorage.getItem("sakura-treat-v1")).basic.frequency==="off"');
    await ev('document.querySelector("#goodbye-ok").click()');
    await send("Page.addScriptToEvaluateOnNewDocument",{source:`if(location.search==="?mock=chat"){let profile={};window.calls=[]; window.directSettings=[]; let current={ready:true,url:"https://mock.invalid/v1/chat/completions",model:"mock",mode:"chat"}; window.peek=()=>profile;window.SakuraNative={load:()=>JSON.stringify(profile),save:s=>{profile=JSON.parse(s)},directConfig:()=>JSON.stringify(current),saveDirect:(mode,url,model,key)=>{directSettings.push({mode,url,model});current=mode==="clear"?{}:{mode,url,model,ready:!!key};return mode==="clear"?"已断开":"已保存。";},talk:(ticket,raw)=>{calls.push(JSON.parse(raw)); const text=calls.at(-1).at(-1).text; setTimeout(()=>pxChatResult(ticket,{reply:"那顿火锅可以留给哪天想去的时候。",memory:text.includes("火锅")?["hotpot","game"]:["run"]}),30);}};}`});
    await send("Page.navigate",{url:index+"?mock=chat#chat"});
    await poll(()=>ev('Boolean(document.querySelector("#chat-send"))'));
    await check('calls.length===0 && Object.keys(peek()).length===0');
    const talk=async text=>{
     await ev('(()=>{const t=document.querySelector("#chat-send textarea");t.value='+JSON.stringify(text)+';t.dispatchEvent(new Event("input",{bubbles:true}));document.querySelector("#chat-send").requestSubmit()})()');
     await poll(()=>ev('document.querySelector("#chat-send button").textContent==="发送" && Boolean(document.querySelector(".chat-line.theirs"))'));
    };
    await talk("好久没吃火锅了，有点想吃。");
    await check('calls.length===1 && peek().memories.length===1 && peek().memories[0].id==="hotpot" && !JSON.stringify(peek()).includes("好久没吃")');
    await talk("我朋友说她想跑步");
    await check('calls.length===2 && peek().memories.length===1');
    await talk("我想通过跑步锻炼身体。");
    await check('peek().memories.some(r=>r.id==="run" && r.kind==="wish" && r.at && r.until>r.at)');
    await talk("你记得什么？");
    await check('calls.length===3 && document.body.innerText.includes("聊天里提过的心愿")');
    await talk("给我个建议");
    await check('calls.length===3 && document.body.innerText.includes("因为你之前提过：跑一小圈")');
    await jump('a[href="#home"]','#home');
    await poll(()=>ev('document.body.innerText.includes("因为你之前提过：跑一小圈")'));
    await jump('a[href="#chat"]','#chat');
    await poll(()=>ev('!!document.querySelector("#chat-send")'));
    await talk("以后别再提跑步了");
    await check('!peek().memories.find(r=>r.id==="run").on && calls.at(-1).length===1');
    await talk("我想跑步");
    await check('!peek().memories.find(r=>r.id==="run").on');
    await jump('a[href="#prefs"]','#prefs');await poll(()=>ev('!!document.querySelector(\'a[href="#privacy"]\')'));
    await jump('a[href="#privacy"]','#privacy');await poll(()=>ev('!!document.querySelector(\'a[href="#known"]\')'));
    await jump('a[href="#known"]','#known');await poll(()=>ev('!!document.querySelector(\'button[data-topic="run"]\')'));
    await ev('document.querySelector(\'button[data-topic="run"]\').click()');
    await check('!peek().memories.some(r=>r.id==="run")');
    await jump('a[href="#chat"]','#chat'); await poll(()=>ev('!!document.querySelector("#chat-send")'));
    await talk("你记得什么");
    await check('!document.body.innerText.includes("跑一小圈") && calls.length===5');
    console.log("Local evidence, recall, recommendation, local-only trace, veto, forgetting passed.");

    await jump('a[href="#prefs"]','#prefs'); await poll(()=>ev('Boolean(document.querySelector(\'a[href="#privacy"]\'))'));
    await jump('a[href="#privacy"]','#privacy'); await poll(()=>ev('Boolean(document.querySelector(\'button[data-quiet="toggle-memory"]\'))'));
    await ev('document.querySelector(\'button[data-quiet="toggle-memory"]\').click()');
    await check('peek().memoryDisabled===true');
    await jump('a[href="#chat"]','#chat'); await poll(()=>ev('Boolean(document.querySelector("#chat-send"))'));
    await talk("好久没运动，想通过跑步锻炼。");
    await check('calls.length===6 && peek().memories.length===1');
    console.log("0.6 browser checks passed: cold launch without prerequisites, four primary tabs, optional controls and back, notification activation without personal data, explicit mocked chat, no transcript persistence, reject unsupported memories, memory opt-out.");

    await jump('a[href="#prefs"]','#prefs');
    await poll(()=>ev('Boolean(document.querySelector(\'a[href="#connection-page"]\'))'));
    await jump('a[href="#connection-page"]','#connection-page');
    await poll(()=>ev('Boolean(document.querySelector("#direct-settings"))'));
    await check('document.querySelector(\'input[name="secret"]\').type==="password" && document.querySelector(\'input[name="secret"]\').value===""');
    await ev('(()=>{const select=document.querySelector("#model-preset"); select.value="gemini";select.dispatchEvent(new Event("change",{bubbles:true}));})()');
    await check('document.querySelector(\'select[name="mode"]\').value==="gemini" && document.querySelector(\'input[name="url"]\').value.includes("{model}")');
    await ev('(()=>{const f=document.querySelector("#direct-settings");f.elements.model.value="fake-gemini";f.elements.secret.value="test-key-only";f.requestSubmit()})()');
    await check('calls.length===6 && directSettings.at(-1).mode==="gemini" && document.querySelector(\'input[name="secret"]\').value==="" && !document.body.innerText.includes("test-key-only")');
    await ev('document.querySelector("#clear-direct").click()');
    await check('directSettings.at(-1).mode==="clear" && !document.querySelector("#clear-direct")');
    console.log("Direct settings passed: presets, masked credentials, no call on save, disconnect, and existing chat/privacy flows.");
  } finally {
    ws?.close();
    edge.kill();
  }
})().catch(error => {console.error(error);process.exitCode=1;});