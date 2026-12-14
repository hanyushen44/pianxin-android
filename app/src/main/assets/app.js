"use strict";
(() => {
const native = window.SakuraNative;
const screen = document.querySelector("#screen");
const status = document.querySelector("#status");
const settings = document.querySelector("#settings");
const goodbye = document.querySelector("#goodbye");
const xingDialog = document.querySelector("#xing-dialog");
const xing = () => window.PxXing;
let xingFocus, openedArrival;
const xingDemo = {
 run:{topic:"run",text:"今晚要是有空，跑一小圈去？不赶时间，跑够了就回来。"},
 hotpot:{topic:"hotpot",text:"今晚要是不想热剩菜，预算也合适的话，要不要去吃顿火锅？"}
};
function xingLink() {
 return xing()?'<a class="compact-link" href="#xing">认识小杏 · 看看它的邀约</a>':"";
}
function xingPage() {
 return back + '<p class="eyebrow">偏心一下的小友</p><h1>你好，我是小杏。</h1>' + xing().art("hello") +
  '<p class="muted">我会记着你提过的小事。遇到合适的时候，才来问一句：要不要一起去？</p>' +
  '<div class="guide-actions"><button class="primary" data-xing="run">看小杏跑步</button><button data-xing="hotpot">看小杏涮火锅</button></div>' +
  '<p class="hint">这是演示，不会记录你的偏好或发送通知。</p>';
}
function openXing(row,label) {
 if (!xingDialog || !row || !xing()) return false;
 if (xingDialog.open) closeXing(false);
 xingFocus = document.activeElement;
 document.querySelector("#xing-scene").innerHTML=xing().art(row.topic);
 document.querySelector("#xing-caption").textContent=label;
 document.querySelector("#xing-message").textContent=row.text;
 document.querySelector("#xing-source").textContent=row.reason||"";
 if (typeof xingDialog.showModal==="function") xingDialog.showModal();
 else { xingDialog.setAttribute("open",""); document.querySelector("main").setAttribute("inert",""); }
 document.querySelector("#xing-close").focus();
 return true;
}
function cleanXing(restore=true) {
 document.querySelector("#xing-scene").replaceChildren();
 if (restore && xingFocus?.isConnected) xingFocus.focus();
 xingFocus=null;
}
function closeXing(restore=true) {
 if (!xingDialog?.open) return false;
 if (typeof xingDialog.close==="function") xingDialog.close();
 else { xingDialog.removeAttribute("open"); document.querySelector("main").removeAttribute("inert"); }
 cleanXing(restore);
 return true;
}
if (xingDialog) {
 document.querySelector("#xing-close").addEventListener("click",()=>closeXing());
 xingDialog.addEventListener("cancel",event=>{event.preventDefault();closeXing();});
}

const storageKey = "sakura-treat-v1"; // Keep existing profiles on upgrade.
const groups = { food: "吃点好的", home: "在家放松", walk: "出去走走", play: "玩点喜欢的", friends: "和朋友见面" };
const budgets = { free: "免费优先", low: "30 元以内", medium: "80 元以内", flexible: "看情况" };
const windows = { weekday: "工作日傍晚", friday: "周五傍晚", weekend: "周末下午" };
const frequencies = { low: "低", medium: "中", high: "高", off: "关闭" };
const gaps = { low: 72, medium: 36, high: 24 };
const defaults = { interests: [], budget: "free", window: "weekday", frequency: "medium" };
const fields = [
  ["favorites", "特别喜欢什么？", "老电影、火锅、独立游戏"],
  ["lowEnergy", "累的时候，做什么最舒服？", "在家听歌，不想做饭"],
  ["limits", "有什么想避开的？", "不吃辣，不想出门，周日想独处"],
  ["duration", "通常能留多少时间？", "工作日十分钟，周末一小时"]
];

// Local choices use only existing resources. Never recycle untrusted AI text into this pool.
const regular = {
  food: [
    "家里有喜欢的热饮吗？倒一杯，找个舒服的位置慢慢喝。",
    "要不要用家里现成的食材，做一份喜欢的小点心？",
    "下一顿，挑家里自己最喜欢的碗，给平常的饭换个样子。"
  ],
  home: [
    "有空的话，要不要把收藏的电影打开？从最喜欢的那一幕看起。",
    "换上最舒服的衣服，把灯调暗一点，给自己留一小会儿。",
    "有没有一首很久没听的歌？让它从头放到尾。"
  ],
  walk: [
    "方便出门的话，换双舒服的鞋，到附近走走。想回来的时候就回来。",
    "要不要去常走的那条路，今天换个方向看看？",
    "如果正好有空，去附近找一个能看见天空的地方坐一会儿。"
  ],
  play: [
    "要不要打开一款喜欢的老游戏？不用清任务，随便逛逛也好。",
    "把放了一阵的小爱好拿出来，玩到想停的时候就停。",
    "有没有一个没做完的手作？今天只玩最喜欢的那一步。"
  ],
  friends: [
    "如果想见谁，问问对方有没有空一起散个步。不急着约好时间。",
    "要不要给惦记的朋友发一句近况？不用等回复。",
    "想聊天的话，挑一件最近觉得好笑的小事，讲给朋友听。"
  ]
};
const shortIdeas = {
  food: ["倒一杯家里已有的饮品，坐下来喝两口？先不用忙别的。", "手边有一点喜欢的吃的吗？没有也不用特地去买。"],
  home: ["坐在最舒服的位置，听一首喜欢的歌？随时都可以停。", "要不要调一调灯光，靠一会儿？这五分钟不用完成什么。"],
  walk: ["如果方便，去门口透一会儿气。走不到哪儿也没关系。", "要不要在窗边待一小会儿，看看外面的天？"],
  play: ["打开已有的游戏，看看收藏或走两步？选能随时退出的模式，不必开一局。", "随手画几笔，或把搁下的小爱好拿出来摆弄一会儿？不用做完。"],
  friends: ["想起谁的话，可以只发一句近况，不用等回复。", "要不要给想见的人留条短消息？现在不想说话也可以改天。"]
};
const quietIdeas = ["如果现在方便，要不要给自己留一小会儿？怎么过，由你选。", "有没有一件不花钱、现在就想做的小事？没有也没关系。"];
const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
const off = basic => basic.window === "paused" || basic.frequency === "off";
const frequency = basic => off(basic) ? "off" : has(frequencies, basic.frequency) ? basic.frequency : "medium";
const timeWindow = basic => has(windows, basic.window) ? basic.window : defaults.window;
let sessionShort = false;
let nowMinutes = 0;
let recalled = null;
const knownIdeaIds = new Map();
const quietOnly = "这会儿没有合适的主意。先停在这儿也可以。";
let shortIndex = 0;
let lastVisit = "";
let lastRenderedHash;
let lastMessage = "";
let welcomeIndex = 0;
let welcomeChoice = "";
const guideRoutes = ["guide","guide-choice","guide-reminders","letter","why"];
const welcomeIdeas = [
  "手边有杯水的话，先喝两口。杯子放下以后，再决定接下来做什么。",
  "找个坐着舒服的地方，听完一首喜欢的歌。不用专门挑，第一首想到的就好。",
  "要不要靠在椅背上待一小会儿？可以什么也不做，想起来了再起身。"
];
function welcome(state) {
  return '<section class="welcome"><p class="eyebrow">第一次见面</p><h1>要不要先歇一会儿？</h1>' +
    '<p class="muted">我偶尔会捎个你做得到的小提议。不用先忙完，才轮到自己。</p></section>' +
    '<section class="card suggestion welcome-card"><p class="eyebrow">现在就可以试试</p>' +
    '<p class="message" aria-live="polite">' + welcomeIdeas[welcomeIndex] + '</p>' +
    '<div class="actions"><button id="preview-next" class="plain">换个主意</button></div></section>' +
    '<p class="muted">就停在这儿也好。想让下次的建议更合口味，再来慢慢选。</p>' +
    '<div class="guide-actions">'+(window.PxMemory?memoryLink()+(memoryRows(state).length?'<a class="compact-link" href="#known">我记住了什么</a>':''):"")+'<a class="compact-link guide-link" href="#guide">先认识一下</a><a class="compact-link" href="#letter">直接看一封试信</a>'+xingLink()+'</div>';
}
let midnightTimer;
let renderedSuggestion = null;
let restoreFocus = null;

let draftMemory = "";
let candidateMemory = [];
let memoryEdit = "";
let justRemembered = "";
const memoryRows = state => Array.isArray(state.memories) ? state.memories : [];
function memoryLink() {
 return '<a class="primary full" href="#remember">随口说一句</a>';
}
function memoryEntry() {
 const names = window.PxMemory.titles;
 return '<a class="back" href="#home">先回去</a><h1>' + (memoryEdit ? '改改这件事' : '有什么想做，但没顾上的？') + '</h1>' +
  '<p class="muted">一句就够。你说过的想法，我可以留着，遇到合适的时候再约你。只存在这台手机上。</p>' +
  '<form id="memory-draft" class="card memory-card"><label class="field">随口说一句<textarea name="memory" maxlength="200" rows="3" required placeholder="好久没吃火锅了，有点想吃。">' +
   escape(draftMemory) + '</textarea></label><button class="primary full" type="submit">看看我记住了什么</button></form>' +
   (candidateMemory.length ? '<section class="card memory-card memory-review"><h2>我听到的是</h2><ul>' + candidateMemory.map(r =>
   '<li>' + (r.on ? '' : '不再提：') + escape(names[r.id]) + (r.until ? '（暂时）' : '') + '</li>').join('') +
   '</ul><p class="muted">如果我听岔了，改上面那句话，再点一次「看看」。</p><button class="primary full" data-memory="confirm">就这么记</button></section>' : '');
}
function memoryPreview(state) {
 const row = memoryRows(state).find(r=>r.id===justRemembered) || [...memoryRows(state)].reverse().find(r=>window.PxMemory.cards[r.id] && r.on);
 const note = window.PxMemory.decision(state,row,Date.now(),true);
 return '<a class="back" href="#home">回到首页</a><h1>这件事记下了</h1>' +
   (note ? '<section class="card letter-card"><p class="eyebrow">现在试读 · 不会发通知</p><p class="message">'+escape(note.text)+'</p><p class="muted">'+escape(note.reason)+'</p>' +
      (xing() ? '<button data-xing="preview">看小杏怎么开口</button>' : '') + '</section>' :
   '<section class="card"><p>先给你留着。要是时间、预算不合适，或者你说不想做了，我就不提。</p></section>') +
   '<div class="guide-actions">'+(!state.basic || off(state.basic) ? '<a class="primary" href="#basic">想偶尔收到来信</a>' :
    native && !native.notificationsEnabled() ? '<button type="button" class="primary full" id="permit">允许手机通知</button>' : '') +
   '<a class="compact-link" href="#known">看看我记住了什么</a><a class="compact-link" href="#home">就到这里</a></div>';
}
function memoryList(state) {
 const names=window.PxMemory.titles;
 return '<section class="card memory-card"><h2>你提过的小事</h2>' +
   (memoryRows(state).length ? memoryRows(state).filter(r=>names[r.id]).map(r=>'<div class="memory-row"><p>'+escape(names[r.id]) +
    (!r.on ? ' · 不再提' : r.until && r.until<=Date.now() ? ' · 已过期' : r.until ? ' · 暂时' : '')+'</p><div class="actions">' +
    '<button data-memory="edit" data-topic="'+r.id+'">改一句</button>' +
    (window.PxMemory.cards[r.id] ? '<button data-memory="'+(r.on?'mute':'unmute')+'" data-topic="'+r.id+'">'+(r.on?'别再提':'可以再提')+'</button>' : '') +
    '<button class="plain" data-memory="forget" data-topic="'+r.id+'">忘掉</button></div></div>').join('') :
    '<p class="muted">还没留下想做的小事。</p>') + memoryLink()+'</section>';
}
function saveMemory(state,rows) {
 state.memories=rows;
 state.memoryOnboarded=true;
 state.version=(Number(state.version)||0)+1;
 delete state.lastDelivered;
 return persist(state);
}
function goMemory(route) {
 location.hash="#"+route;
 render();
}

function escape(value = "") {
  return String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function say(message) {
  status.textContent = message;
}
function load() {
  try {
    const raw = native ? native.load() : localStorage.getItem(storageKey);
    const state = raw ? JSON.parse(raw) : {};
    if (!state || typeof state !== "object" || Array.isArray(state)) return null;
    if (state.basic && (!Array.isArray(state.basic.interests) || !state.basic.interests.length ||
        state.basic.interests.some(key => !has(groups, key)) || !has(budgets, state.basic.budget))) return null;
    if (state.feedback && !Array.isArray(state.feedback)) return null;
    if (state.saved && !Array.isArray(state.saved)) return null;
    if (state.blockedIdeas && !Array.isArray(state.blockedIdeas)) return null;
    return state;
  } catch (_) { return null; }
}
function persist(state) {
  try {
    const json = JSON.stringify(state);
    if (native) native.save(json);
    else localStorage.setItem(storageKey, json);
    // The bridge can return void. Verify before showing any "saved" or "off" UI.
    const actual = load();
    if (actual && actual.version === state.version && actual.skipAt === state.skipAt &&
        actual.basic?.frequency === state.basic?.frequency &&
        actual.guideSeen === state.guideSeen && actual.basic?.window === state.basic?.window && actual.basic?.budget === state.basic?.budget &&
        JSON.stringify(actual.basic?.interests) === JSON.stringify(state.basic?.interests) &&
        actual.memoryOnboarded === state.memoryOnboarded && actual.memoryDisabled===state.memoryDisabled &&
        JSON.stringify(actual.avoidCategories||[])===JSON.stringify(state.avoidCategories||[]) &&
        (actual.memories || []).length === (state.memories || []).length &&
        (state.memories || []).every((row,i)=>['id','on','until','contextUntil','kind','at','changed','pauseUntil'].every(k=>row[k]===(actual.memories[i]||{})[k])) &&
        JSON.stringify((actual.blockedIdeas || []).map(e => e && [e.id,e.text])) === JSON.stringify((state.blockedIdeas || []).map(e => e && [e.id,e.text])) &&
        JSON.stringify((actual.saved || []).map(e => e && [e.id,e.text])) === JSON.stringify((state.saved || []).map(e => e && [e.id,e.text])) &&
        (actual.feedback || []).length === (state.feedback || []).length &&
        (state.feedback || []).every((e,i) => ['type','text','at'].every(k => (actual.feedback[i] || {})[k] === (e || {})[k]))) return true;
  } catch (_) { /* The editable form remains intact. */ }
  say("没有保存成功，请稍后再试。");
  return false;
}
function isQuiet(state, now = new Date()) {
  return !!state.skipAt && new Date(state.skipAt).toDateString() === now.toDateString();
}
function candidates(state, brief = false, minutes = 0) {
  if (window.PxIdeas) {
    const ideas = window.PxIdeas.list(state, { minutes: minutes || (brief ? 5 : undefined) });
    if (Array.isArray(ideas)) {
      ideas.forEach(e => { if (typeof e.id === "string") knownIdeaIds.set(e.text,e.id); });
      return ideas.map(e => e.text).filter(text => !isVeto(state,text));
    }
  }
  const limits = String((state.detail || {}).limits || "");
  const duration = String((state.detail || {}).duration || "");
  const stay = /不.{0,4}(出门|外出|散步|出行)|只.{0,3}在家|不便走动|居家|不.{0,3}走路/.test(limits);
  const alone = /独处|不.{0,4}(社交|说话|见人|聊天|联系|朋友)|一个人|安静/.test(limits);
  const choices = brief || /(?:^|[^0-9])(?:[1-5]|[一二三四五])\s*分钟/.test(duration) ? shortIdeas : regular;
  const options = [];
  state.basic.interests.forEach(category => {
    if (category === "walk" && stay || category === "friends" && (alone || stay) ||
        category === "food" && /禁食|空腹|断食|不吃东西/.test(limits)) return;
    choices[category].forEach(text => {
      if (/不.{0,3}(做饭|下厨|烹饪)/.test(limits) && /做一份/.test(text)) return;
      if (/不.{0,3}(游戏|屏幕|手机)/.test(limits) && /游戏|电影|消息/.test(text)) return;
      if (/不.{0,3}(听歌|音乐)|安静/.test(limits) && /歌/.test(text)) return;
      if (/不.{0,3}(电影|视频)/.test(limits) && /电影/.test(text)) return;
      options.push(text);
    });
  });
  return (options.length >= 2 ? options : options.concat(quietIdeas)).filter(text => !isVeto(state,text));
}
function rotate(rows, index) {
  if (!rows.length) return [];
  const offset = Math.max(0, Number(index) || 0) % rows.length;
  return rows.slice(offset).concat(rows.slice(0, offset));
}
function populateFallback(state, changedFrom) {
  const rows = candidates(state);
  let offset = Math.max(0, Number(state.variant) || 0);
  if (changedFrom) {
    const current = rows.indexOf(changedFrom);
    offset = current >= 0 ? current + 1 : offset + 1;
  }
  state.variant = window.PxIdeas ? 0 : (rows.length ? offset % rows.length : 0);
  state.fallbackOptions = rotate(rows, state.variant).slice(0,9);
  state.fallback = state.fallbackOptions[0] || "";
}
const comparableIdea = text => String(text || "").normalize("NFKC").replace(/[\p{P}\p{Z}\s]+/gu,"").toLowerCase();
const isVeto = (state, text) => (state.blockedIdeas || []).some(e => e && comparableIdea(e.text) === comparableIdea(text));
function visibleSuggestion(state) {
  if (recalled) return { label: "从你留下的小事里 · 不一定适合现在", text: recalled };
  if (nowMinutes || sessionShort) {
    const minutes = nowMinutes || 5;
    return { label: sessionShort ? "5 分钟内 · 不用额外花钱" : minutes + " 分钟 · 这会儿的建议", text: rotate(candidates(state, true, minutes), shortIndex)[0] || quietOnly };
  }
  const delivered = state.lastDelivered;
  if (delivered && delivered.version === state.version && typeof delivered.text === "string" && delivered.text.trim() && !isVeto(state, delivered.text)) {
    return { label: delivered.source === "ai" ? "AI 建议" : "本地建议", text: delivered.text };
  }
  return { label: "本地建议", text: rotate(candidates(state), window.PxIdeas ? 0 : state.variant)[0] || quietOnly };
}

function choices(name, entries, value, multi = false) {
  return Object.entries(entries).map(([key, label]) => {
    const checked = multi ? value.includes(key) : value === key;
    return `<label class="choice"><input type="${multi ? "checkbox" : "radio"}" name="${name}" value="${key}" ${checked ? "checked" : ""}><span>${escape(label)}</span></label>`;
  }).join("");
}
const back = '<a class="back" href="#home">回到首页</a>';
function scheduleHelp(value) {
  return value === "off" ? "不推送。想看的时候，打开首页就好。" :
    `常规提醒至少间隔 ${gaps[value]} 小时，只在选定时段考虑发送，不保证每次都有。`;
}
function guidePage(page, state) {
  const leave = '<a class="compact-link" href="#home">先回首页</a>';
  const link = (route,label) => '<a class="primary guide-link" href="#' + route + '">' + label + '</a>';
  const letter = {
    home: "今晚开盏小灯，挑首熟悉的歌放完。歌停了，想接着忙还是再坐一会儿，都随你。",
    play: "打开以前喜欢的游戏，在熟悉的地方随便走走。不赶任务，觉得够了就关。",
    walk: "方便出门的话，就走到附近看一眼天色。不用走远，想回来就回来。"
  };
  if (page === "letter") return '<p class="eyebrow">应用内演示 · 不会发送通知</p><h1>给你的一封试信</h1>' +
    '<section class="card letter-card"><p class="message">' + (letter[welcomeChoice] || letter.home) + '</p><p>偏心一下</p></section>' +
    '<p class="muted">真正的提醒会随你留下的偏好而变。你不必打开应用，也不必回这封信。</p><div class="guide-actions">' +
    link(state.basic ? "home" : "basic",state.basic ? "回到首页" : "开始用偏心一下") + '<a class="compact-link" href="#guide-reminders">了解提醒</a></div>';
  if (page === "why" || page === "guide-reminders") return '<p class="eyebrow guide-progress">' + (page === "why" ? "关于提醒" : "认识一下 · 3 / 3") + '</p><h1>什么时候会来找你？</h1>' +
    '<section class="card guide-step"><p>只有你打开应用里的提醒、选好方便的时段，并允许手机显示通知，我才可能在那个时段给你留一封信。</p>' +
    '<p>频率是两次常规提醒之间的最短间隔，不是闹钟。到了时段只是看看有没有合适的主意，没有就不发。你也可以一直关着，想看时再打开应用。</p>' +
    '<p>想先看看信长什么样？下面的试信只在应用里出现，不需要通知权限。</p></section>' +
    '<div class="guide-actions">' + link("letter","看一封试信") + (page === "why" ? '<a href="#basic" class="compact-link">去调整提醒</a>' : '<a href="#guide-choice" class="compact-link">上一步</a>') + leave + '</div>';
  if (page === "guide-choice") return '<p class="eyebrow guide-progress">认识一下 · 2 / 3</p><h1>挑个你愿意留给自己的小空当</h1>' +
    '<p class="muted">这一选只用来写待会儿的试信，不会保存，也不用交代近况。</p><div class="choices guide-step">' +
    [["home","在家待一会儿"],["play","玩点熟悉的"],["walk","到附近转转"]].map(([id,label]) =>
      '<button type="button" data-guide-choice="' + id + '" aria-pressed="' + (welcomeChoice === id) + '">' + label + '</button>').join("") +
    '</div><div class="guide-actions">' + link("guide-reminders", welcomeChoice ? "继续，看看什么时候来信" : "先不选，继续看看") +
    '<a href="#guide" class="compact-link">上一步</a>' + leave + '</div>';
  return '<p class="eyebrow guide-progress">认识一下 · 1 / 3</p><h1>我能帮你想一件今天做得来的小事</h1>' +
    '<section class="card guide-step"><p>有时只想歇一会儿，连想做什么都嫌麻烦。你可以来这儿挑一个主意，不用打卡，不用给我交代。</p>' +
    '<p class="message">比如，从喜欢的电影里，只看最喜欢的那一幕。不必把整部电影看完。</p></section><div class="guide-actions">' +
    link("guide-choice","好，再往下看看") + leave + '</div>';
}
function basicForm(state) {
  const inferred = window.PxMemory ? [...new Set(memoryRows(state).filter(r=>r.on && window.PxMemory.cards[r.id]).map(r=>window.PxMemory.cards[r.id][1]))].slice(0,3) : [];
  const basic = state.basic || {...defaults,interests:inferred,frequency:"off"};
  const value = frequency(basic);
  return `${state.basic ? back : '<a class="back" href="#home">先回去歇一会儿</a>'}
    <h1>${state.basic ? "基础偏好" : "什么事做起来刚刚好？"}</h1>
    <p class="muted">${state.basic ? "按最近的生活来选，随时可以改。" : "挑一两件最近还想做的事就好。不喜欢的，不必勉强。"}</p>
    <form id="basic" class="card">
      <fieldset><legend>平时你喜欢怎么歇一歇？选 1–3 项</legend><div class="choices">${choices("interest", groups, basic.interests, true)}</div></fieldset>
      <fieldset><legend>花多少，你觉得自在？</legend><div class="choices">${choices("budget", budgets, basic.budget)}</div></fieldset>
      <fieldset><legend>推送频率</legend><div class="choices frequency">${choices("frequency", frequencies, value)}</div>
        <p class="hint" id="gap-help" aria-live="polite">${scheduleHelp(value)}</p>
        ${state.basic ? "" : '<button type="button" class="plain" id="enable-medium">想收信了？按中频开启（最少间隔 36 小时）</button>'}
      </fieldset>
      <fieldset id="window-options" ${value === "off" ? "hidden" : ""}><legend>什么时候方便？</legend><div class="choices">${choices("window", windows, timeWindow(basic))}</div>
        <p class="hint">工作日和周五从 18:30 开始，周末从 15:30 开始。以手机当地时间为准。</p>
      </fieldset>
      <button class="primary full" type="submit">${state.basic ? "保存基础偏好" : "看看第一条建议"}</button>
    </form>`;
}
function detailsForm(state) {
  const detail = state.detail || {};
  return `${back}<h1>详细偏好</h1>
    <p class="muted">有些事不必天天说。要是你有特别喜欢的，或者不想被提起的，可以留一句。离线只能识别部分限制；接入 AI 后，这些文字会用于生成提醒，请别填敏感信息。</p>
    <form id="detail" class="card">${fields.map(([key, title, placeholder]) =>
      `<label class="field">${title}<input name="${key}" value="${escape(detail[key] || "")}" placeholder="${placeholder}" maxlength="120"></label>`
    ).join("")}<button class="primary full" type="submit">保存详细偏好</button></form>`;
}
function reminderCard(state, quiet) {
  const freq = frequency(state.basic);
  const edit = '<a href="#why" class="compact-link">为什么会来找我？</a> <a href="#basic" class="compact-link">调整</a>';
  const head = `<div class="row"><h2>主动提醒</h2>${edit}</div>`;
  if (freq === "off") return `<section class="card">${head}<p class="muted">推送已关闭</p></section>`;
  const schedule = `${windows[timeWindow(state.basic)]} · ${frequencies[freq]}频 · 至少间隔 ${gaps[freq]} 小时`;
  if (!native) return `<section class="card">${head}<p>${schedule}</p><p class="muted">浏览器预览，不会发送系统通知。</p></section>`;
  let next = 0;
  let enabled = false;
  let log = "";
  try {
    next = Number(native.nextReminder());
    enabled = typeof native.notificationsEnabled === "function" ? !!native.notificationsEnabled() : next > 0;
    if (typeof native.reminderStatus === "function") log = String(native.reminderStatus() || "");
  } catch (_) { /* Show an actionable state rather than claiming a notification. */ }
  const time = next > 0 && Number.isFinite(next) ? new Date(next).toLocaleString("zh-CN", {
    month:"numeric",day:"numeric",weekday:"short",hour:"2-digit",minute:"2-digit"
  }) : "";
  const summary = !enabled ? "系统通知未开启，仍可在这里看建议。" :
    time ? `下次判断 · ${time}` : "系统通知已开启，等待安排。";
  return `<section class="card">${head}<p>${schedule}</p>
    <p class="muted">${escape(summary)}</p>
    ${!enabled && !quiet ? '<button id="permit">启用系统通知</button>' : ""}
    ${!quiet ? `<details class="diagnostics"><summary>提醒状态与试发</summary>
      ${log ? `<p class="muted">${escape(log)}</p>` : ""}
      <p class="muted">这里的试发只检查手机通知，不代表平时会来信；手机休眠可能延迟送达。<a href="#letter">只看应用内试信</a></p>
      ${enabled ? '<div class="actions"><button id="sample">一分钟后试发</button><button id="permit">系统通知设置</button></div>' : ""}
    </details>` : ""}
  </section>`;
}
function readLetters() {
  if (!native || typeof native.letters !== "function") return [];
  try {
    const rows = JSON.parse(native.letters());
    if (!Array.isArray(rows)) return null;
    return rows.filter(e => e && typeof e.id === "string" && e.id && typeof e.text === "string" && e.text && Number.isFinite(e.at)).slice(0,60);
  } catch (_) { return null; }
}
function lettersPage(state) {
  const rows = readLetters();
  return back + '<p class="eyebrow">偏心一下 · 信箱</p><h1>留下的信</h1>' +
    '<p class="muted">这里只留正式发出的来信，不代表手机一定显示了通知。应用内试信不放在这里。</p>' +
    (rows === null ? '<section class="card"><p>暂时读不到信箱。没有改动原来的信。</p><button id="retry">再看看</button></section>' :
    !rows.length ? '<section class="card empty-state"><p>这里还没有信。今天想找个歇一会儿的主意，可以先看看首页。</p><a class="primary guide-link" href="#home">看看今天的小事</a><br><a class="compact-link" href="#why">什么时候才会来信？</a></section>' :
    '<div class="saved-list">' + rows.map(row => {
      const at = new Date(row.at).toLocaleString("zh-CN",{month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit"});
      const id = escape(row.id);
      const kept = (state.saved || []).some(e => e && comparableIdea(e.text) === comparableIdea(row.text));
      const vetoed = isVeto(state,row.text);
      return '<section class="card letter-card"><div class="row"><p class="eyebrow">' + escape(at) + '</p></div><p class="message">' +
        escape(row.text) + '</p>' + (row.reason ? '<p class="muted">' + escape(row.reason) + '</p>' : '') +
        (row.topic && window.PxMemory?.cards[row.topic] ? '<div class="actions">'+(xing()?'<button data-letter="'+id+'" data-action="xing-view">看小杏的邀约</button>':'')+'<button class="primary" data-letter="'+id+'" data-action="memory-yes">想试试</button><button data-letter="'+id+'" data-action="memory-today">今天不用</button><button class="plain" data-letter="'+id+'" data-action="memory-stop">别再提这件事</button><button class="plain" data-letter="'+id+'" data-action="remove">移出信箱</button></div></section>' :
        '<div class="actions"><button class="primary" data-letter="' + id + '" data-action="keep" ' + (kept ? 'disabled' : '') + '>' + (kept ? '已留起来' : '留起来') +
        '</button><button class="plain" data-letter="' + id + '" data-action="veto" ' + (vetoed ? 'disabled' : '') + '>' + (vetoed ? '已避开' : '这个不适合我') +
        '</button><button class="plain" data-letter="' + id + '" data-action="remove">移出信箱</button></div></section>');
    }).join("") + '</div>');
}
function knownPage(state) {
  const blocked = (state.blockedIdeas || []).filter(e => e && typeof e.text === "string");
  const basic = state.basic;
  if (!basic) return back + '<h1>我告诉你的</h1>' + memoryList(state);
  return back + '<h1>我告诉你的</h1><p class="muted">这里只显示你明确留下的信息，不猜你的心情或日程。</p>' +
    '<section class="card"><h2>喜欢的方向</h2><p>' + basic.interests.map(x => escape(groups[x])).join("、") +
    '</p><h2>来信约定</h2><p>' + (off(basic) ? "暂不来信" : escape(windows[timeWindow(basic)] + " · " + frequencies[frequency(basic)] + "频")) +
    '</p><a class="compact-link" href="#basic">调整这些偏好</a></section>' +
    (window.PxMemory ? memoryList(state) : '') +
    '<section class="card"><h2>以后避开的小事</h2>' +
    (blocked.length ? blocked.map((row,i) => '<div class="row"><p>' + escape(row.text) +
      '</p><button class="plain" data-restore-veto="' + i + '">不再避开</button></div>').join("") :
      '<p class="muted">还没有。你可以在信箱里标记「这个不适合我」。</p>') + '</section>';
}
function savedPage(state) {
  const entries = (state.saved || []).filter(e => e && typeof e.text === "string" && e.text);
  return back + '<h1>留住的小事</h1><p class="muted">不用把今天过成昨天。这里只留你想再看一眼的主意。</p>' +
    (entries.length ? '<div class="saved-list">' + entries.map((e,i) =>
      '<section class="card"><p>' + escape(e.text) + '</p><div class="actions"><button class="primary" data-saved="' + i + '" data-action="recall">拿出来看看</button><button class="plain" data-saved="' + i + '" data-action="remove">移除</button></div></section>'
    ).join("") + '</div>' : '<section class="card empty-state"><p>还没有留下小事。下次遇到想再试的主意，点一下「留住这件小事」。</p></section>');
}
function home(state) {
  const now = new Date();
  const quiet = isQuiet(state, now);
  if (quiet) {
    const midnight = new Date(now);
    midnight.setHours(24, 0, 0, 0);
    midnightTimer = setTimeout(() => {
      say("");
      render();
    }, midnight - now);
  }
  const day = now.toLocaleDateString("zh-CN", {month: "long", day: "numeric", weekday: "long"});
  renderedSuggestion = quiet ? null : visibleSuggestion(state);
  const kept = renderedSuggestion && (state.saved || []).some(e => e && e.text === renderedSuggestion.text);
  const liked = (state.feedback || []).some(e => e && e.type === "good" && renderedSuggestion && e.text === renderedSuggestion.text);
  return `<p class="eyebrow">${escape(day)}</p>
    ${window.PxMemory ? memoryLink() : ""}
    ${xingLink()}
    ${quiet ? `<h1>今天就到这里</h1><section class="card quiet"><p>好，今天不再打扰。你不用补做什么。</p><button id="resume">恢复今天的建议</button></section>` :
      `<h1>给自己留个小空当</h1>
      <section class="card suggestion">
        <div class="row"><p class="eyebrow">${escape(renderedSuggestion.label)}</p><span class="spark" aria-hidden="true">✳</span></div>
        <p class="message" aria-live="polite">${escape(renderedSuggestion.text)}</p>
        <div class="actions feedback"><button class="primary" data-feedback="good" ${liked || renderedSuggestion.text === quietOnly ? "disabled" : ""}>${liked ? "已喜欢" : "喜欢这个"}</button>
          <button data-feedback="change" ${renderedSuggestion.text === quietOnly ? "disabled" : ""}>换一个</button><button class="plain" data-feedback="skip">今天不想做</button></div>
      <button class="plain" id="keep-idea" ${kept || renderedSuggestion.text === quietOnly ? 'disabled' : ''}>${kept ? '已留住' : '留住这件小事'}</button>
      </section>
      <div class="now-options" aria-label="这会儿留多少时间？">
        ${[5,15,30].map(min => '<button aria-pressed="' + (nowMinutes === min) + '" data-minutes="' + min + '">' + min + ' 分钟</button>').join('')}
      </div><p class="hint">只影响这会儿的建议。不选也可以。</p>
      <button id="short-moment" class="moment" aria-pressed="${sessionShort}">${sessionShort ? "回到平常的建议" : "只想歇一小会儿"}</button>`}
    ${!state.guideSeen && !quiet ? '<section class="card guide-step"><p>还不知道从哪儿开始？先看看我会在什么时候来信。</p><div class="actions"><a class="primary guide-link" href="#guide">先认识一下</a><button class="plain" id="dismiss-guide">先不用</button></div></section>' : ""}
    <nav class="home-places" aria-label="可以去的地方">
      <a class="compact-link" href="#guide">偏心一下怎么用？</a>
    </nav>
    ${reminderCard(state, quiet)}
    <a class="compact-link" href="#detail">还有什么想让我避开？</a>`;
}
function preferences(state) {
  let connection = {};
  if (native) {
    try { connection = JSON.parse(native.connection()) || {}; } catch (_) { /* Never expose a stored access code. */ }
  }
  return `${back}<h1>我的偏好</h1>
    <div class="section-links">
      <a href="#basic">基础偏好<span>推送 · ${frequencies[frequency(state.basic)]}</span></a>
      <a href="#detail">详细偏好<span>口味、时长和限制</span></a>
      <a href="#known">我告诉你的<span>来信约定与避开的小事</span></a>
    </div>
    <p class="muted">偏好和最近 6 条反馈保存在本机。离线建议按所选方向轮换，不会根据点赞自动排序。</p>
    ${native ? `<details class="card"><summary>AI 服务 · ${connection.url ? "已保存地址" : "未连接"}</summary>
      <p class="muted">可选。保存后，提醒判断和试发时会把基础与详细偏好、近期反馈、时间信息发给所填服务，可能转交云端模型。只连接信任的服务；不连接也可以用。</p>
      <form id="connection">
        <label class="field">服务地址<input name="url" type="url" required maxlength="220" placeholder="https://…" value="${escape(connection.url || "")}"></label>
        <label class="field">内测访问码<input name="token" type="password" maxlength="150" placeholder="${connection.url ? "地址不变时留空可保留原访问码" : "输入内测访问码"}" autocomplete="off"></label>
        <div class="actions"><button type="submit" class="primary">保存连接</button>${connection.url ? '<button id="disconnect" type="button">断开连接</button>' : ""}</div>
      </form>
    </details>` : ""}`;
}

function mainTabs(page) {
  const tabs = [["home","首页"],["letters","信箱"],["saved","留住的小事"],["prefs","偏好"]];
  if (!tabs.some(([id]) => id === page)) return "";
  return '<nav class="main-tabs home-places" aria-label="主要页面">' +
    tabs.map(([id,label]) => '<a href="#' + id + '"' + (id === page ? ' aria-current="page"' : '') + '>' + label + '</a>').join("") +
    '</nav>';
}
const freshBasic = ()=>({interests:["home","walk"],window:"natural",budget:"flexible",frequency:"off"});
let conversation=[],chatDraft="",chatPending="",chatTimer;
const chatConfigured=()=>{
  try { return native && typeof native.talk==="function" && !!modelConfig().ready; } catch (_) {return false;}
};
const secondary=(id,label,sub="")=>'<a class="menu-link" href="#'+id+'"><strong>'+label+'</strong>'+(sub?'<span>'+sub+'</span>':'')+'<i aria-hidden="true">›</i></a>';
function shellMenu(page) {
 const tabs=[["home","首页"],["chat","聊天"],["letters","信箱"],["prefs","设置"]];
 return '<nav class="shell-tabs" aria-label="一级菜单">'+tabs.map(([id,label])=>'<a href="#'+id+'"'+(page===id?' aria-current="page"':'')+'>'+label+'</a>').join("")+'</nav>';
}
function quietHome(state) {
 const note=!isQuiet(state)&&window.PxMemory?.pick(state);
 const greeting=isQuiet(state)?"今天安静一点。":note?note.text:"手边有杯喜欢的热饮的话，要不要慢慢喝完再忙？";

 return '<section class="quiet-home"><p class="eyebrow">偏心一下</p><h1>偶尔对自己好一点。</h1>'+
  (xing()?xing().art("hello"):"")+'<div class="quiet-quote"><p>'+greeting+'</p><span>小杏</span></div><p class="hint">'+(note?escape(note.reason)+' <a href="#known">查看或忘掉</a>':isQuiet(state)?"":"随心一提 · 没有引用个人记忆")+'</p></section>';
}
function quietChat() {
 const configured=chatConfigured();
 return '<section class="quiet-chat"><h1>小杏</h1>'+
  (conversation.length?'<div class="chat-stream" aria-live="polite">'+conversation.map(o=>'<div class="chat-line '+(o.role==="user"?"mine":"theirs")+'"><p>'+escape(o.text)+'</p></div>').join("")+'</div>':'<p class="muted">聊天随意，不用先介绍自己。</p>')+
  (!configured?'<p class="muted">小杏还没连接模型。首页和信箱不受影响。</p><a class="compact-link" href="#connection-page">模型连接</a>':
  '<form id="chat-send" class="chat-compose"><label class="field"><span class="sr-text">消息</span><textarea name="message" autocomplete="off" rows="2" maxlength="600" placeholder="想说就说" '+(chatPending?'disabled':'')+'>'+escape(chatDraft)+'</textarea></label><button class="primary" type="submit" '+(chatPending?'disabled':'')+'>'+(chatPending?'等一下':'发送')+'</button></form><p class="hint">发送时附带本次聊天最近 6 条对话。问「你记得什么」或「给我个建议」只在本机回答。<a href="#privacy">记忆与隐私</a></p>')+'</section>';
}
function quietSettings() {
 return '<h1>设置</h1><div class="menu-links" aria-label="二级菜单">'+
   secondary("notifications","通知","开启或关闭")+secondary("boundaries","不想收到的邀约","不选也可以")+
   secondary("privacy","记忆与隐私","查看或删除你在聊天中提过的事")+secondary("connection-page","模型连接","内测设置")+
   secondary("saved","收藏")+secondary("xing","关于小杏")+'</div>';
}
function quietNotifications(state) {
 const enabled=!!state.basic&&!off(state.basic);
 const systemBlocked=enabled&&native&&!native.notificationsEnabled();
 return backToSettings()+'<h1>通知</h1>'+
 '<section class="card"><div class="row"><strong>偶尔来信</strong><button type="button" data-quiet="toggle-notification" role="switch" aria-label="偶尔来信" aria-checked="'+enabled+'" class="'+(enabled?'primary':'')+'">'+(enabled?'开启':'关闭')+'</button></div>'+
 '<p class="hint">'+(enabled?'白天不定时来信。一天最多三封，不会为了凑数连发。':'关闭时，小杏不会发通知，信箱照常可用。')+'</p></section>'+
 (systemBlocked?'<p class="muted">手机还没允许这款应用发送通知。 <button class="plain" data-quiet="permission">打开系统权限</button></p>':'');
}
function neutralFallback(state) {
 const avoid=state.avoidCategories||[];
 state.fallbackOptions=["手边有杯喜欢的热饮的话，要不要慢慢喝完再忙？","有没有一首很久没听的歌？让它从头放到尾。","要不要翻开手边那本书，随便读两页？"];
 if(!avoid.includes("stay")) state.fallbackOptions.push("如果方便，要不要出去走一小段？不用特地去哪里。");
}
function backToSettings(){return '<a class="back" href="#prefs">返回设置</a>';}
const boundaryLabels={free:"不花钱的活动优先",stay:"不推荐出门",solo:"不推荐社交活动",beauty:"不推荐美甲、化妆等"};
function boundaryPage(state) {
 return backToSettings()+'<h1>不想收到的邀约</h1><p class="muted">不选也可以。不用告诉小杏任何身份信息。</p>'+
 '<form class="card" id="quiet-boundaries"><div class="choices">'+choices("boundary",boundaryLabels,state.avoidCategories||[],true)+'</div><button class="primary" type="submit">保存</button></form>';
}
function privacyPage(state) {
 return backToSettings()+'<h1>记忆与隐私</h1><p class="muted">只有你在聊天里主动明确提到、和邀约有关的内容才有可能被记住。只支持火锅、跑步等少数主题。心愿需要模型和本机同时认出；明确拒绝由本机优先处理。只存主题、来源类型和期限，不存原话。首页和主动邀约由手机挑选，不把已存记忆发给模型。关闭后保留原有条目，停用读写；已发给服务商的内容无法撤回。不保存整段聊天；关掉应用后，这次聊天会清空。</p>'+
 '<div class="menu-links">'+secondary("known","查看已记住的小事")+'</div><section class="card"><p>'+(state.memoryDisabled?'记忆已关。聊天照常。':'记忆开启。你可以随时关闭。')+'</p><button data-quiet="toggle-memory">'+(state.memoryDisabled?'开启记忆':'关闭记忆')+'</button></section>';
}
function quietKnown(state) {
 const rows=memoryRows(state).filter(r=>window.PxMemory?.titles[r.id]);
 return '<a class="back" href="#privacy">返回</a><h1>已记住的小事</h1>'+
  (rows.length?'<div class="saved-list">'+rows.map(r=>'<section class="card"><p>'+escape(window.PxMemory.label(r))+'</p><button class="plain" data-memory="forget" data-topic="'+r.id+'">忘掉</button></section>').join("")+'</div>':'<p class="muted">这里还没有内容。</p>');
}
const modelPresets={
 deepseek:{mode:"chat",url:"https://api.deepseek.com/chat/completions",model:"deepseek-flash"},
 openai:{mode:"chat",url:"https://api.openai.com/v1/chat/completions",model:""},
 responses:{mode:"responses",url:"https://api.openai.com/v1/responses",model:""},
 anthropic:{mode:"anthropic",url:"https://api.anthropic.com/v1/messages",model:""},
 gemini:{mode:"gemini",url:"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",model:""}
};
function modelConfig(){
 try{return native&&typeof native.directConfig==="function"?JSON.parse(native.directConfig()):{};}catch(_){return {};}
}
function connectionPage() {
 const cfg=modelConfig(), chosen=cfg.url?cfg:modelPresets.deepseek;
 const options=Object.entries({chat:"OpenAI 兼容聊天",responses:"OpenAI Responses",anthropic:"Anthropic Messages",gemini:"Gemini 原生接口"});
 return backToSettings()+'<h1>模型连接</h1><p class="muted">手机直连，不用开电脑。只在你发送消息时联系你选的模型。只向你信任的服务地址发送内容，服务方可能保留聊天。</p>'+
 (native&&typeof native.saveDirect==="function"?'<form id="direct-settings" class="card"><div class="field"><label for="model-preset">快选服务</label><select id="model-preset"><option value="">选一个模板（可跳过）</option><option value="deepseek">DeepSeek</option><option value="openai">OpenAI Chat</option><option value="responses">OpenAI Responses</option><option value="anthropic">Anthropic / Claude</option><option value="gemini">Google Gemini</option></select></div>'+
 '<label class="field">接口格式<select name="mode">'+options.map(([k,label])=>'<option value="'+k+'"'+(k===chosen.mode?' selected':'')+'>'+label+'</option>').join("")+'</select></label>'+
 '<label class="field">HTTPS 接口地址<input name="url" inputmode="url" value="'+escape(chosen.url||"")+'" autocomplete="off" required></label>'+
 '<label class="field">模型名<input name="model" value="'+escape(chosen.model||"")+'" autocomplete="off" required></label>'+
 '<label class="field">API 密钥<input name="secret" type="password" autocomplete="off" placeholder="'+(cfg.ready?'已保存；同地址可留空':'输入服务商提供的密钥')+'"></label>'+
 '<p class="hint">密钥只存在本机；保存设置不会自动测试或产生模型调用。</p><button class="primary" type="submit">保存连接</button>'+
 (cfg.ready?'<button type="button" class="plain" id="clear-direct">断开并删除密钥</button>':'')+'</form>':'<p class="muted">在安卓应用内可配置模型。</p>')+
 '<details class="card"><summary>接口不在清单里怎么办？</summary><p>如果服务商写着「兼容 OpenAI」，选兼容聊天，填它给的完整 HTTPS 请求地址和模型名。只有一串密钥时，无法可靠判断它属于哪家。如果接口格式不同，应用需要对应适配。</p></details>';
}

function localAnswer(text,state) {
 const request=text.replace(/[，。？?!！、\s]/g,"");
 const recall=/^(小杏)?(你)?(还)?记得(我|我的)?(什么|哪些事|什么事|说过什么|喜欢什么)$/.test(request);
 if(!recall&&!/^(小杏)?(给我个建议|给我一个建议|给个建议|有什么建议|今天做什么|今天做点什么|推荐点什么|我该干什么|根据我的记忆推荐一下)$/.test(request))return "";
 if(!state||state.memoryDisabled||!window.PxMemory)return "本机 · 记忆未启用，没有调用模型。";
 if(recall)return "本机 · "+(memoryRows(state).filter(r=>r.on&&(!r.until||r.until>Date.now())&&!(r.pauseUntil>Date.now())).map(r=>window.PxMemory.label(r)).join("；")||"目前没有正在使用的小事。");
 const note=!isQuiet(state)&&window.PxMemory.pick(state);
 return note?"本机 · "+note.text+" "+note.reason:"本机 · 现在没有合适的邀约，咱们不硬凑。";
}
function holdChat(text) {
 if(!chatConfigured() || chatPending || !text) return;
 chatDraft="";

 const state=load(),local=localAnswer(text,state);
 if(local){
   conversation=conversation.concat({role:"local",text:local}).slice(-18);render();return;
 }
 if(state&&!state.memoryDisabled&&window.PxMemory){
   const list=window.PxMemory.facts(text).filter(r=>r.kind!=="wish");
   if(list.length) {
     const rows=window.PxMemory.merge(memoryRows(state),list);
     if(!saveMemory(state,rows)){chatDraft=text;return;}
     conversation=[]; // never feed obsolete wishes back after a correction
   }
 }
 const trace=conversation.filter(r=>r.role==="user"||r.role==="assistant").slice(-6);
 conversation=conversation.concat({role:"user",text}).slice(-18);
 chatPending=String(Date.now());
 const ticket=chatPending;
 render();
 try{ native.talk(ticket,JSON.stringify(trace.concat({role:"user",text}))); }
 catch(_){ window.pxChatResult(ticket,{error:true});return;}
 chatTimer=setTimeout(()=>window.pxChatResult(ticket,{error:true}),34000);
}
window.pxChatResult=(ticket,result)=>{
 if(!chatPending||ticket!==chatPending) return;
 chatPending=""; clearTimeout(chatTimer);
 if(!result||typeof result.reply!=="string"||!result.reply.trim()) {
   const msg=({400:"模型不接受这次请求。请核对格式或模型名。",401:"密钥没有通过验证。",402:"模型账户的余额可能不足。",403:"这个密钥没有使用权限。",404:"找不到接口或模型，请检查地址和模型名。",429:"模型达到用量限制，请稍后再试。"})[result?.errorCode]||"模型暂时没回。想再发的话，可以稍后再试。";
   conversation=conversation.concat({role:"notice",text:msg}).slice(-18);
 } else {
   conversation=conversation.concat({role:"assistant",text:result.reply.trim().slice(0,700)}).slice(-18);
   const state=load();
   const latest=conversation.filter(r=>r.role==="user").at(-1)?.text||"";
   const confirmed=Array.isArray(result.memory)?result.memory:[];
   if(state&&!state.memoryDisabled&&window.PxMemory&&confirmed.length) {
     const explicit=window.PxMemory.facts(latest).filter(r=>r.kind==="wish"&&confirmed.includes(r.id));
     if(explicit.length) {
       const next=window.PxMemory.merge(memoryRows(state),explicit,confirmed);
       if(JSON.stringify(next)!==JSON.stringify(memoryRows(state))&&saveMemory(state,next))conversation.push({role:"local",text:"本机记下了："+next.filter(r=>explicit.some(e=>e.id===r.id&&e.at===r.at)).map(r=>window.PxMemory.titles[r.id]).join("、")});
     }
   }
 }
 if(lastVisit==="chat") render();
};
function noPromptPage(page,state) {
 switch(page){
   case "home":return quietHome(state);
   case "chat":return quietChat();
   case "letters":return lettersPage(state).replace(back,"");
   case "prefs":return quietSettings();
   case "notifications":return quietNotifications(state);
   case "boundaries":return boundaryPage(state);
   case "privacy":return privacyPage(state);
   case "known":return quietKnown(state);
   case "connection-page":return connectionPage();
   case "saved":return savedPage(state);
   case "xing":return xingPage();
   default:return quietHome(state);
 }
}

// Menu swipes are an addition to, not a replacement for, visible navigation.
const swipeRoots=["home","chat","letters","prefs"];
const swipeSettings=["notifications","boundaries","privacy","connection-page","saved","xing"];
function menuSwipeRoute(page,left) {
 const base=swipeRoots.indexOf(page);
 if(base>=0) return left && page==="prefs" ? swipeSettings[0] : swipeRoots[base+(left?1:-1)];
 if(page==="known") return left ? null : "privacy";
 const child=swipeSettings.indexOf(page);
 if(child>=0) return left ? swipeSettings[child+1] : "prefs";
 return null;
}
let swipeTrack=null, swallowClickUntil=0;
screen.addEventListener("touchstart",event=>{
 if(event.touches.length!==1 || goodbye.open || xingDialog?.open ||
    event.target.closest("input,textarea,button,select,[contenteditable],summary")) { swipeTrack=null; return; }
 const p=event.touches[0];
 if(p.clientX<21 || p.clientX>window.innerWidth-21) {swipeTrack=null;return;}
 swipeTrack={id:p.identifier,x:p.clientX,y:p.clientY,at:Date.now(),page:lastVisit};
},{passive:true});
screen.addEventListener("touchcancel",()=>{swipeTrack=null;},{passive:true});
screen.addEventListener("touchend",event=>{
 const track=swipeTrack;swipeTrack=null;
 if(!track || track.page!==lastVisit || goodbye.open || xingDialog?.open || Date.now()-track.at>650) return;
 const finger=Array.from(event.changedTouches).find(p=>p.identifier===track.id);
 if(!finger) return;
 const dx=finger.clientX-track.x,dy=finger.clientY-track.y;
 if(Math.abs(dx)<60 || Math.abs(dx)<Math.abs(dy)*1.45) return;
 const next=menuSwipeRoute(track.page,dx<0);
 if(!next||"#"+next===location.hash) return;
 swallowClickUntil=Date.now()+350;
 location.hash="#"+next;
},{passive:true});
screen.addEventListener("click",event=>{
 if(Date.now()<swallowClickUntil && event.sourceCapabilities?.firesTouchEvents && event.target.closest("a")){
    event.preventDefault();event.stopImmediatePropagation();
 }
},true);

function render() {
  clearTimeout(midnightTimer);
  lastRenderedHash = location.hash;
  const state = load();
  if (!state) {
    settings.hidden = true;
    screen.innerHTML = '<h1>暂时读不到偏好</h1><p>没有覆盖原有内容。请稍后再试。</p><button id="retry">重新读取</button>';
    return;
  }
  const route = location.hash.replace(/^#/, "");
  const showArrival = route === "xing-arrival" && xing() && !!state.basic;
  const alias={known:"known",letter:"letters",why:"notifications",basic:"notifications",detail:"boundaries"};
  const chosen=alias[route]||route;
  const page=showArrival?"letters":["home","chat","letters","prefs","notifications","boundaries","privacy","known","connection-page","saved","xing"].includes(chosen)&& (chosen!=="xing"||xing())?chosen:"home";
  const navigated = lastVisit !== page;
  if (navigated && lastVisit === "remember" && page !== "remember") { draftMemory=""; candidateMemory=[]; memoryEdit=""; }
  const firstPaint = !lastVisit;
  if (navigated) say("");
  lastVisit = page;
  settings.hidden = true;
  screen.innerHTML = shellMenu(page) + noPromptPage(page,state);
  const message = page === "welcome" ? welcomeIdeas[welcomeIndex] : page === "home" ? renderedSuggestion?.text || "" : "";
  if (firstPaint && (!route || route === "home")) document.querySelector(".brand")?.classList.add("cold-brand");
  if (navigated && !firstPaint) {
    for (const part of screen.querySelectorAll?.(":scope > :not(.main-tabs):not(.shell-tabs)") || []) part.classList.add("arriving");
    const heading = screen.querySelector?.("h1");
    if (heading) {
      heading.setAttribute("tabindex", "-1");
      heading.focus({preventScroll: true});
    }
  } else if (!firstPaint && message && message !== lastMessage) {
    const note = screen.querySelector?.(".message");
    note?.classList.add("new-message");
  }
  lastMessage = message;
  if (navigated && window.scrollTo) window.scrollTo(0, 0);
  if (showArrival) {
    const row = (readLetters()||[]).find(entry=>entry.topic);
    if(row && openedArrival!==row.id && openXing(row,"小杏的来信")) openedArrival=row.id;
    window.history?.replaceState(null,"","#letters");
    lastRenderedHash=location.hash;
  }
}

function showGoodbye() {
  // A single acknowledgment, not a confirmation step. Never shown from render().
  restoreFocus = document.activeElement;
  if (typeof goodbye.showModal === "function") goodbye.showModal();
  else {
    goodbye.setAttribute("open", "");
    document.querySelector("main").setAttribute("inert", "");
  }
  document.querySelector("#goodbye-ok").focus();
}
document.querySelector("#goodbye-ok").addEventListener("click", () => {
  if (typeof goodbye.close === "function") goodbye.close();
  else {
    goodbye.removeAttribute("open");
    document.querySelector("main").removeAttribute("inert");
  }
  if (restoreFocus && restoreFocus.isConnected && restoreFocus.focus) restoreFocus.focus();
  else settings.focus();
  restoreFocus = null;
});
screen.addEventListener("input", event => {
  if(event.target.name==="message"){chatDraft=event.target.value.slice(0,600);return;}
  if (event.target.name !== "memory") return;
  if (candidateMemory.length && event.target.value.trim() !== draftMemory) {
    candidateMemory=[];
    screen.querySelector?.(".memory-review")?.remove();
  }
});
screen.addEventListener("change", event => {
  const target = event.target;
  if(target.id==="model-preset"){
    const value=modelPresets[target.value];const form=target.closest("form");
    if(value&&form){form.elements.mode.value=value.mode;form.elements.url.value=value.url;form.elements.model.value=value.model;form.elements.secret.value="";}
    return;
  }
  if (target.name === "frequency" && has(frequencies, target.value)) {
    document.querySelector("#window-options").hidden = target.value === "off";
    document.querySelector("#gap-help").textContent = scheduleHelp(target.value);
  }
  if (target.name === "interest" && target.checked && screen.querySelectorAll('input[name="interest"]:checked').length > 3) {
    target.checked = false;
    say("最多选 3 项。可以先取消一项再换。");
  } else say("");
});
screen.addEventListener("submit", event => {
  event.preventDefault();
  const form = new FormData(event.target);
  const state = load();
  if (!state) return say("偏好暂时无法读取，没有覆盖原有内容。");
  if (event.target.id === "memory-draft") {
    if (!window.PxMemory) return;
    draftMemory=String(form.get("memory")||"").trim().slice(0,200);
    candidateMemory=window.PxMemory.extract(draftMemory);
    render();
    if (!candidateMemory.length) return say("我没听准。换一句具体的试试，比如「好久没吃火锅，有点想吃」。这次没保存。");
    screen.querySelector?.('[data-memory="confirm"]')?.focus?.();
    return;
  }
  const wasOn = !!state.basic && !off(state.basic);
  if (event.target.id==="direct-settings" && native && typeof native.saveDirect==="function") {
    const msg=native.saveDirect(...["mode","url","model","secret"].map(k=>String(form.get(k)||"")));
    if(msg.startsWith("已保存")){chatPending="";clearTimeout(chatTimer);conversation=[];chatDraft="";render();}
    say(msg);return;
  }
  if(event.target.id==="chat-send") { holdChat(String(form.get("message")||"").trim().slice(0,600));return; }
  if (event.target.id==="quiet-boundaries") {
    state.avoidCategories=form.getAll("boundary").filter(x=>has(boundaryLabels,x));
    state.version=(Number(state.version)||0)+1;delete state.lastDelivered;
    neutralFallback(state);
    if(persist(state)){render();say("已保存。");}
    return;
  }
  if (event.target.id === "basic") {
    const interests = form.getAll("interest");
    const budget = form.get("budget");
    const rawWindow = form.get("window");
    const freq = rawWindow === "paused" ? "off" : form.get("frequency") || frequency(state.basic || {...defaults,frequency:"off"});
    const selected = rawWindow === "paused" || (!rawWindow && freq === "off") ? timeWindow(state.basic || defaults) : rawWindow;
    if (!interests.length || interests.length > 3 || interests.some(key => !has(groups,key)) ||
        !has(budgets,budget) || !has(windows,selected) || !has(frequencies,freq)) {
      return say("请选 1–3 个方向，再选预算和提醒时间。");
    }
    if (!state.basic) state.guideSeen = true;
    state.basic = { interests, budget, window: selected, frequency: freq };
  } else if (event.target.id === "detail" && state.basic) {
    state.detail = {};
    fields.forEach(([key]) => { state.detail[key] = String(form.get(key) || "").trim().slice(0,120); });
  } else if (event.target.id === "connection" && native) {
    const message = native.setConnection(String(form.get("url") || "").trim(), String(form.get("token") || "").trim());
    if (/已保存/.test(message)) { chatPending="";clearTimeout(chatTimer);conversation=[];chatDraft="";render(); }
    say(message);
    return;
  } else return;
  state.version = (Number(state.version) || 0) + 1;
  delete state.lastDelivered;
  populateFallback(state);
  if (!persist(state)) return;
  sessionShort = false;
  nowMinutes = 0;
  recalled = null;
  shortIndex = 0;
  location.hash = "#home";
  render();
  if (wasOn && off(state.basic)) showGoodbye();
  else say("偏好已保存。");
});
screen.addEventListener("click", event => {
  const button = event.target.closest("button");
  if (!button || button.disabled) return;
  if (button.id === "retry") { render(); return; }
  if (button.dataset.quiet==="permission") { native?.requestNotifications?.();return; }
  if(button.dataset.quiet==="toggle-notification") {
    const state=load();if(!state)return;
    const wasOn=!!state.basic&&!off(state.basic);
    state.basic={...(state.basic||freshBasic()),frequency:wasOn?"off":"on",window:"natural"};
    state.version=(Number(state.version)||0)+1;
    delete state.lastDelivered;
    if(!state.fallbackOptions||!state.fallbackOptions.length) neutralFallback(state);
    if(!persist(state)) return;
    render();
    if(wasOn) showGoodbye();
    else if(native&&!native.notificationsEnabled()) native.requestNotifications();
    return;
  }
  if (button.dataset.quiet==="toggle-memory") {
    const state=load();if(!state)return;
    state.memoryDisabled=!state.memoryDisabled;
    state.version=(Number(state.version)||0)+1;delete state.lastDelivered;
    if(persist(state)) {chatPending="";clearTimeout(chatTimer);conversation=[];chatDraft="";render();say(state.memoryDisabled?"已关闭。":"已开启。");}
    return;
  }
  if(button.id==="clear-direct" && native && lastVisit==="connection-page"){
    const msg=native.saveDirect("clear","","","");
    if(msg.startsWith("已断开")){chatPending="";clearTimeout(chatTimer);conversation=[];chatDraft="";render();}
    say(msg);return;
  }
  if(button.id==="disconnect" && native && lastVisit==="connection-page"){
    const msg=native.setConnection("","");
    chatPending="";clearTimeout(chatTimer);conversation=[];chatDraft="";
    render();say(msg);return;
  }
  if (button.dataset.xing && xing()) {
    const name=button.dataset.xing;
    if (name==="preview" && lastVisit==="memory-preview") {
      const state=load();
      if (!state) return;
      const row=memoryRows(state).find(r=>r.id===justRemembered)||[...memoryRows(state)].reverse().find(r=>window.PxMemory.cards[r.id]&&r.on);
      const note=window.PxMemory.decision(state,row,Date.now(),true);
      if (note) openXing({...note,topic:row.id},"小杏的试信 · 不发通知");
    } else if(lastVisit==="xing"&&Object.hasOwn(xingDemo,name)) openXing(xingDemo[name],"小杏的试信 · 演示");
    return;
  }
  if (button.dataset.memory && window.PxMemory) {
    const state=load();
    if(!state) return;
    const action=button.dataset.memory;
    const topic=button.dataset.topic;
    const rows=memoryRows(state);
    const found=rows.find(r=>r.id===topic);
    if(action==="confirm" && candidateMemory.length) {
      const updated=new Map(rows.map(r=>[r.id,r]));
      if(memoryEdit && !candidateMemory.some(r=>r.id===memoryEdit)) updated.delete(memoryEdit);
      for(const r of candidateMemory) updated.set(r.id, r);
      if(!saveMemory(state,[...updated.values()])) return;
      justRemembered=candidateMemory.find(r=>r.on && window.PxMemory.cards[r.id])?.id || "";
      candidateMemory=[]; draftMemory=""; memoryEdit="";
      goMemory("memory-preview"); return;
    }
    if (!found) return;
    if (action==="edit") {
      memoryEdit=topic; candidateMemory=[]; draftMemory=""; goMemory("remember"); return;
    }
    let updated;
    if(action==="forget") updated=rows.filter(r=>r.id!==topic);
    if(action==="mute" || action==="unmute") {
      updated=rows.map(r=>r.id===topic?{...r,on:action==="unmute",until:0,contextUntil:0}:r);
    }
    if(updated && saveMemory(state,updated)) {
      chatPending="";clearTimeout(chatTimer);conversation=[];chatDraft="";
      render(); say(action==="forget"?"这件事已经忘掉。":action==="unmute"?"以后合适的时候，可以再提。":"好，以后不再提。");
    }
    return;
  }

  if (button.id === "enable-medium" && lastVisit === "basic" && !load()?.basic) {
    const medium = document.querySelector('input[name="frequency"][value="medium"]');
    if (!medium) return;
    medium.checked = true;
    document.querySelector("#window-options").hidden = false;
    document.querySelector("#gap-help").textContent = scheduleHelp("medium");
    medium.focus?.();
    return;
  }
  if (button.id === "dismiss-guide" && lastVisit === "home") {
    const profile = load();
    if (!profile || !profile.basic) return;
    profile.guideSeen = true;
    if (persist(profile)) render();
    return;
  }
  if (lastVisit === "guide-choice" && ["home","play","walk"].includes(button.dataset.guideChoice)) {
    welcomeChoice = button.dataset.guideChoice;
    render();
    document.querySelector('[data-guide-choice="' + welcomeChoice + '"]')?.focus?.();
    return;
  }
  if (button.id === "preview-next" && lastVisit === "welcome") {
    welcomeIndex = (welcomeIndex + 1) % welcomeIdeas.length;
    render();
    document.querySelector("#preview-next")?.focus?.();
    return;
  }
  const state = load();
  if (!state || !state.basic) return;
  if (button.id === "permit" && native && !off(state.basic)) { native.requestNotifications(); return; }
  if (button.id === "sample" && native && !off(state.basic) && !isQuiet(state)) { say(native.testReminder()); return; }
  if (button.id === "disconnect" && native) {
    const message = native.setConnection("", "");
    render();
    say(message);
    return;
  }
  if (button.id === "resume") {
    delete state.skipAt;
    if (!persist(state)) return;
    render();
    say("已恢复今天的建议。");
    return;
  }
  if (button.dataset.letter && lastVisit === "letters") {
    const row = (readLetters() || []).find(e => e.id === button.dataset.letter);
    if (!row) return say("这封信暂时找不到。");
    const action = button.dataset.action;
    if (action === "xing-view" && row.topic) { openXing(row,"小杏的来信"); return; }
    if (action === "remove") {
      let removed = false;
      try { removed = native.removeLetter(row.id) === true; } catch (_) {}
      if (!removed) return say("没有移除，请稍后再试。");
      render(); say("已移出信箱。"); return;
    }
    if (row.topic && window.PxMemory?.cards[row.topic] && action === "memory-stop") {
      if(saveMemory(state,memoryRows(state).map(r=>r.id===row.topic?{...r,on:false,until:0,contextUntil:0}:r))) {
        render(); say("好，以后不再提。");
      }
      return;
    }
    if (row.topic && ["memory-yes","memory-today"].includes(action)) {
      if (action==="memory-today") {
        state.skipAt=Date.now();
        if(!persist(state)) return;
      } else if (row.topic==="hotpot" || row.topic==="coffee" || row.topic==="friends" || row.topic==="film") {
        if(!saveMemory(state,memoryRows(state).map(r=>r.id===row.topic?{...r,on:false,until:0,contextUntil:0}:r))) return;
      }
      render(); say(action==="memory-yes"?"好，想试的时候再去，不用回来打卡。":"好，今天不再打扰。"); return;
    }
    if (!["keep","veto"].includes(action)) return;
    if (row.text.length > 160) return say("这封信太长，暂时不能留下或设为避开。");
    const prop = action === "keep" ? "saved" : "blockedIdeas";
    const list = state[prop] || [];
    if (list.some(e => e && comparableIdea(e.text) === comparableIdea(row.text))) return;
    if (list.length >= (action === "keep" ? 24 : 18)) return say(action === "keep" ? "已留了 24 件小事，可以先移除一件。" : "已记下 18 条避开的小事，可在「我告诉你的」调整。");
    state[prop] = [{id:row.id,text:row.text}].concat(list);
    if (action === "veto") {
      if (recalled && isVeto(state,recalled)) recalled = null;
      state.version = (Number(state.version) || 0) + 1;
      delete state.lastDelivered;
      populateFallback(state);
    }
    if (persist(state)) {render(); say(action === "keep" ? "留好了，可以在「留住的小事」再看。" : "记下了。可以到「我告诉你的」撤销。");}
    return;
  }
  if (button.dataset.restoreVeto != null && lastVisit === "known") {
    const rows = (state.blockedIdeas || []).filter(e => e && typeof e.text === "string");
    const i = Number(button.dataset.restoreVeto);
    if (!Number.isInteger(i) || !rows[i]) return;
    state.blockedIdeas = rows.filter((_,at) => i !== at);
    state.version = (Number(state.version) || 0) + 1;
    delete state.lastDelivered;
    populateFallback(state);
    if (persist(state)) {render(); say("已恢复，可以再推荐这件事。");}
    return;
  }
  if (button.dataset.saved != null && lastVisit === "saved") {
    const entries = (state.saved || []).filter(e => e && typeof e.text === "string" && e.text);
    const index = Number(button.dataset.saved);
    if (!Number.isInteger(index) || !entries[index]) return;
    if (button.dataset.action === "remove") {
      state.saved = entries.filter((_,i) => i !== index);
      if (!persist(state)) return;
      if (recalled === entries[index].text) recalled = null;
      render();
      say("已移除。");
    } else if (button.dataset.action === "recall") {
      if (isQuiet(state)) return say("今天已休息；你仍可在这里看留下的小事。");
      if (isVeto(state,entries[index].text)) return say("你选过避开这件事。想恢复时，可以去「我告诉你的」。");
      recalled = entries[index].text;
      nowMinutes = 0;
      sessionShort = false;
      location.hash = "#home";
      render();
    }
    return;
  }
  if (isQuiet(state)) return;
  if (button.id === "keep-idea" && lastVisit === "home" && renderedSuggestion && renderedSuggestion.text !== quietOnly) {
    const entries = state.saved || [];
    if (entries.some(e => e && (e.text === renderedSuggestion.text || e.id === knownIdeaIds.get(renderedSuggestion.text)))) return;
    if (entries.length >= 24) return say("已经留了 24 件小事，可以先移除不想留下的。");
    if (String(renderedSuggestion.text).length > 160) return say("这条太长了，暂时留不下来。");
    const id = knownIdeaIds.get(renderedSuggestion.text) || "keep-" + Date.now() + "-" + entries.length;
    state.saved = [{id, text: renderedSuggestion.text}].concat(entries);
    if (!persist(state)) return;
    render();
    say("给下次的自己留好了。");
    return;
  }
  const minutes = Number(button.dataset.minutes);
  if (lastVisit === "home" && [5, 15, 30].includes(minutes)) {
    nowMinutes = nowMinutes === minutes ? 0 : minutes;
    sessionShort = false;
    recalled = null;
    shortIndex = 0;
    render();
    document.querySelector('[data-minutes="' + minutes + '"]')?.focus?.();
    return;
  }
  if (button.id === "short-moment") {
    sessionShort = !sessionShort;
    nowMinutes = 0;
    recalled = null;
    say("");
    render();
    return;
  }
  const feedback = button.dataset.feedback;
  if (!["good","change","skip"].includes(feedback) || !renderedSuggestion || (renderedSuggestion.text === quietOnly && feedback !== "skip")) return;
  const entry = { type: feedback, text: renderedSuggestion.text, at: Date.now() };
  const history = state.feedback || [];
  if (feedback === "good" && history.some(e => e && e.type === "good" && e.text === entry.text)) return;
  state.feedback = history.slice(-5).concat(entry);
  if (feedback === "change" && !sessionShort && !nowMinutes && !recalled) {
    state.version = (Number(state.version) || 0) + 1;
    delete state.lastDelivered;
    populateFallback(state, entry.text);
  }
  if (feedback === "skip") state.skipAt = entry.at;
  if (!persist(state)) return;
  if (feedback === "change" && (sessionShort || nowMinutes)) shortIndex++;
  if (feedback === "change" || feedback === "skip") recalled = null;
  if (feedback === "skip") nowMinutes = 0;
  render();
  say(feedback === "good" ? "记下了，你喜欢这个。" : feedback === "skip" ? "好，今天就到这儿。" : "");
});
window.sakuraBack = () => {
  if (closeXing()) return true;
  if (goodbye.open) {
    document.querySelector("#goodbye-ok").click();
    return true;
  }
  if (["notifications","boundaries","privacy","connection-page","saved","xing","known","chat","letters","prefs"].includes(lastVisit)) {
    location.hash = lastVisit==="known"?"#privacy":["notifications","boundaries","privacy","connection-page","saved","xing"].includes(lastVisit)?"#prefs":"#home";
    render();
    return true;
  }
  return false;
};
// A synchronous save or Android back may already have rendered this route.
addEventListener("hashchange", () => { if (location.hash !== lastRenderedHash) render(); });
// Resuming the app must not discard partially entered preferences or an access code.
window.sakuraRefresh = () => {
  const route = location.hash.replace(/^#/, "") || "home";
  if (route === lastVisit && ["chat","notifications","boundaries","connection-page"].includes(lastVisit)) return;
  render();
};
render();
})();
