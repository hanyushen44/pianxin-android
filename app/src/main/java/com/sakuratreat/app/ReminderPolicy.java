package com.sakuratreat.app;

import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Arrays;
import java.util.concurrent.TimeUnit;

/** Pure scheduling rules. Durations use elapsed hours; allowed days/times use the device's zone. */
final class ReminderPolicy {
    static final int DAILY_CAP = 3;
    static final long WINDOW = TimeUnit.MINUTES.toMillis(90);
    final long gap;
    private final String window;
    private final ZoneId zone;
    private final LocalDate skipped;

    ReminderPolicy(String window, String frequency, long skipAt, ZoneId zone) {
        this.window = window;
        this.zone = zone;
        skipped = skipAt > 0 ? day(skipAt) : null;
        boolean valid = "natural".equals(window) || "weekday".equals(window) || "weekend".equals(window) || "friday".equals(window);
        int hours = "low".equals(frequency) ? 72 : "high".equals(frequency) ? 24
            : "on".equals(frequency) ? 3 : "medium".equals(frequency) || frequency == null || frequency.isEmpty() ? 36 : 0;
        gap = valid ? TimeUnit.HOURS.toMillis(hours) : 0;
    }

    boolean active() { return gap > 0; }
    private LocalDate day(long at) { return Instant.ofEpochMilli(at).atZone(zone).toLocalDate(); }

    static boolean migratedEnabled(String window,String frequency) {
        boolean allowed="weekday".equals(window)||"weekend".equals(window)||"friday".equals(window)||"natural".equals(window);
        return allowed && ("on".equals(frequency)||"low".equals(frequency)||"medium".equals(frequency)||"high".equals(frequency));
    }
    static long budgetEarliest(int today,long now,ZoneId zone) {
        return today<DAILY_CAP?0:Instant.ofEpochMilli(now).atZone(zone).toLocalDate().plusDays(1).atStartOfDay(zone).toInstant().toEpochMilli();
    }
    private boolean daytime(long at) {
        int hour=Instant.ofEpochMilli(at).atZone(zone).getHour();
        return hour>=10 && hour<21 && !day(at).equals(skipped);
    }
    private long naturalOpportunity(long base) {
        java.util.concurrent.ThreadLocalRandom rng=java.util.concurrent.ThreadLocalRandom.current();
        long at=base+TimeUnit.MINUTES.toMillis(rng.nextLong(15,121));
        if(daytime(at))return at;
        java.time.ZonedDateTime local=Instant.ofEpochMilli(at).atZone(zone);
        LocalDate date=local.toLocalDate();
        if(local.getHour()>=21||date.equals(skipped)) date=date.plusDays(1);
        return date.atTime(10,0).plusMinutes(rng.nextLong(1,181)).atZone(zone).toInstant().toEpochMilli();
    }
    private long start(LocalDate date) {
        if (!active() || date.equals(skipped)) return -1;
        DayOfWeek weekday = date.getDayOfWeek();
        boolean weekend = weekday.getValue() >= 6;
        if ("weekend".equals(window) ? !weekend : "friday".equals(window) ? weekday != DayOfWeek.FRIDAY : weekend)
            return -1;
        return date.atTime(weekend ? 15 : 18, 30).atZone(zone).toInstant().toEpochMilli();
    }

    /** Never plan a burst on setup. A delayed prior post may shift the next slot inside
     * its original 90-minute window, never extend the end of that window. */
    long[] slots(long from, long lastPost) {
        if (!active()) return new long[0];
        long earliest = lastPost > 0 ? lastPost + gap : 0;
        if ("natural".equals(window)) return new long[]{naturalOpportunity(Math.max(from,earliest))};
        LocalDate first = day(Math.max(from, earliest));
        long[] result = new long[3];
        int count = 0;
        for (int i = 0; i < 24 && count < result.length; i++) {
            long anchor = start(first.plusDays(i));
            if (anchor < 0) continue;
            long time = Math.max(anchor, earliest);
            if (time >= from && time <= anchor + WINDOW) result[count++] = time;
        }
        return Arrays.copyOf(result, count);
    }

    boolean allowed(long at, long now, long lastPost) {
        if (!active() || at <= 0 || (lastPost > 0 && at < lastPost + gap)) return false;
        if ("natural".equals(window)) return daytime(at) && (now<at || now-at<=WINDOW && daytime(now));
        long anchor = start(day(at));
        return anchor > 0 && at >= anchor && Math.max(at, now) <= anchor + WINDOW;
    }

    static final long WEEK = TimeUnit.DAYS.toMillis(7);
    static final long DEFER = TimeUnit.HOURS.toMillis(72);

    // A future timestamp after a backwards clock change still counts.
    static boolean recent(long at, long now) { return at > 0 && at > now - WEEK; }

    static long deferUntil(long older, long newest, long now) {
        return recent(older, now) && recent(newest, now) && older < newest && newest + DEFER > now
            ? newest + DEFER : 0;
    }

    static String normalized(String text) {
        return java.text.Normalizer.normalize(text, java.text.Normalizer.Form.NFKC)
            .toLowerCase(java.util.Locale.ROOT).replaceAll("[\\p{Z}\\p{P}\\s]+", "");
    }

    static final int LETTER_LIMIT = 12;
    static final String OPEN_LETTERS = "com.sakuratreat.app.OPEN_LETTERS";
    static final String OPEN_TEST = "com.sakuratreat.app.OPEN_TEST";

    static final String OPEN_XING = "com.sakuratreat.app.OPEN_XING";
    static String arrival(String action) { return OPEN_XING.equals(action) ? "xing-arrival" : OPEN_LETTERS.equals(action) ? "letters" : "home"; }

    static boolean inboxEligible(boolean sample, boolean accepted) { return !sample && accepted; }

    static boolean sameIdea(String left, String right) {
        String key = normalized(left);
        return !key.isEmpty() && key.equals(normalized(right));
    }

    static boolean current(long eventTime, long scheduledTime, long expectedRevision, long revision) {
        return eventTime > 0 && eventTime == scheduledTime && expectedRevision == revision;
    }
}
