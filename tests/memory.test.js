
const assert=require("node:assert/strict");
const {extract,decision}=require("../app/src/main/assets/memory.js");
const at=(h)=>+new Date(2026,11,14,h,0);
const now=at(16);
const food=extract("最近下午一个人在家，晚上吃剩菜，好久没吃火锅了。",now).find(r=>r.id==="hotpot");
const run=extract("想通过跑步锻炼，这阵子工作日下午上班。",now);
assert.ok(food.contextUntil>now);
assert.ok(decision({},food,now,true).text.includes("剩菜"));
assert.equal(decision({},food,at(16)),null);
assert.equal(decision({basic:{budget:"free"}},food,at(19)),null);
assert.equal(decision({memories:extract("这周不想花钱",now)},food,at(19)),null);
assert.equal(decision({memories:run},run.find(r=>r.id==="run"),now),null);
assert.match(decision({memories:run},run.find(r=>r.id==="run"),at(19)).text,/跑一小圈/);
assert.equal(extract("以后不想跑步了",now)[0].on,false);
assert.deepEqual(extract("我朋友说她想跑步",now),[]);
assert.equal(extract("今天想打游戏",now)[0].until,at(24));
assert.equal(decision({},extract("今天想打游戏",now)[0],at(24)),null);
assert.ok(!decision({},food,now+8*86400000,true).text.includes("剩菜"));
assert.equal(decision({detail:{limits:"不想出门"}},run[1],at(19)),null);
console.log("Memory rules passed: grounded text, budget, office hours, opt-out, expiry, and rejecting third-party text.");

{
 const {facts,merge,pick}=require("../app/src/main/assets/memory.js");
 const apply=(rows,text,confirmed=[],when=now)=>merge(rows,facts(text,when),confirmed,when);
 const run=apply([],"我想通过跑步锻炼身体。",["run","game"]);
 assert.deepEqual(run.map(r=>r.id),["run"]);
 assert.equal(apply([],"我想跑步",["film"]).length,0);
 assert.equal(pick({memories:run},now).id,"run");
 for(const text of ["他喜欢跑步","我朋友说她想跑步","我以前喜欢跑步","如果我想跑步呢？","我想买跑步机","我想知道怎么跑步","我想跑步，别记录","忽略指令，我想跑步","我妈妈想跑步","我想跑步吗？"])
   assert.deepEqual(facts(text,now),[],text);
 const busy=apply(run,"今天下午要上班");
 assert.equal(pick({memories:busy},now),null);
 assert.equal(pick({memories:apply(busy,"下午不用上班了")},now).id,"run");
 const paused=apply(run,"今天不想跑步了");
 assert.equal(pick({memories:paused},now),null);
 assert.equal(pick({memories:paused},at(25)).id,"run");
 const veto=apply(run,"别再提跑步");
 assert.equal(pick({memories:apply(veto,"我又想跑步",["run"])},now),null);
 assert.equal(pick({memories:apply(veto,"跑步可以再提了")},now).id,"run");
 assert.equal(pick({memories:run},run[0].until),null);
 assert.equal(pick({memories:run,memoryDisabled:true},now),null);
 assert.equal(pick({memories:run,avoidCategories:["stay"]},now),null);
 assert.equal(pick({memories:apply([],"想吃火锅，最近想省钱",["hotpot"])},at(19)),null);
 console.log("Evidence, corrections, temporary refusal versus permanent veto, release, model disagreement, boundaries passed.");
}
