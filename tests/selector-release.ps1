$ErrorActionPreference='Stop'
$dir=Join-Path $env:TEMP ('PX-Selector-QA-'+[guid]::NewGuid())
New-Item -ItemType Directory -Path $dir | Out-Null
[IO.File]::WriteAllText((Join-Path $dir 'JSONObject.java'),'package org.json;
public final class JSONObject {
 final java.util.Map<String,Object> map=new java.util.LinkedHashMap<>();
 public JSONObject put(String k,Object v){map.put(k,v);return this;}
 public Object opt(String k){return map.get(k);}
 public JSONObject optJSONObject(String k){return map.get(k) instanceof JSONObject?(JSONObject)map.get(k):null;}
 public JSONArray optJSONArray(String k){return map.get(k) instanceof JSONArray?(JSONArray)map.get(k):null;}
 public String optString(String k){return optString(k,"");}
 public String optString(String k,String d){Object o=map.get(k);return o==null?d:o.toString();}
 public long optLong(String k){return optLong(k,0L);}
 public long optLong(String k,long d){Object o=map.get(k);return o instanceof Number?((Number)o).longValue():d;}
 public boolean optBoolean(String k){return optBoolean(k,false);}
 public boolean optBoolean(String k,boolean d){Object o=map.get(k);return o instanceof Boolean?(Boolean)o:d;}
 public int optInt(String k){return (int)optLong(k);}
 public int optInt(String k,int d){return (int)optLong(k,d);}
 public boolean has(String k){return map.containsKey(k);}
}')
[IO.File]::WriteAllText((Join-Path $dir 'JSONArray.java'),'package org.json;
public final class JSONArray {
 final java.util.List<Object> list=new java.util.ArrayList<>();
 public JSONArray put(Object row){list.add(row);return this;}
 public int length(){return list.size();}
 public Object opt(int i){return i<0||i>=list.size()?null:list.get(i);}
 public JSONObject optJSONObject(int i){return opt(i) instanceof JSONObject?(JSONObject)opt(i):null;}
 public String optString(int i){return optString(i,"");}
 public String optString(int i,String d){Object o=opt(i);return o==null?d:o.toString();}
}')
[IO.File]::WriteAllText((Join-Path $dir 'MemoryReleaseChecks.java'),'package com.sakuratreat.app;
import org.json.*;
import java.time.*;
final class MemoryReleaseChecks {
 static JSONObject row(String id,boolean on,long expires,long context){return new JSONObject().put("id",id).put("on",on).put("until",expires).put("contextUntil",context);}
 static long at(int h){return ZonedDateTime.of(2026,12,14,h,0,0,0,ZoneId.systemDefault()).toInstant().toEpochMilli();}
 static JSONObject profile(String budget,JSONObject... records){JSONArray rows=new JSONArray();for(JSONObject r:records)rows.put(r);return new JSONObject().put("basic",new JSONObject().put("budget",budget)).put("memories",rows);}
 static void check(boolean ok,String msg){if(!ok)throw new AssertionError(msg);}
 public static void main(String[] args){
   long evening=at(19),office=at(16);
   JSONObject hot=row("hotpot",true,0,evening+3600000),work=row("work",true,0,0),run=row("run",true,0,0),
     paused=row("run",false,0,0),tempBudget=row("free",true,evening+3600000,0),none=new JSONObject();
   check(MemoryInvites.choose(profile("flexible",hot),none,evening).text.contains("剩菜"),"legacy hotpot evidence");
   check(!MemoryInvites.choose(profile("flexible",row("hotpot",true,0,evening-1)),none,evening).text.contains("剩菜"),"expired context gone");
   check(MemoryInvites.choose(profile("free",hot),none,evening)==null,"free budget veto");
   check(MemoryInvites.choose(profile("flexible",hot,tempBudget),none,evening)==null,"temporary budget veto");
   check(MemoryInvites.choose(profile("flexible",run,work),none,office)==null,"office veto");
   check(MemoryInvites.choose(profile("flexible",run,work),none,evening).id.equals("run"),"after-work qualification");
   check(MemoryInvites.choose(profile("flexible",paused),none,evening)==null,"corrected no");
   check(MemoryInvites.choose(profile("flexible",run),new JSONObject().put("run",office),evening)==null,"topic cooldown");
   check(MemoryInvites.choose(profile("flexible",row("run",true,evening-1,0)),none,evening)==null,"expired interest");
   check(MemoryInvites.choose(profile("flexible"),none,evening)==null,"no fact means no personal invite");
   check(MemoryInvites.choose(profile("flexible",run).put("memoryDisabled",true),none,evening)==null,"opt-out gate");
   check(MemoryInvites.choose(profile("flexible",run).put("avoidCategories",new JSONArray().put("stay")),none,evening)==null,"direct versus rewritten category");
   System.out.println("12 host checks of native selector rules passed (JSON test doubles, not Android alarms).");
 }
}')
$code=Join-Path $PSScriptRoot '../app/src/main/java/com/sakuratreat/app/MemoryInvites.java'
# Compile the production selector with JSON test doubles; Android scheduling is not exercised here.
javac -encoding UTF-8 -d $dir (Join-Path $dir 'JSONObject.java') (Join-Path $dir 'JSONArray.java') (Join-Path $dir 'MemoryReleaseChecks.java') $code
if($LASTEXITCODE){throw 'Selector test compile failed'}
java '-Duser.timezone=Asia/Shanghai' -cp $dir com.sakuratreat.app.MemoryReleaseChecks
if($LASTEXITCODE){throw 'Selector acceptance check failed'}
