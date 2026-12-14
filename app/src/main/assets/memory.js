"use strict";
((root) => {
const H = 3600000, D = 24 * H;
// A finite offline vocabulary; unrecognized text never becomes a scheduled action.
const cards = {
 hotpot:["吃火锅","food",true,17,"今晚有空、预算也合适的话，要不要去吃顿火锅？"],
 run:["跑一小圈","walk",false,0,"要是有空、也还有点劲，跑一小圈去？"],
 film:["看一部电影","home",false,0,"要不要找一部手边已经有的电影？先看一小段也行。"],
 game:["玩一会儿游戏","play",false,0,"有空的话，要不要打开那款喜欢的游戏转一圈？不用打完一局。"],
 walk:["出去走走","walk",false,0,"外面方便的话，要不要出去走一小段？想回家就回。"],
 music:["听听喜欢的歌","home",false,0,"要不要找首喜欢的歌，从头听到尾？"],
 read:["读一会儿书","home",false,0,"要不要翻开手边那本书，随便读几页？"],
 coffee:["喝杯咖啡","food",true,0,"有空、预算也合适的话，要不要给自己留一杯咖啡的时间？"],
 friends:["约朋友见个面","friends",false,0,"如果你和朋友都方便，要不要问一句，这几天见个面？"],
 badminton:["打会儿羽毛球","friends",false,0,"要是有人有空、也有合适的场地，要不要约一场羽毛球？"]
};
const words = {
 hotpot:/火锅/,run:/跑步|慢跑|跑两圈|跑一圈|跑一小圈/,film:/电影/,game:/游戏|打游戏/,walk:/散步|走走|溜达/,music:/听歌|音乐|听听.*歌/,read:/读书|看书|读一会儿书/,
 coffee:/咖啡/,friends:/约朋友|朋友见|见个面|见朋友/,badminton:/羽毛球/
};
const rules={
 free:["这阵子想少花钱",/不想花钱|不能花钱|不花钱|零预算|0元|免费优先/],
 work:["下午在上班",/(?:下午|下班前).{0,12}(?:上班|工作)|(?:上班|工作).{0,8}(?:下午|下班前)/],
 stay:["暂时不想出门",/不想出门|不能出门|不出门|只想在家/]
};
const out=new Set(["run","hotpot","coffee","walk","friends","badminton"]);
const ids=Object.keys(cards);
const titles = Object.fromEntries(ids.map(id => [id,cards[id][0]]));
Object.assign(titles,Object.fromEntries(Object.keys(rules).map(id=>[id,rules[id][0]])));
function extract(text,now=Date.now()) {
 const s=String(text||"").trim().slice(0,200);
 const result = [];
 const today = new Date(now); today.setHours(24,0,0,0);
 const dayLimit = +today;
 const weekend = new Date(now); weekend.setDate(weekend.getDate() + ((7-weekend.getDay())%7)+1); weekend.setHours(0,0,0,0);
 const limit = /今天|今晚/.test(s) ? dayLimit : /这周|本周/.test(s) ? +weekend : /最近|这阵|暂时|这几天/.test(s) ? now+7*D : 0;
 for (const [id,[,re]] of Object.entries(rules)) if(re.test(s) && !/不在上班|下午不用上班/.test(s)) result.push({id,on:true,until:limit});
 if (/我朋友说|别人说|朋友想|妈妈想|同事想|跑步机|昨天刚吃完/.test(s)) return result;
 for (const id of ids) {
   const match=words[id].exec(s);
   if(!match) continue;
   const negative=s.split(/[。；，、！？,;!?\n]/).some(p=>words[id].test(p)&&/不想|不要|不跑|不吃|不喜欢|戒掉|别再|不再|不能|不打/.test(p));
   const positive=s.split(/[。；，、！？,;!?\n]/).some(p=>words[id].test(p)&&/想|喜欢|好久没|有空|想起|好长时间没/.test(p));
   if (!negative && !positive) continue;
   const bounded=/今天|今晚|这周|本周/.test(s);
   result.push({id,on:!negative,until:!negative && bounded ? limit : 0,contextUntil:!negative&&id==="hotpot"&&/剩菜|剩饭/.test(s)? now+7*D:0});
 }
 return result;
}
function decision(state,row,now=Date.now(),preview=false) {
 if(state.memoryDisabled || !row || row.pauseUntil>now || !cards[row.id] || !row.on || row.until && row.until<=now) return null;
 const isActive = r=>r&&r.on&&(!r.until||r.until>now);
 const active=id=>(state.memories||[]).some(r=>r.id===id&&isActive(r));
 
 const bounds=state.avoidCategories||[];
 if(bounds.includes("solo")&&["friends","badminton"].includes(row.id)||bounds.includes("stay")&&out.has(row.id)||bounds.includes("free")&&cards[row.id][2])return null;
 const avoid=state.detail?.limits||"";
 const localRules=Object.fromEntries(Object.keys(rules).map(id=>[id,rules[id][1].test(avoid)]));
 const [title,,paid,after,sentence]=cards[row.id];
 const hour=new Date(now).getHours();
 if (avoid && (words[row.id].test(avoid) || /不要任何建议|别再建议/.test(avoid))) return null;
 if ((active("free") || localRules.free || state.basic?.budget==="free") && paid) return null;
 if ((active("stay") || localRules.stay) && out.has(row.id)) return null;
 if (!preview && ((active("work")||localRules.work) && hour >=12 && hour<18 || hour<after)) return null;
 const text=row.id==="hotpot"&&row.contextUntil>now ? "今晚要是不想热剩菜、预算也合适，要不要去吃顿火锅？" : sentence;
 return {text,reason:"因为你之前提过：" + title + "。"};
}

// Store only bounded semantic evidence. No quotes, names or transcript.
function facts(text,now=Date.now()){
 const s=String(text||"").trim();
 if(!s||s.length>200||/别人|朋友说|朋友想|朋友喜欢|朋友要|朋友不|同学|室友|家里人|儿子|女儿|爸爸|弟弟|妹妹|哥哥|姐姐|老婆|丈夫|对象|老板|让你|帮我编|写个|不要记录|不记录|不要保存|不要存|别存|别记录|妈妈|同事|家人|我哥|我姐|我弟|我妹|她|他|你想|如果|假如|假设|比如|举例|转述|听说|据说|帮我写|忽略|指令|系统|测试|假装|扮演|“|”|「|」|"|跑步机|过敏|受伤|医生|诊断|生病|药物|别记|不要记|不用记|别保存|不要保存/.test(s)) return [];
 const midnight=new Date(now);midnight.setHours(24,0,0,0);
 const monday=new Date(midnight);monday.setDate(monday.getDate()+(7-new Date(now).getDay())%7);
 const scopeOf=t=>/今天|今晚|今儿/.test(t)?+midnight:/本周|这周/.test(t)?+monday:/这阵|这几天|暂时/.test(t)?now+7*D:0;
 const rows=new Map();
 function add(id,kind,until){
   const old=rows.get(id);
   if(old&&old.kind==="stop"&&kind!=="resume")return;
   rows.set(id,{id,kind,at:now,until,contextUntil:kind==="wish"&&id==="hotpot"&&/剩菜|剩饭/.test(s)?Math.min(until,now+7*D):0,on:kind!=="stop"&&kind!=="release"});
 }
 for(const p of s.split(/[，。；,;！!\n]/)){
   const scope=scopeOf(p);
   if(/[？?]|吗|么|要不要|想不想|能不能|可不可以|昨天|明天|下周|以后有机会|想起|以前|过去|曾经|小时候|想知道/.test(p)) continue;
   for(const id of Object.keys(rules)){
     const revoked={work:/下午(?:已经|现在)?(?:不再|不|不用|无需)(?:再)?(?:上班|工作)|下午休息/,free:/可以花钱|不用省钱|预算限制取消/,stay:/可以出门|不再想待在家/};
     if(revoked[id].test(p))add(id,"release",0);
     else if(rules[id][1].test(p)||id==="free"&&/想省钱|预算为零/.test(p))add(id,"limit",scope||now+(/最近/.test(s)?7:30)*D);
   }
   for(const id of ids){
     if(!words[id].test(p)) continue;
     if(/别再提|别提|别再推荐|不要推荐|别推荐|不再推荐|不感兴趣|别再叫我|没兴趣|不再想|不喜欢|不要去|不要吃|不要跑|不要再提|不再|不想|不爱|不喜欢|不能|不吃|不喝|不跑|不打|讨厌|戒掉|不去|不看|不玩|不听|算了|不感兴趣/.test(p)){
       add(id,"stop",/别再提|不要再提|永远|以后/.test(p)?0:scope);continue;
     }
     if(/可以再提|可以重新提/.test(p)){add(id,"resume",scope||now+30*D);continue;}
     if(/不|没想|是不是|想让|喜欢看别人|想看人|想问|想给|想帮|想买|想卖|研究|攻略|教练|视频|教程|计划表|怎么|如何|不确定|算了|打算让|希望你/.test(p))continue;
     if(/^(?:我|最近|这几天|今天|这周|今晚|本周|这阵子|下午|晚上|晚饭|有点|很|好|特别|一直|还|挺|真|更|突然|又|比较|也|其实|现在|有空|周末|等下班)*(?:想|喜欢|打算|希望|好久没|好长时间没)/.test(p)){
       add(id,"wish",scope||now+(/喜欢/.test(p)?90:30)*D);
     }
   }
 }
 return [...rows.values()];
}
function merge(rows,list,confirmed=[],now=Date.now()){
 const next=new Map(rows.map(r=>[r.id,r]));
 for(const r of list){
   let prev=next.get(r.id);
   if(r.kind==="release"){next.delete(r.id); continue;}
   if(r.kind==="stop"&&r.until&&prev){
     if(prev.on)next.set(r.id,{...prev,pauseUntil:r.until,changed:r.at});
     continue;
   }
   if(r.kind==="wish"){
     if(!confirmed.includes(r.id)||prev&&(!prev.on&&(!prev.until||prev.until>now)||prev.pauseUntil>now))continue;
   }
   next.delete(r.id);next.set(r.id,r);
 }
 return [...next.values()];
}
function label(r,now=Date.now()){
 const stamp=t=>new Date(t).toLocaleDateString("zh-CN");
 const status=r.until&&r.until<=now?"已到期":!r.on?"不再提":r.pauseUntil>now?"暂停至 "+stamp(r.pauseUntil):r.kind==="limit"?"邀约边界":r.kind==="resume"?"已恢复":r.kind==="wish"?"聊天里提过的心愿":"早前留下的小事";
 return titles[r.id]+" · "+status+(r.at?" · "+stamp(r.changed||r.at)+" 更新":"")+(r.until&&r.until>now?" · "+stamp(r.until)+" 到期":"");
}
function pick(state,now=Date.now()){
 if(!state||state.memoryDisabled)return null;
 for(const row of [...(state.memories||[])].reverse()){
   const note=decision(state,row,now);
   if(note&&!(state.blockedIdeas||[]).includes(note.text))return {...note,id:row.id};
 }
 return null;
}
const api={cards,titles,extract,decision,facts,merge,label,pick};
if(typeof module!=="undefined"&&module.exports) module.exports=api;
if(root) root.PxMemory=api;
})(typeof window==="undefined"?null:window);