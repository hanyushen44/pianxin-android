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
    await poll(()=>ev('Boolean(document.querySelector(".shell-tabs"))'));
    await send("Emulation.setTouchEmulationEnabled",{enabled:true,maxTouchPoints:2});
    const swipe = async(x,y,x1,y1) => {
      const p=(x,y)=>({x,y,id:1});
      await send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[p(x,y)]});
      await send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[p((x+x1)/2,(y+y1)/2)]});
      await send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[p(x1,y1)]});
      await send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
    };
    const titles={home:"偶尔对自己好一点。",chat:"小杏",prefs:"设置",notifications:"通知",boundaries:"不想收到的邀约",privacy:"记忆与隐私","connection-page":"模型连接",xing:"你好，我是小杏。"};
    const route = h=>poll(()=>ev('location.hash==='+JSON.stringify("#"+h)+' && document.querySelector("h1")?.textContent==='+JSON.stringify(titles[h])));
    await swipe(304,285,96,291); await route("chat");
    await swipe(112,250,289,250); await route("home");
    await swipe(156,165,158,356); await check('location.hash==="#home"');
    await ev('document.querySelector(\'a[href="#prefs"]\').click()');await route("prefs");
    await swipe(309,201,89,201);await route("notifications");
    await swipe(115,169,300,169);await route("prefs");
    await ev('document.querySelector(\'a[href="#boundaries"]\').click()');await route("boundaries");
    await swipe(306,143,87,143);await route("privacy");
    await swipe(110,143,290,143);await route("prefs");
    await ev('document.querySelector(\'a[href="#connection-page"]\').click()');await route("connection-page");
    await check('document.querySelector("summary").textContent.includes("接口不在清单")');
    await ev('document.querySelector(\'a[href="#prefs"]\').click()');await route("prefs");
    await ev('document.querySelector(\'a[href="#xing"]\').click()'); await route("xing");
    await poll(()=>ev('Boolean(document.querySelector(".xing-art image"))'));
    await ev('document.querySelector(\'[data-xing="hotpot"]\').click()');
    await check('document.querySelector("#xing-dialog").open && document.querySelector("#xing-scene [data-xing-art=hotpot]") !== null');
    await poll(()=>ev('document.querySelector("#xing-scene .xing-frame")?.getAnimations().length===1'));
    assert.equal(await ev('document.querySelectorAll("#xing-scene .xing-frame").length'),4);
    await ev('Promise.all(document.querySelector("#xing-dialog").getAnimations().map(anim=>anim.finished))');
    await check('(async()=>{const i=new Image();i.src="xing-atlas.png";await i.decode();return i.naturalWidth===1152 && i.naturalHeight===768})()');
    const shot=await send("Page.captureScreenshot",{format:"png",fromSurface:true});
    await fs.writeFile(process.argv[3],Buffer.from(shot.data,"base64"));
    await ev('document.querySelector("#xing-close").click(); document.querySelector(\'[data-xing="run"]\').click()');
    await check('document.querySelector("#xing-dialog").open && document.querySelectorAll("#xing-scene [data-xing-art=run] .xing-frame").length===4');
    await send("Emulation.setEmulatedMedia",{features:[{name:"prefers-reduced-motion",value:"reduce"}]});
    assert.equal(await ev('document.querySelector("#xing-scene .xing-frame").getAnimations().length'),0);
    await check('getComputedStyle(document.querySelector("#xing-scene .xing-frame-0")).visibility==="visible"');
    console.log("0.6.1 browser passed: real touch input, primary navigation, secondary entry/next/back, ignored vertical swipe, model help, both polished animations and reduced motion.");
  } finally {
    ws?.close();
    edge.kill();
  }
})().catch(error => {console.error(error);process.exitCode=1;});