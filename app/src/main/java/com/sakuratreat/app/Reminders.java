package com.sakuratreat.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.concurrent.TimeUnit;

final class Reminders {
    static final String CHECK = "com.sakuratreat.app.CHECK";
    static final String TEST = "com.sakuratreat.app.TEST";
    private static final String CHANNEL = "treats";
    private static final long TEST_WINDOW = TimeUnit.MINUTES.toMillis(15);

    static SharedPreferences store(Context c) { return c.getSharedPreferences("sakura", Context.MODE_PRIVATE); }

    static JSONObject state(Context c) {
        try { return new JSONObject(store(c).getString("profile", "{}")); }
        catch (JSONException ex) { return new JSONObject(); }
    }

    static void put(JSONObject object, String key, Object value) {
        try { object.put(key, value); }
        catch (JSONException ex) { throw new IllegalArgumentException(key, ex); }
    }

    static synchronized void save(Context c, String data) {
        if (data == null || data.length() > 16384) return;
        try {
            JSONObject fresh = new JSONObject(data);
            JSONObject previous = state(c);
            if (fresh.optInt("version") == previous.optInt("version") && previous.has("lastDelivered")) {
                put(fresh, "lastDelivered", previous.getJSONObject("lastDelivered"));
            }
            long skip = fresh.optLong("skipAt");
            long now = System.currentTimeMillis();
            SharedPreferences prefs = store(c);
            long newestSkip = prefs.getLong("choiceNewest", 0);
            if (skip > 0 && skip != previous.optLong("skipAt") &&
                Math.abs(now - skip) < TimeUnit.MINUTES.toMillis(5) &&
                (newestSkip == 0 || (now > newestSkip &&
                 !Instant.ofEpochMilli(newestSkip).atZone(ZoneId.systemDefault()).toLocalDate().equals(LocalDate.now())))) {
                prefs.edit().putLong("choiceOlder", newestSkip).putLong("choiceNewest", now).apply();
            }
            SharedPreferences.Editor editor=prefs.edit().putString("profile", fresh.toString());
            if (previous.optBoolean("memoryOnboarded") && fresh.optInt("version") != previous.optInt("version")) {
                JSONArray existing=inbox(c), remain=new JSONArray();
                for(int i=0;i<existing.length();i++) {
                    JSONObject letter=existing.optJSONObject(i);
                    if(letter==null) continue;
                    String topic=letter.optString("topic");
                    if(!topic.isEmpty() && MemoryInvites.lookup(fresh,topic)==null) continue;
                    remain.put(letter);
                }
                if(remain.length()!=existing.length()) editor.putString("deliveredLetters",remain.toString());
                JSONObject posted;
                try { posted = new JSONObject(prefs.getString("memoryPostTimes","{}")); }
                catch (JSONException corrupt) { posted = new JSONObject(); }
                JSONObject retained=new JSONObject();
                for(java.util.Iterator<String> keys=posted.keys();keys.hasNext();) {
                    String topic=keys.next();
                    if(MemoryInvites.lookup(fresh,topic)!=null) put(retained,topic,posted.optLong(topic));
                }
                editor.putString("memoryPostTimes",retained.toString());
                String current=prefs.getString("noticeTopic","");
                JSONObject record=MemoryInvites.lookup(fresh,current);
                if(!current.isEmpty() && (fresh.optBoolean("memoryDisabled") || record==null || !record.optBoolean("on") || record.optLong("pauseUntil")>now || (record.optLong("until")>0 && record.optLong("until")<=now))) {
                    c.getSystemService(NotificationManager.class).cancel(1);
                    editor.remove("noticeTopic");
                }
            }
            editor.apply();
            if (fresh.optInt("version") != previous.optInt("version") || fresh.optLong("skipAt") != previous.optLong("skipAt")
                || !fresh.optString("basic", "").equals(previous.optString("basic", "")) || !policy(fresh).active()) {
                reset(c);
            } else {
                ensure(c);
            }
        } catch (JSONException ignored) { }
    }

    static synchronized String connection(Context c, String raw, String token) {
        if (raw == null || token == null) return "请检查服务地址和访问码。";
        if (raw.isEmpty()) {
            store(c).edit().remove("url").remove("token").apply();
            reset(c);
            return "已切换到本地建议。";
        }
        try {
            URI url = URI.create(raw);
            if (url.getHost() == null || url.getUserInfo() != null || url.getQuery() != null || url.getFragment() != null ||
                !(url.getPath().isEmpty() || url.getPath().equals("/")) ||
                !("https".equalsIgnoreCase(url.getScheme()) || ("http".equalsIgnoreCase(url.getScheme()) && privateHost(url.getHost())))) {
                return "请输入 HTTPS 服务地址，或同一局域网内的 HTTP 地址。";
            }
            String normalized = raw.endsWith("/") ? raw.substring(0, raw.length() - 1) : raw;
            boolean same = normalized.equals(store(c).getString("url", ""));
            if (token.isEmpty() && (!same || store(c).getString("token", "").isEmpty())) return "请输入内测访问码。";
            SharedPreferences.Editor editor = store(c).edit().putString("url", normalized);
            if (!token.isEmpty() && !token.matches("[A-Za-z0-9_-]{16,150}")) return "请检查内测访问码，应为 16 至 150 位字母、数字、下划线或短横线。";
            if (!token.isEmpty()) editor.putString("token", token);
            editor.apply();
            reset(c);
            return "已保存连接。下次提醒判断时会尝试调用 AI。";
        } catch (IllegalArgumentException ex) {
            return "服务地址格式有误。";
        }
    }

    private static boolean privateHost(String host) {
        return host.matches("(?:(?:127|10)(?:\\.[0-9]{1,3}){3}|(?:192\\.168|172\\.(?:1[6-9]|2[0-9]|3[01]))(?:\\.[0-9]{1,3}){2})") || host.equals("localhost");
    }

    private static ReminderPolicy policy(JSONObject profile) {
        JSONObject basic = profile.optJSONObject("basic");
        boolean on=basic!=null && ReminderPolicy.migratedEnabled(basic.optString("window","paused"), basic.optString("frequency","medium"));
        return new ReminderPolicy("natural",on?"on":"off",profile.optLong("skipAt"),ZoneId.systemDefault());
    }

    private static long revision(Context c) { return store(c).getLong("revision", 0); }
    private static long lastPost(Context c) { return store(c).getLong("sent", 0); }
    private static String dateStamp(long t) { return Instant.ofEpochMilli(t).atZone(ZoneId.systemDefault()).toLocalDate().toString(); }
    private static int postsToday(Context c,long now) {
        SharedPreferences s=store(c);
        String today=dateStamp(now);
        if(today.equals(s.getString("postDay","")))return Math.max(0,s.getInt("postCount",0));
        long previous=lastPost(c);
        return previous>0&&today.equals(dateStamp(previous))?1:0;
    }
    private static long dailyEarliest(Context c,long now) {
        return ReminderPolicy.budgetEarliest(postsToday(c,now),now,ZoneId.systemDefault());
    }
    private static long notBefore(Context c,long now) {
        return Math.max(Math.max(now+1000,deferred(c,now)),dailyEarliest(c,now));
    }
    private static SharedPreferences.Editor recordPost(Context c,long now) {
        return store(c).edit().putLong("sent",now).putString("postDay",dateStamp(now)).putInt("postCount",postsToday(c,now)+1);
    }
    private static final String[] NEUTRAL = {
        "手边有温水的话，要不要慢慢喝两口？",
        "如果方便，要不要暂时把手机扣在桌上，安静坐一小会儿？",
        "这会儿不赶时间的话，换个舒服的姿势歇一歇也行。",
        "要是方便，可以看看窗外。不用给这几分钟安排什么。",
        "有喜欢的歌的话，要不要留几分钟，好好听完一首？",
        "如果旁边有灯，把光调到自己舒服的位置吧。",
        "有空的话，靠稳一点，让肩膀松一会儿。",
        "有杯自己喜欢的饮料的话，要不要慢慢喝，不着急忙下一件？",
        "如果现在方便，给自己留一个不用做计划的小空当吧。",
        "这会儿要是不忙，可以把手边的东西放一放，换个舒服的坐法。",
        "如果方便，要不要挑个舒服的位置，安安静静歇两分钟？"
    };
    private static String neutralToday(Context c,JSONObject profile,long now) {
        if(postsToday(c,now)!=0||!MemoryInvites.safeNeutralTime(profile,now))return "";
        int start=(int)Math.floorMod(Instant.ofEpochMilli(now).atZone(ZoneId.systemDefault()).toLocalDate().toEpochDay(),NEUTRAL.length);
        for(int i=0;i<NEUTRAL.length;i++){
            String idea=NEUTRAL[(start+i)%NEUTRAL.length];
            if(!blocked(profile,idea)&&!repeated(c,profile,idea,now))return idea;
        }
        return "";
    }

    static synchronized long next(Context c) {
        return policy(state(c)).active() && enabled(c) ? store(c).getLong("next", 0) : 0;
    }

    private static void status(Context c, String message) {
        // Never store the text of a suggestion, user preferences, addresses or exceptions here.
        store(c).edit().putLong("statusTime", System.currentTimeMillis()).putString("statusText", message).apply();
    }

    static synchronized String status(Context c) {
        if (policy(state(c)).active() && deferred(c, System.currentTimeMillis()) > 0)
            return "最近多次选择今天不用，暂缓常规提醒。";
        long time = store(c).getLong("statusTime", 0);
        if (time <= 0) return "";
        return Instant.ofEpochMilli(time).atZone(ZoneId.systemDefault())
            .format(java.time.format.DateTimeFormatter.ofPattern("MM-dd HH:mm")) + " · "
            + store(c).getString("statusText", "");
    }

    private static PendingIntent alarm(Context c, String action, long at) {
        Intent intent = new Intent(c, ReminderReceiver.class).setAction(action)
            .putExtra("at", at).putExtra("revision", revision(c));
        return PendingIntent.getBroadcast(c, TEST.equals(action) ? 2 : 1, intent,
            PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    // SharedPreferences retain intended delivery times across process death; they are not
    // themselves proof that the system still holds an alarm (force stop, reboot, update).
    private static boolean arm(Context c, String action, long at) {
        String key = TEST.equals(action) ? "testAt" : "next";
        try {
            c.getSystemService(AlarmManager.class).setAndAllowWhileIdle(
                AlarmManager.RTC_WAKEUP, at, alarm(c, action, at));
            store(c).edit().putLong(key, at).apply();
            return true;
        } catch (SecurityException | IllegalStateException ex) {
            store(c).edit().remove(key).apply();
            status(c, "系统未安排提醒，稍后打开应用再试。");
            return false;
        }
    }

    private static void invalidate(Context c) {
        // Invalidate first. Even an already-running gateway request must re-check this revision.
        store(c).edit().putLong("revision", revision(c) + 1)
            .remove("next").remove("running").remove("testAt").apply();
        AlarmManager alarms = c.getSystemService(AlarmManager.class);
        alarms.cancel(alarm(c, CHECK, 0));
        alarms.cancel(alarm(c, TEST, 0));
    }

    private static boolean quiet(JSONObject profile) {
        long at = profile.optLong("skipAt", 0);
        return at > 0 && Instant.ofEpochMilli(at).atZone(ZoneId.systemDefault()).toLocalDate().equals(LocalDate.now());
    }

    static synchronized void reset(Context c) {
        invalidate(c);
        if (!policy(state(c)).active()) {
            NotificationManager manager = c.getSystemService(NotificationManager.class);
            manager.cancel(1);
            manager.cancel(2);
            status(c, "已关闭提醒。");
            return;
        }
        if (quiet(state(c))) {
            c.getSystemService(NotificationManager.class).cancel(1);
            c.getSystemService(NotificationManager.class).cancel(2);
            status(c, "今天不再发送建议。");
        }
        ensure(c);
    }

    static synchronized void ensure(Context c) {
        ReminderPolicy rules = policy(state(c));
        SharedPreferences prefs = store(c);
        if (prefs.getInt("scheduleFormat",0)!=2) {
            invalidate(c);
            prefs.edit().putInt("scheduleFormat",2).apply();
        }
        long pending = prefs.getLong("next", 0), testAt = prefs.getLong("testAt", 0);
        if (!rules.active() || !enabled(c)) {
            if (pending != 0 || testAt != 0) invalidate(c);
            return;
        }
        long now = System.currentTimeMillis();
        if (testAt > 0) {
            if (now <= testAt + TEST_WINDOW) arm(c, TEST, testAt);
            else {
                prefs.edit().remove("testAt").apply();
                status(c, "试发已错过，未补发。");
            }
        }
        if (rules.allowed(pending, now, lastPost(c)) && pending>=dailyEarliest(c,now) && (pending >= deferred(c, now) || now >= deferred(c, now))) {
            arm(c, CHECK, pending); // Re-arm even if a stale timestamp survived a force stop.
            return;
        }
        if (pending > 0 && now > pending) status(c, "错过提醒时段，未补发。");
        long[] options = rules.slots(notBefore(c,now), lastPost(c));
        if (options.length > 0) arm(c, CHECK, options[0]);
        else prefs.edit().remove("next").apply();
    }

    static synchronized String test(Context c) {
        if (!policy(state(c)).active()) return "提醒已关闭，未安排试发。";
        if (quiet(state(c))) return "今天已暂停，未安排试发。";
        if (!enabled(c)) return "请先启用系统通知，再试发。";
        long at = System.currentTimeMillis() + 60000;
        if (!arm(c, TEST, at)) return "系统未能安排试发。";
        status(c, "已安排试发，等待系统唤醒。");
        return "已安排约一分钟后试发。系统休眠时可能延迟。";
    }

    static boolean enabled(Context c) {
        NotificationManager manager = c.getSystemService(NotificationManager.class);
        manager.createNotificationChannel(new NotificationChannel(CHANNEL, "偏心一下", NotificationManager.IMPORTANCE_DEFAULT));
        NotificationChannel channel = manager.getNotificationChannel(CHANNEL);
        return manager.areNotificationsEnabled() && channel != null && channel.getImportance() != NotificationManager.IMPORTANCE_NONE;
    }

    private static long deferred(Context c, long now) {
        SharedPreferences prefs = store(c);
        return ReminderPolicy.deferUntil(prefs.getLong("choiceOlder", 0), prefs.getLong("choiceNewest", 0), now);
    }

    private static JSONObject recentPosts(Context c) {
        try { return new JSONObject(store(c).getString("recentPostHashes", "{}")); }
        catch (JSONException x) { return new JSONObject(); }
    }

    private static String fingerprint(String text) {
        String value = ReminderPolicy.normalized(text);
        if (value.isEmpty()) return "";
        try {
            return android.util.Base64.encodeToString(java.security.MessageDigest.getInstance("SHA-256")
                .digest(value.getBytes(StandardCharsets.UTF_8)), android.util.Base64.NO_WRAP);
        } catch (java.security.NoSuchAlgorithmException x) { throw new IllegalStateException(x); }
    }

    private static boolean repeated(Context c, JSONObject profile, String text, long now) {
        if (text.isEmpty()) return false;
        String id = fingerprint(text);
        JSONObject old = profile.optJSONObject("lastDelivered");
        return id.isEmpty() || ReminderPolicy.recent(recentPosts(c).optLong(id), now)
            || (old != null && ReminderPolicy.recent(old.optLong("at"), now) &&
                id.equals(fingerprint(old.optString("text"))));
    }

    private static String remember(Context c, String text, long now) {
        JSONObject history = recentPosts(c);
        java.util.ArrayList<String> keys = new java.util.ArrayList<>();
        java.util.Iterator<String> it = history.keys();
        while (it.hasNext()) {
            String key = it.next();
            if (!ReminderPolicy.recent(history.optLong(key), now)) it.remove();
            else keys.add(key);
        }
        String id = fingerprint(text);
        keys.remove(id);
        keys.sort((left,right) -> Long.compare(history.optLong(left), history.optLong(right)));
        for (int n = 0; n <= keys.size() - 16; n++) history.remove(keys.get(n));
        put(history, id, now);
        return history.toString();
    }

    private static boolean blocked(JSONObject profile, String text) {
        JSONArray values = profile.optJSONArray("blockedIdeas");
        if (values == null) return false;
        for (int i = 0; i < values.length(); i++) {
            JSONObject entry = values.optJSONObject(i);
            if (entry != null && ReminderPolicy.sameIdea(text, entry.optString("text"))) return true;
        }
        return false;
    }

    private static JSONArray inbox(Context c) {
        try { return new JSONArray(store(c).getString("deliveredLetters", "[]")); }
        catch (JSONException corrupt) { return new JSONArray(); }
    }

    static synchronized String letters(Context c) { return inbox(c).toString(); }

    static synchronized boolean removeLetter(Context c, String id) {
        if (id == null || id.length() != 36) return false;
        JSONArray letters = inbox(c);
        for (int i = 0; i < letters.length(); i++) {
            JSONObject letter = letters.optJSONObject(i);
            if (letter == null || !id.equals(letter.optString("id"))) continue;
            letters.remove(i);
            store(c).edit().putString("deliveredLetters", letters.toString()).apply();
            return true;
        }
        return false;
    }

    private static String appendLetter(Context c, String text, long at, String source, String reason) {
        return appendLetter(c,text,at,source,reason,"");
    }
    private static String appendLetter(Context c, String text, long at, String source, String reason,String topic) {
        JSONObject letter = new JSONObject();
        put(letter, "id", java.util.UUID.randomUUID().toString());
        put(letter, "text", text);
        put(letter, "at", at);
        put(letter, "source", source);
        put(letter, "reason", reason);
        if (!topic.isEmpty()) put(letter,"topic",topic);
        JSONArray previous = inbox(c), result = new JSONArray().put(letter);
        for (int i = 0; i < previous.length() && result.length() < ReminderPolicy.LETTER_LIMIT; i++) {
            JSONObject entry = previous.optJSONObject(i);
            if (entry != null) result.put(entry);
        }
        return result.toString();
    }

    private static boolean kept(JSONObject profile, String text) {
        JSONArray entries = profile.optJSONArray("saved");
        if (entries == null) return false;
        for (int i = 0; i < Math.min(32, entries.length()); i++) {
            JSONObject item = entries.optJSONObject(i);
            if (item != null && text.equals(item.optString("text"))) return true;
        }
        return false;
    }

    private static String local(Context c, JSONObject profile, long now, boolean sample) {
        JSONArray pool = profile.optJSONArray("fallbackOptions");
        // A legacy preview is not evidence that a candidate meets current constraints.
        if (pool == null || pool.length() == 0) return "";
        if (!sample) {
            for (int i = 0; i < Math.min(9, pool.length()); i++) {
                String text = pool.optString(i, "").trim();
                if (!text.isEmpty() && !blocked(profile, text) && kept(profile, text) && !repeated(c, profile, text, now)) return text;
            }
        }
        String last = "";
        JSONObject delivered = profile.optJSONObject("lastDelivered");
        if (delivered != null && delivered.optInt("version") == profile.optInt("version")) {
            last = delivered.optString("text", "");
        }
        int count = Math.min(9, pool.length()), start = 0;
        for (int i = 0; i < count; i++) {
            if (pool.optString(i, "").equals(last)) { start = i + 1; break; }
        }
        for (int i = 0; i < count; i++) {
            String text = pool.optString((i + start) % count, "").trim();
            if (!text.isEmpty() && !blocked(profile, text) && (sample || !repeated(c, profile, text, now))) return text;
        }
        return "";
    }

    static void runCheck(Context c, long at, long generation, boolean sample) {
        JSONObject profile;
        long[] future;
        String url, token;
        String key = sample ? "testAt" : "next";
        String action = sample ? TEST : CHECK;
        synchronized (Reminders.class) {
            if (store(c).getInt("scheduleFormat",0)!=2) { ensure(c); return; }
            if (!ReminderPolicy.current(at, store(c).getLong(key, 0), generation, revision(c))) return;
            long now = System.currentTimeMillis();
            profile = state(c);
            ReminderPolicy rules = policy(profile);
            if (!rules.active() || !enabled(c)) {
                invalidate(c);
                status(c, "通知已关闭，未发送。");
                return;
            }
            if (now < at) { arm(c, action, at); return; }
            if (sample) {
                if (quiet(profile)) { store(c).edit().remove(key).apply(); return; }
                if (now > at + TEST_WINDOW) {
                    store(c).edit().remove(key).apply();
                    status(c, "试发已错过，未补发。");
                    return;
                }
            } else if (!rules.allowed(at, now, lastPost(c))) {
                store(c).edit().remove(key).apply();
                status(c, "错过时段或今天已跳过，未发送。");
                ensure(c);
                return;
            }
            if (!sample && (deferred(c, now) > 0 || postsToday(c,now)>=ReminderPolicy.DAILY_CAP)) {
                store(c).edit().remove(key).apply();
                ensure(c);
                status(c, postsToday(c,now)>=ReminderPolicy.DAILY_CAP ? "今天的来信够了。" : "最近选择了不打扰，暂缓提醒。");
                return;
            }
            future = rules.slots(notBefore(c,now), now);
            // Consume the event and plan its successor BEFORE I/O. Process death during
            // a slow request must not permanently break this user's reminder schedule.
            store(c).edit().remove(key).apply();
            if (!sample && future.length > 0) arm(c, CHECK, future[0]);
            url = ""; // 0.6 never sends background profile data to the chat gateway.
            token = store(c).getString("token", "");
            status(c, sample ? "系统已唤醒，正在准备试发。" : "系统已唤醒，正在判断是否提醒。");
        }

        JSONObject response = url.isEmpty() ? null : ask(url, token, profile, future);
        synchronized (Reminders.class) {
            if (generation != revision(c)) return;
            if (sample && store(c).getLong("testAt", 0) != 0) return;
            long now = System.currentTimeMillis();
            profile = state(c);
            ReminderPolicy rules = policy(profile);
            if (!rules.active() || !enabled(c)) {
                invalidate(c);
                status(c, "通知已关闭，未发送。");
                return;
            }
            if (now < at || (sample ? quiet(profile) || now > at + TEST_WINDOW : !rules.allowed(at, now, lastPost(c)))) {
                status(c, "已不在提醒时段，未发送。");
                if (!sample) ensure(c);
                return;
            }
            if (!sample && (deferred(c, now) > 0 || postsToday(c,now)>=ReminderPolicy.DAILY_CAP)) {
                ensure(c);
                status(c, postsToday(c,now)>=ReminderPolicy.DAILY_CAP ? "今天的来信够了。" : "最近选择了不打扰，暂缓提醒。");
                return;
            }
            if (profile.optBoolean("memoryOnboarded")) {
                if (sample) {
                    if (notify(c,2,"偏心一下 · 通知试发","这是一条试发，不会放进信箱。")) status(c,"试发已提交系统，请检查通知栏。");
                } else {
                    JSONObject posted;
                    try { posted = new JSONObject(store(c).getString("memoryPostTimes","{}")); }
                    catch (JSONException corrupt) { posted = new JSONObject(); }
                    MemoryInvites.Pick pick = MemoryInvites.choose(profile,posted,now);
                    if(pick!=null && blocked(profile,pick.text))pick=null;
                    String text=pick==null?neutralToday(c,profile,now):pick.text;
                    if (text.isEmpty()) status(c,"今天没有合适的邀约，未发送。");
                    else if (notify(c,1,"小杏捎来一个小提议","方便了再看看。",pick!=null)) {
                        SharedPreferences.Editor editor=recordPost(c,now).putString("recentPostHashes",remember(c,text,now));
                        if(pick!=null) {
                            put(posted,pick.id,now);
                            editor.putString("memoryPostTimes",posted.toString()).putString("noticeTopic",pick.id)
                                .putString("deliveredLetters",appendLetter(c,text,now,"memory",pick.reason,pick.id));
                        } else editor.remove("noticeTopic")
                            .putString("deliveredLetters",appendLetter(c,text,now,"local","一条通用的小提议", ""));
                        editor.apply();
                        status(c,"一封小邀约已提交系统。");
                    }
                    long[] valid=rules.slots(notBefore(c,now),Math.max(lastPost(c),now));
                    if(valid.length>0) arm(c,CHECK,valid[0]);
                }
                return;
            }
            boolean skip = response != null && response.optBoolean("skip");
            String message = response == null ? (sample ? local(c,profile,now,true) : neutralToday(c,profile,now)) : response.optString("text", "").trim();
            boolean avoided = !message.isEmpty() && blocked(profile, message);
            if (avoided) message = "";
            // Keep the inbox text identical to the notification text (including truncation).
            if (message.length() > 180) {
                int end = Character.isHighSurrogate(message.charAt(179)) ? 179 : 180;
                message = message.substring(0, end);
            }
            String source = response == null ? "本地" : "AI";
            if (sample) {
                String diagnostic = avoided ? "这条建议已被设为避开，没有展示。" : skip ? "AI 已连接，这次没有合适的建议。" :
                    message.isEmpty() ? "系统通知可以使用。当前没有合适的本地建议。" : message;
                if (notify(c, 2, "偏心一下 · " + source + " 试发", diagnostic)) {
                    status(c, skip ? "已提交通知试发，AI 本次选择不推荐。" : source + "试发已提交系统，请检查通知栏。");
                }
                return;
            }
            if (skip || message.isEmpty()) {
                status(c, skip ? "AI 本次选择不打扰。" : avoided ? "这条建议已被设为避开，未发送。" : "没有合适的建议，未发送。");
            } else if (repeated(c, profile, message, now)) {
                status(c, "这条建议最近发过，未再次发送。");
            } else if (ReminderPolicy.inboxEligible(sample, notify(c, 1, "有空的话，挑件喜欢的小事？", message))) {
                JSONObject entry = new JSONObject();
                put(entry, "text", message);
                put(entry, "version", profile.optInt("version"));
                put(entry, "source", response == null ? "local" : "ai");
                put(entry, "at", now);
                boolean saved = response == null && kept(profile, message);
                String reason = response == null
                    ? "一条通用的小提议" : "AI 按你的偏好给出了这条建议";
                put(entry, "reason", reason);
                put(profile, "lastDelivered", entry);
                recordPost(c,now).putString("profile", profile.toString())
                    .putString("recentPostHashes", remember(c, message, now))
                    .putString("deliveredLetters", appendLetter(c, message, now, entry.optString("source"), reason)).apply();
                status(c, saved ? "这件小事你留过，已提交系统。" :
                    (response == null && !url.isEmpty() ? "AI 暂不可用，本地" : source) + "建议符合已知偏好，已提交系统。");
            }
            int chosen = response == null ? 0 : response.optInt("nextIndex", 0);
            long desired = future.length > 0 ? future[Math.max(0, Math.min(chosen, future.length - 1))] : 0;
            // Re-evaluate the minimum spacing at actual posting, not at the start of the request.
            long[] valid = rules.slots(Math.max(desired,notBefore(c,now)), Math.max(lastPost(c), now));
            if (valid.length > 0) arm(c, CHECK, valid[0]);
        }
    }

    // Chat is initiated only by the Send button; no background request sends dialogue.
    static JSONObject chat(Context c, String body) {
        if (body == null || body.length() > 5500) return null;
        SharedPreferences prefs=store(c);
        String url=prefs.getString("url",""), token=prefs.getString("token","");
        if(url.isEmpty()||token.isEmpty()) return null;
        HttpURLConnection connection=null;
        try {
            JSONArray rows=new JSONArray(body), safe=new JSONArray();
            if(rows.length()<1||rows.length()>7) return null;
            for(int i=0;i<rows.length();i++){
                JSONObject row=rows.optJSONObject(i);
                if(row==null) return null;
                String role=row.optString("role"), text=row.optString("text");
                if(!("user".equals(role)||"assistant".equals(role))||text.length()>700||text.isEmpty()) return null;
                if(i==rows.length()-1&&!"user".equals(role)) return null;
                JSONObject item=new JSONObject();put(item,"role",role);put(item,"text",text);safe.put(item);
            }
            JSONObject request=new JSONObject();put(request,"messages",safe);
            connection=(HttpURLConnection) URI.create(url+"/chat").toURL().openConnection();
            connection.setConnectTimeout(2500);connection.setReadTimeout(12500);
            connection.setInstanceFollowRedirects(false);connection.setRequestMethod("POST");
            connection.setRequestProperty("Content-Type","application/json");connection.setRequestProperty("Authorization","Bearer "+token);
            connection.setDoOutput(true);
            try(java.io.OutputStream output=connection.getOutputStream()){output.write(request.toString().getBytes(StandardCharsets.UTF_8));}
            if(connection.getResponseCode()!=200) return null;
            try(InputStream input=connection.getInputStream();ByteArrayOutputStream bytes=new ByteArrayOutputStream()){
                byte[] buf=new byte[1024];int n;
                while((n=input.read(buf))!=-1){if(bytes.size()+n>8192)return null;bytes.write(buf,0,n);}
                JSONObject raw=new JSONObject(new String(bytes.toByteArray(),StandardCharsets.UTF_8));
                Object reply=raw.opt("reply");
                if(!(reply instanceof String)||((String)reply).length()>700)return null;
                JSONObject result=new JSONObject();put(result,"reply",reply);
                JSONArray memory=raw.optJSONArray("memory");put(result,"memory",memory==null?new JSONArray():memory);
                return result;
            }
        }catch(Exception failure){return null;}
        finally{if(connection!=null)connection.disconnect();}
    }

    private static JSONObject ask(String url, String token, JSONObject profile, long[] future) {
        HttpURLConnection connection = null;
        try {
            JSONObject request = new JSONObject();
            put(request, "basic", profile.optJSONObject("basic"));
            put(request, "detail", profile.optJSONObject("detail"));
            put(request, "feedback", profile.optJSONArray("feedback"));
            ZoneId zone = ZoneId.systemDefault();
            put(request, "now", Instant.now().atZone(zone).toOffsetDateTime().toString());
            JSONArray options = new JSONArray();
            for (long slot : future) options.put(Instant.ofEpochMilli(slot).atZone(zone).toOffsetDateTime().toString());
            put(request, "slots", options);
            connection = (HttpURLConnection) URI.create(url + "/recommend").toURL().openConnection();
            connection.setConnectTimeout(1800);
            connection.setReadTimeout(5500);
            connection.setInstanceFollowRedirects(false);
            connection.setRequestMethod("POST");
            connection.setRequestProperty("Content-Type", "application/json");
            connection.setRequestProperty("Authorization", "Bearer " + token);
            connection.setDoOutput(true);
            try (java.io.OutputStream stream = connection.getOutputStream()) { stream.write(request.toString().getBytes(StandardCharsets.UTF_8)); }
            if (connection.getResponseCode() != 200) return null;
            try (InputStream input = connection.getInputStream(); ByteArrayOutputStream bytes = new ByteArrayOutputStream()) {
                byte[] buffer = new byte[1024];
                int count;
                while ((count = input.read(buffer)) != -1) {
                    if (bytes.size() + count > 8192) return null;
                    bytes.write(buffer, 0, count);
                }
                JSONObject result = new JSONObject(new String(bytes.toByteArray(), StandardCharsets.UTF_8));
                if (!(result.opt("skip") instanceof Boolean)) return null;
                if (!result.optBoolean("skip") && !(result.opt("text") instanceof String)) return null;
                return result;
            }
        } catch (Exception ex) {
            return null;
        } finally {
            if (connection != null) connection.disconnect();
        }
    }

    private static boolean notify(Context c, int id, String title, String text) {
        return notify(c,id,title,text,false);
    }
    private static boolean notify(Context c, int id, String title, String text, boolean xing) {
        if (text.length() > 180) text = text.substring(0, 180);
        boolean sample = id == 2;
        Intent destination = new Intent(c, MainActivity.class).setAction(sample ? ReminderPolicy.OPEN_TEST : xing ? ReminderPolicy.OPEN_XING : ReminderPolicy.OPEN_LETTERS)
            .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent open = PendingIntent.getActivity(c, sample ? 7 : xing ? 8 : 6, destination, PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder builder = new Notification.Builder(c, CHANNEL)
            .setSmallIcon(android.R.drawable.ic_menu_my_calendar).setContentTitle(title).setContentText(text)
            .setStyle(new Notification.BigTextStyle().bigText(text)).setAutoCancel(true)
            .setVisibility(Notification.VISIBILITY_PRIVATE).setContentIntent(open);
        if (xing) {
            // The minimal AAPT build does not generate an R.java symbol table.
            int avatar=c.getResources().getIdentifier("xing_avatar","drawable",c.getPackageName());
            if (avatar!=0) builder.setLargeIcon(android.graphics.drawable.Icon.createWithResource(c,avatar));
        }
        Notification notification=builder.build();
        try {
            c.getSystemService(NotificationManager.class).notify(id, notification);
            return true;
        } catch (SecurityException | IllegalStateException denied) {
            status(c, "系统未接受这条通知，请检查通知权限。");
            return false;
        }
    }
}
