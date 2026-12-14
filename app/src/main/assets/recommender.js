"use strict";
// Bundled cards only. Profile text is never interpolated into the UI.
(function () {
  const groups = {home:"在家放松", food:"吃点好的", walk:"出去走走", play:"玩点喜欢的", friends:"和朋友见面"};
  const card = (id, category, minutes, tags, text) =>
    Object.freeze({id, category, minutes, spend:0, tags:Object.freeze(tags.split(" ").filter(Boolean)), text});
  const deck = Object.freeze([
    card("home.bridge","home",5,"music screen","要不要把那首舍不得切掉的歌再放一遍？这次从最喜欢的那一句开始。"),
    card("home.nook","home",3,"","找个舒服的地方靠一靠。今天这几分钟，不用顺手把旁边那堆东西也收了。"),
    card("home.paper","home",5,"read","手边有本喜欢的书吗？翻到折角的地方，读完那一小段就把书合上。"),
    card("home.rewind","home",10,"screen video","有一段电影，明知道下一句台词还是会笑吗？如果手边就能看，今天只重温那一幕。"),
    card("home.corner","home",15,"","如果在家，把最软的靠垫搬到你喜欢的角落。窝一会儿，等那块地方也暖起来。"),
    card("home.sideb","home",20,"music screen","挑几首以前常听的歌，给自己开一场小小的返场演出。第一首，就选你最会跟唱的。"),
    card("food.plate","food",5,"eat","手边有你喜欢的小点心吗？给它挑个好看的小碟子，像招待一位难得来的客人。"),
    card("food.first","food",3,"eat","下次吃饭，试试把最喜欢的那一口放在最前面。趁它刚刚好，就先偏心自己一次。"),
    card("food.cup","food",5,"drink","要是有现成的饮品，换你最喜欢的杯子来装。找个能坐下的地方，慢慢喝几口。"),
    card("food.platter","food",10,"eat","如果刚好有两三样爱吃的东西，给自己拼个迷你拼盘。哪两样放在一起最好吃？"),
    card("food.table","food",15,"eat","下一顿饭，给自己挑个平时会让给别人的好座位。坐稳了，再好好尝尝第一口。"),
    card("food.recipe","food",25,"eat cook","下次想下厨，看看手边的食材能不能做一份家常小菜。今天的口味，照你喜欢的来。"),
    card("walk.light","walk",5,"out","等方便出门，去附近找一片你喜欢的颜色。哪怕只是一扇蓝色的门，也算有了目的地。"),
    card("walk.postcard","walk",3,"out","如果正好在外面，找一处安全的地方停一停。试着用眼睛框一张想寄给自己的明信片。"),
    card("walk.bench","walk",10,"out","要是附近有张坐着舒服的长椅，找个方便的时候去坐一会儿。今天不赶步数。"),
    card("walk.route","walk",15,"out","有空出门的话，选条熟悉又安全的小路，从另一头走回来。看看反过来的风景。"),
    card("walk.stroll","walk",30,"out","挑个天气舒服、路上也方便的时候，去附近绕一小圈。遇到喜欢的风景，就多停一会儿。"),
    card("play.save","play",5,"game screen","有能随时停下的老游戏吗？回存档里喜欢的地方逛一圈，今天不接任务。"),
    card("play.cloud","play",3,"draw","有纸笔的话，随手画一个歪歪的圈。给它添两只脚，看看它像不像一只正要出门的小鸟。"),
    card("play.voice","play",5,"","给手边两件小东西编一句悄悄话。比如，钥匙会怎么跟口袋抱怨今天的路？"),
    card("play.sketch","play",10,"draw","手边有笔的话，试着给自己画枚小邮票。图案就用今天看见的、最想留住的东西。"),
    card("play.build","play",15,"game screen","如果有能随时存档的建造游戏，给自己搭个小角落吧。先想想，窗户要朝哪边开？"),
    card("play.hobby","play",25,"craft","如果有搁了一阵的手作，把它拿出来玩一会儿。只做你最喜欢的那一步，也很好。"),
    card("friends.memory","friends",5,"social screen","想起和谁一起笑过的事了吗？要是愿意，发一句「我刚又想起那天了」，不急着等回复。"),
    card("friends.photo","friends",5,"social screen","相册里有没有一张朋友也会喜欢的风景？发给对方，配一句「这个颜色好像你会喜欢」。"),
    card("friends.near","friends",5,"social","要是朋友正好在身边，问问彼此：最近有什么小事，让你忍不住笑了一下？"),
    card("friends.call","friends",15,"social screen sound","如果两个人都方便，约一小段电话。开头可以很简单：「没什么大事，就是想听听你的声音。」"),
    card("friends.stroll","friends",30,"social out","如果朋友也住得近，要不要约一段散步？等两个人都有空，沿着熟悉的路边走边聊。")
  ]);
  const quiet = [
    card("quiet.pause","quiet",1,"","要是方便，留一分钟给自己吧。这一分钟怎么过，不用提前想好。"),
    card("quiet.space","quiet",1,"","下一件事开始前，要不要给中间留一点空白？哪怕只是停一小会儿。")
  ];
  const array = value => Array.isArray(value) ? value : [];
  const chinese = "零一二三四五六七八九";
  function number(s) {
    if (/^\d+(\.\d+)?$/.test(s)) return Number(s);
    s = s.replace(/两/g,"二");
    if (s === "半") return .5;
    if (/^.?十.?$/.test(s)) {
      const [a,b] = s.split("十");
      return (a ? chinese.indexOf(a) : 1)*10 + (b ? chinese.indexOf(b) : 0);
    }
    return s.length === 1 ? chinese.indexOf(s) : 0;
  }
  function limit(text) {
    if (/没(有)?(空|时间)|抽不出|零分钟/.test(text)) return 0;
    const re = /(\d+(?:\.\d+)?|[零一二三四五六七八九十两半]+)(?:个)?(小时|钟头|分钟?|刻钟|秒|min|h)/gi;
    let cap = Infinity;
    let match;
    while ((match = re.exec(text))) {
      const scale = /小时|钟头|h/i.test(match[2]) ? 60 : match[2] === "刻钟" ? 15 : match[2] === "秒" ? 1/60 : 1;
      cap = Math.min(cap, number(match[1])*scale);
    }
    return Math.floor(cap);
  }
  const restrictions = {
    out:/出门|户外|外出|散步|出行|在家|居家|走路|走动|运动|走远|腿疼|下雨|离开|行动不便/,
    social:/社交|说话|见人|见面|聊天|联系|朋友|独处|一个人|独自|安静|打扰|电话|消息/,
    screen:/屏幕|手机|电子|电脑|数码|离线|断网|护眼/,
    game:/游戏|电玩|网游/,
    music:/歌|音乐|耳机|安静|声音|噪音/,
    sound:/安静|声音|噪音/,
    video:/电影|视频|追剧|看剧/,
    eat:/吃|食|过敏|空腹|控糖|减肥|减脂|忌口|零嘴|辣|甜/,
    drink:/喝|饮|咖啡|禁水|空腹|禁食|断食|过敏|控糖|忌口/,
    read:/书|阅读|看字|护眼/,
    draw:/画|写字|动笔|动手|手工/,
    craft:/手作|动手|手工/
  };
  const normalize = text => typeof text === "string"
    ? text.normalize("NFKC").toLowerCase().replace(/[\p{Z}\p{P}\t\n\v\f\r ]+/gu,"") : "";
  function list(state, options) {
    state = state || {};
    options = options || {};
    const basic = state.basic || {};
    const detail = state.detail || {};
    const limits = String(detail.limits || "").replace(/\s/g,"");
    if (/不想做任何事|什么(也|都)不想做|不要推荐|不想被打扰|正(在)?(上班|工作|开车|上课)|没(有)?(时间|空)/.test(limits)) return [];
    const requested = Number(options.minutes || 0);
    if (!Number.isFinite(requested) || requested < 0) return [];
    const duration = String(detail.duration || "").replace(/\s/g,"");
    const cap = Math.min(requested || 30, limit(duration));
    if (cap < 1) return [];
    const blocked = new Set(array(options.exclude).concat(array(basic.exclude),array(detail.exclude)));
    Object.keys(restrictions).forEach(key => { if (restrictions[key].test(limits)) blocked.add(key); });
    if (/做饭|下厨|烹饪|开火/.test(limits)) blocked.add("cook");
    if (/食物|饮食|吃喝/.test(limits)) blocked.add("food");
    const choices = array(basic.interests).filter(k => Object.prototype.hasOwnProperty.call(groups,k));
    const blockedIds = new Set();
    const blockedTexts = new Set();
    for (const entry of array(state.blockedIdeas).slice(0,18)) {
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
      if (typeof entry.id === "string" && entry.id) blockedIds.add(entry.id);
      const text = normalize(entry.text);
      if (text) blockedTexts.add(text);
    }
    const allowed = c => !blockedIds.has(c.id) && !blockedTexts.has(normalize(c.text)) && c.minutes <= cap && !blocked.has(c.id) && !blocked.has(c.category) &&
      !c.tags.some(t => blocked.has(t));
    const rows = choices.length ? deck.filter(c => choices.includes(c.category) && allowed(c)) : [];
    if (rows.length < 2) rows.push(...quiet.filter(allowed));
    const match = (event,c) => event && (event.id ? event.id === c.id : event.text === c.text);
    const history = array(state.feedback).slice(-12).reverse();
    const saved = array(state.saved);
    function rate(c,i) {
      const last = history.findIndex(e => match(e,c) && (e.type === "change" || e.type === "skip"));
      const save = saved.findIndex(e => match(e,c));
      const liked = history.some(e => e && e.type === "good" && match(e,c));
      const affinity = save >= 0 ? 8/(1+save) : liked ? 3 : 0;
      const score = (last < 0 ? 0 : -1000 + last*50) + affinity +
        (c.category === "quiet" ? -20 : 0) + (requested ? c.minutes/cap * 4 : -c.minutes/10);
      const why = save >= 0 ? "你收藏过这一条" : liked ? "你喜欢过这一条" :
        c.category === "quiet" ? "不用准备什么" : "你选了「"+groups[c.category]+"」";
      return {score,i,idea:{...c,reason:why+" · "+c.minutes+" 分钟 · 不用花钱"}};
    }
    return rows.map(rate).sort((a,b) => b.score-a.score || a.i-b.i).map(r=>r.idea);
  }
  const api = Object.freeze({list});
  if (typeof window !== "undefined") window.PxIdeas = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})();

