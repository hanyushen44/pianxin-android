package com.sakuratreat.app;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.concurrent.TimeUnit;

public final class ReminderPolicyTest {
    private static final ZoneId SH = ZoneId.of("Asia/Shanghai");
    private static final ZoneId NY = ZoneId.of("America/New_York");
    private static long at(String t, ZoneId zone) { return LocalDateTime.parse(t).atZone(zone).toInstant().toEpochMilli(); }
    private static long sh(String t) { return at("2026-12-" + t, SH); }
    private static int checks;
    private static void check(boolean b, String message) {
        if (!b) throw new AssertionError(message);
        checks++;
    }
    public static void main(String[] args) {
        long mon = sh("14T18:30"), tue = sh("15T18:30"), wed = sh("16T18:30"), thu = sh("17T18:30");
        ReminderPolicy legacy = new ReminderPolicy("weekday", null, 0, SH);
        check(legacy.gap == TimeUnit.HOURS.toMillis(36), "legacy defaults medium");
        check(legacy.slots(mon - 1000, 0)[0] == mon, "normal first slot");
        check(legacy.slots(mon + 1000, 0)[0] == tue, "no instant burst on setup");
        check(legacy.slots(mon + 1000, mon)[0] == wed, "medium gap");
        check(new ReminderPolicy("weekday", "low", 0, SH).slots(mon, mon)[0] == thu, "low gap");
        ReminderPolicy high = new ReminderPolicy("weekday", "high", 0, SH);
        check(high.slots(mon, mon)[0] == tue, "high gap");
        long delay = TimeUnit.MINUTES.toMillis(13);
        check(high.slots(mon, mon + delay)[0] == tue + delay, "real delivery anchors interval");
        check(!high.allowed(tue, tue, mon + delay), "no early delivery");
        check(high.allowed(tue + delay, tue + ReminderPolicy.WINDOW, mon + delay), "inclusive deadline");
        check(!high.allowed(tue + delay, tue + ReminderPolicy.WINDOW + 1, mon + delay), "late alarm drops");
        check(!high.allowed(mon - 1, mon, 0), "outside slot");
        check(!high.allowed(sh("19T18:30"), sh("19T18:30"), 0), "weekdays exclude weekends");
        ReminderPolicy skipped = new ReminderPolicy("weekday", "high", mon - 3600000, SH);
        check(skipped.slots(mon - 1000, 0)[0] == tue, "skip today");
        check(!skipped.allowed(mon, mon, 0), "skip queued alarm");
        check(new ReminderPolicy("weekday", "off", 0, SH).slots(mon, 0).length == 0, "off");
        check(!new ReminderPolicy("paused", null, 0, SH).active(), "legacy paused");
        check(!new ReminderPolicy("weekday", "invalid", 0, SH).active(), "invalid frequency");
        check(!new ReminderPolicy("unknown", "medium", 0, SH).active(), "invalid day");
        long[] fridays = new ReminderPolicy("friday", "medium", 0, SH).slots(mon, 0);
        check(fridays.length == 3 && fridays[0] == sh("18T18:30") && fridays[2] == sh("31T18:30") + 86400000L, "Friday options across year");
        check(new ReminderPolicy("weekend", "high", 0, SH).slots(mon, 0)[0] == sh("19T15:30"), "weekend time");
        long sat = at("2026-03-07T15:30", NY), sun = at("2026-03-08T15:30", NY);
        ReminderPolicy weekend = new ReminderPolicy("weekend", "high", 0, NY);
        check(weekend.slots(sat, sat)[0] == sun + TimeUnit.HOURS.toMillis(1), "spring DST: still at least 24 hours");
        check(!weekend.allowed(sun, sun, sat), "spring DST: do not post after 23 hours");
        check(weekend.slots(at("2026-10-31T15:30", NY), at("2026-10-31T15:30", NY))[0] == at("2026-11-01T15:30", NY), "fall DST");
        check(ReminderPolicy.current(mon, mon, 1, 1), "current alarm");
        check(!ReminderPolicy.current(mon, 0, 1, 1), "cancelled");
        check(!ReminderPolicy.current(mon, mon, 1, 3), "off/on stale revision");
        check(!ReminderPolicy.current(mon, tue, 1, 1), "duplicate after successor");
        long h = TimeUnit.HOURS.toMillis(1);
        check(ReminderPolicy.deferUntil(0, mon, mon) == 0, "one skip never defers");
        check(ReminderPolicy.deferUntil(mon-h,mon,mon) == mon+72*h, "two recent skips impose pause");
        check(ReminderPolicy.deferUntil(mon-ReminderPolicy.WEEK,mon,mon) == 0, "older skip expired");
        check(ReminderPolicy.deferUntil(mon-h,mon,mon+72*h) == 0, "exact end of pause");
        check(ReminderPolicy.deferUntil(mon-2*h,mon-h,mon-3*h) == mon+71*h, "clock rollback retains suppression");
        check(ReminderPolicy.recent(mon+2*h,mon), "clock rollback retains recent post");
        check(!ReminderPolicy.recent(mon-ReminderPolicy.WEEK,mon), "one week expiry");
        check(ReminderPolicy.normalized("喝 杯热茶！").equals(ReminderPolicy.normalized("喝杯热茶")), "punctuation and whitespace not distinct");
        check(!ReminderPolicy.normalized("听一首歌").equals(ReminderPolicy.normalized("喝杯茶")), "different suggestions stay distinct");
        check(ReminderPolicy.sameIdea("喝 杯热茶！", "喝杯热茶"), "blocking uses normalized text");
        check(!ReminderPolicy.sameIdea("喝杯热茶", "喝杯冷茶"), "unrelated ideas not blocked");
        check(!ReminderPolicy.sameIdea("！", " "), "blank and punctuation never a meaningful blocked key");
        check(ReminderPolicy.LETTER_LIMIT == 12, "durable inbox bound");
        check("letters".equals(ReminderPolicy.arrival(ReminderPolicy.OPEN_LETTERS)), "regular notification opens inbox");
        check("home".equals(ReminderPolicy.arrival(ReminderPolicy.OPEN_TEST)), "test notification opens home");
        check("home".equals(ReminderPolicy.arrival(null)) && "home".equals(ReminderPolicy.arrival("unexpected")), "unknown launch action stays home");
        check(ReminderPolicy.inboxEligible(false, true), "accepted regular notification belongs in inbox");
        check(!ReminderPolicy.inboxEligible(true, true), "accepted test never belongs in inbox");
        check(!ReminderPolicy.inboxEligible(false, false), "failed regular notification never belongs in inbox");
        ReminderPolicy natural = new ReminderPolicy("natural","on",0,SH);
        check(natural.active() && natural.gap==3*h,"single switch uses minimum spacing");
        check(ReminderPolicy.migratedEnabled("weekday","low") && ReminderPolicy.migratedEnabled("weekend","medium") &&
              ReminderPolicy.migratedEnabled("friday","high"),"three old on modes preserve enabled");
        check(!ReminderPolicy.migratedEnabled("weekday","off") && !ReminderPolicy.migratedEnabled("paused","medium"),"upgrade never reenables disabled");
        check(!new ReminderPolicy("natural","off",0,SH).active(),"switch off has no opportunities");
        long midday=sh("14T09:00");
        java.util.Set<Long> distinct=new java.util.HashSet<>();
        boolean valid=true;
        for(int i=0;i<64;i++){
            long[] opportunities=natural.slots(midday,midday);
            long when=opportunities[0]; distinct.add(when);
            int hour=java.time.Instant.ofEpochMilli(when).atZone(SH).getHour();
            valid &= opportunities.length==1 && when>=midday+3*h && hour>=10 && hour<21 && natural.allowed(when,when,midday);
        }
        check(valid && distinct.size()>4,"opportunities vary and never bypass minimum spacing or quiet hours");
        check(!natural.allowed(sh("14T03:00"),sh("14T03:00"),0),"overnight gate");
        check(!natural.allowed(sh("14T20:45"),sh("14T21:15"),0),"drop late notifications entering quiet hours");
        check(!natural.allowed(sh("14T14:00"),sh("14T17:00"),0),"no stale notifications");
        ReminderPolicy skippedNatural=new ReminderPolicy("natural","on",midday,SH);
        check(!skippedNatural.allowed(sh("14T14:00"),sh("14T14:00"),0),"skip today still wins");
        check(skippedNatural.allowed(sh("15T14:05"),sh("15T14:05"),0),"today skip lifts next day");
        check(ReminderPolicy.budgetEarliest(2,mon,SH)==0,"third reminder can still be evaluated");
        check(ReminderPolicy.budgetEarliest(3,mon,SH)==sh("15T00:00"),"fourth reminder blocked until next local day");
        System.out.println("ReminderPolicy checks passed: " + checks);
    }
}
