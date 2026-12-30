package com.heads.whoopscout;

import org.json.JSONObject;

/** Category ids and default-on preference parsing. Pure Java so unit tests can cover it. */
public final class PushCats {
    public static final String[] IDS = {
        "raid", "friends", "trades", "gifts", "daily", "giftcard", "battles"
    };

    private PushCats() {}

    public static boolean known(String id) {
        if (id == null) return false;
        for (String k : IDS) if (k.equals(id)) return true;
        return false;
    }

    /** Missing or unknown keys stay on. Only an explicit false turns a category off. */
    public static boolean enabled(JSONObject prefs, String id) {
        if (!known(id)) return false;
        if (prefs == null || !prefs.has(id)) return true;
        return prefs.optBoolean(id, true);
    }

    public static JSONObject normalize(JSONObject raw) {
        JSONObject out = new JSONObject();
        try {
            for (String id : IDS) out.put(id, enabled(raw, id));
        } catch (Exception ignored) { }
        return out;
    }

    public static String channelId(String cat) {
        return "ws_" + (known(cat) ? cat : "daily");
    }

    public static String channelName(String cat) {
        if ("raid".equals(cat)) return "Raid Boss Ready";
        if ("friends".equals(cat)) return "Friend Requests";
        if ("trades".equals(cat)) return "Trade Requests";
        if ("gifts".equals(cat)) {
            // After the December Christmas window, daily friend presents are care packages.
            boolean december = java.util.Calendar.getInstance().get(java.util.Calendar.MONTH) == java.util.Calendar.DECEMBER;
            return december ? "Gifts / Presents" : "Gifts / Care Packages";
        }
        if ("daily".equals(cat)) return "Daily Reset";
        if ("giftcard".equals(cat)) return "GoodBang Order Ready";
        if ("battles".equals(cat)) return "Friend Battles";
        return "Whoop Scout";
    }

    public static int notifyId(String cat) {
        if ("raid".equals(cat)) return 7101;
        if ("friends".equals(cat)) return 7102;
        if ("trades".equals(cat)) return 7103;
        if ("gifts".equals(cat)) return 7104;
        if ("daily".equals(cat)) return 7105;
        if ("giftcard".equals(cat)) return 7106;
        if ("battles".equals(cat)) return 7107;
        return 7100;
    }

    public static int alarmReq(String cat) {
        if ("raid".equals(cat)) return 8101;
        if ("daily".equals(cat)) return 8102;
        if ("giftcard".equals(cat)) return 8103;
        return 8100;
    }
}
