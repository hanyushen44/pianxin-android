package com.sakuratreat.app;
import java.time.Instant;
import java.time.ZoneId;
import java.util.regex.Pattern;
import org.json.JSONArray;
import org.json.JSONObject;

final class MemoryInvites {
    static final long GAP = 14L * 86400000L;
    private static final String[][] CARDS = {
        {"hotpot","吃火锅","今晚有空、预算也合适的话，要不要去吃顿火锅？","火锅"},
        {"run","跑一小圈","要是有空、也还有点劲，跑一小圈去？","跑步|慢跑|跑两圈|跑一圈|跑一小圈"},
        {"film","看一部电影","要不要找一部手边已经有的电影？先看一小段也行。","电影"},
        {"game","玩一会儿游戏","有空的话，要不要打开那款喜欢的游戏转一圈？不用打完一局。","游戏"},
        {"walk","出去走走","外面方便的话，要不要出去走一小段？想回家就回。","散步|走走|溜达"},
        {"music","听听喜欢的歌","要不要找首喜欢的歌，从头听到尾？","听歌|音乐|听听.*歌"},
        {"read","读一会儿书","要不要翻开手边那本书，随便读几页？","读书|看书|读一会儿书"},
        {"coffee","喝杯咖啡","有空、预算也合适的话，要不要给自己留一杯咖啡的时间？","咖啡"},
        {"friends","约朋友见个面","如果你和朋友都方便，要不要问一句，这几天见个面？","约朋友|朋友见|见个面|见朋友"},
        {"badminton","打会儿羽毛球","要是有人有空、也有合适的场地，要不要约一场羽毛球？","羽毛球"}
    };
    static final class Pick {
        final String id, text, reason;
        Pick(String id,String text,String reason) { this.id=id; this.text=text; this.reason=reason; }
    }
    static JSONObject lookup(JSONObject profile,String id) {
        JSONArray rows=profile.optJSONArray("memories");
        if(rows!=null) for(int i=0;i<rows.length();i++) {
            JSONObject row=rows.optJSONObject(i);
            if(row!=null && id.equals(row.optString("id"))) return row;
        }
        return null;
    }
    private static boolean live(JSONObject row,long now) {
        return row!=null && row.optBoolean("on") && row.optLong("pauseUntil")<=now && (row.optLong("until")==0 || row.optLong("until")>now);
    }
    private static boolean has(String text,String expression) {
        return Pattern.compile(expression).matcher(text).find();
    }
    private static boolean contains(JSONArray rows,String key) {
        if(rows!=null) for(int i=0;i<rows.length();i++) if(key.equals(rows.optString(i))) return true;
        return false;
    }
    static boolean safeNeutralTime(JSONObject profile,long now) {
        JSONObject detail=profile.optJSONObject("detail");
        String limits=detail==null?"":detail.optString("limits");
        int hour=Instant.ofEpochMilli(now).atZone(ZoneId.systemDefault()).getHour();
        boolean work=(!profile.optBoolean("memoryDisabled")&&live(lookup(profile,"work"),now))||has(limits,"(?:下午|下班前).{0,12}(?:上班|工作)|(?:上班|工作).{0,8}(?:下午|下班前)");
        return !has(limits,"不要任何建议|别再建议|不想被打扰") && !(work&&hour>=12&&hour<18);
    }
    static Pick choose(JSONObject profile,JSONObject posted,long now) {
        JSONObject basic=profile.optJSONObject("basic"), detail=profile.optJSONObject("detail");
        if(basic==null||profile.optBoolean("memoryDisabled")) return null;
        JSONArray avoid=profile.optJSONArray("avoidCategories");
        String limits=detail==null ? "" : detail.optString("limits");
        int hour=Instant.ofEpochMilli(now).atZone(ZoneId.systemDefault()).getHour();
        boolean free=contains(avoid,"free") || "free".equals(basic.optString("budget","free")) || live(lookup(profile,"free"),now)
            || has(limits,"不想花钱|不能花钱|不花钱|零预算|0元|免费优先");
        boolean rest=contains(avoid,"stay") || live(lookup(profile,"stay"),now) || has(limits,"不想出门|不能出门|不出门|只想在家");
        boolean work=live(lookup(profile,"work"),now) || has(limits,"(?:下午|下班前).{0,12}(?:上班|工作)|(?:上班|工作).{0,8}(?:下午|下班前)");
        if(has(limits,"不要任何建议|别再建议") || work && hour>=12 && hour<18) return null;
        Pick winner=null;
        long oldest=Long.MAX_VALUE;
        for(String[] card:CARDS) {
            String id=card[0];
            JSONObject row=lookup(profile,id);
            if(!live(row,now) || has(limits,card[3]) || contains(avoid,"solo") && ("friends".equals(id)||"badminton".equals(id))) continue;
            long last=posted.optLong(id);
            if(last>0 && (now<last || now-last<GAP)) continue;
            if(free && ("hotpot".equals(id) || "coffee".equals(id))) continue;
            if(rest && has(id,"^(?:run|hotpot|coffee|walk|friends|badminton)$")) continue;
            if("hotpot".equals(id) && hour<17) continue;
            if(last>=oldest) continue;
            String text="hotpot".equals(id) && row.optLong("contextUntil")>now
                ? "今晚要是不想热剩菜、预算也合适，要不要去吃顿火锅？" : card[2];
            oldest=last;
            winner=new Pick(id,text,"因为你之前提过："+card[1]+"。");
        }
        return winner;
    }
}