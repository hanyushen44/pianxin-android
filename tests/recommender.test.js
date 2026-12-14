"use strict";
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const file = require.resolve("../app/src/main/assets/recommender.js");
const {list} = require(file);
const window = {};
vm.runInNewContext(fs.readFileSync(file,"utf8"),{window});
const groups = ["food","home","walk","play","friends"];
const profile = (interests,limits="",duration="") => ({basic:{interests,budget:"free"},detail:{limits,duration}});
const all = profile(groups);
const cards = list(all);
assert.equal(new Set(cards.map(c=>c.id)).size, cards.length);
assert.equal(new Set(cards.map(c=>c.text)).size, cards.length);
assert.equal(JSON.stringify(window.PxIdeas.list(all)),JSON.stringify(cards));
assert.equal(cards.length,28);
for (let mask=0;mask<32;mask++) {
  const selected = groups.filter((k,i) => mask & 1<<i);
  for(const minutes of [5,15,30]) {
    const state = profile(selected);
    const rows = list(state,{minutes});
    assert.ok(rows.length>=2);
    assert.ok(rows.every(c=>c.spend===0 && c.reason && c.minutes<=minutes && (selected.includes(c.category)||c.category==="quiet")));
    assert.deepEqual(rows,list(state,{minutes}));
    state.feedback = [{type:"change",text:rows[0].text}];
    assert.notEqual(rows[0].id,list(state,{minutes})[0].id);
  }
}
const blocked = profile(groups,"不要出门，想独处，不碰手机，禁食，安静");
blocked.saved = cards;
assert.ok(list(blocked).every(c=>!c.tags.some(t=>["eat","drink","out","social","screen","music"].includes(t))));
assert.ok(list(profile(["food"],"禁食")).every(c=>c.category==="quiet"));
assert.ok(list(profile(["walk"],"在家")).every(c=>c.category==="quiet"));
assert.ok(list(profile(groups,"","工作日十分钟，周末一小时")).every(c=>c.minutes<=10));
assert.ok(list(profile(groups,"","2分钟")).every(c=>c.minutes<=2));
assert.deepEqual(list(profile(groups,"","30秒")),[]);
assert.deepEqual(list(profile(groups,"正在开车")),[]);
assert.deepEqual(list(all,{exclude:groups.concat("quiet")}),[]);
assert.ok(list(null).every(c=>c.category==="quiet"));
assert.deepEqual(list(all,{minutes:-1}),[]);
assert.deepEqual(list(all,{minutes:"NaN"}),[]);
const recent = cards.find(c=>c.id==="walk.bench");
const saved = {...all,saved:[{...recent,text:"untrusted"},cards[0]]};
assert.equal(list(saved)[0].text,recent.text);
assert.ok(!list(saved,{minutes:5}).some(c=>c.id===recent.id));
assert.ok(!list(saved,{exclude:["out"]}).some(c=>c.id===recent.id));
console.log("PxIdeas OK: 28 cards; 96 interest / time combinations; browser + CommonJS; exclusions, rotation, saves, fallback.");

const first = cards[0];
const ignored = {...all,blockedIdeas:[{id:first.id,text:"changed wording"}],saved:[first]};
assert.notEqual(list(ignored)[0].id,first.id);
assert.ok(!list(ignored).some(c=>c.id===first.id));
assert.equal(list({...ignored,blockedIdeas:[]})[0].id,first.id);
assert.deepEqual(list({...all,blockedIdeas:[null,42,"x",[],{text:{}}]}),cards);
const normalized = s => s.replace(/[，。！？「」]/g," ").replace(/ +/g,"\u3000");
assert.ok(!list({...all,blockedIdeas:[{text:normalized(first.text)}]}).some(c=>c.id===first.id));
const fallback = list(null);
assert.deepEqual(list({blockedIdeas:fallback}),[]);
const everyFive = list(all,{minutes:5});
assert.deepEqual(list({...all,blockedIdeas:everyFive},{minutes:5,exclude:["quiet"]}),[]);
console.log("Persistent exclusions OK: stable ID, normalized text, saved and neutral gating, restore, malformed records.");

