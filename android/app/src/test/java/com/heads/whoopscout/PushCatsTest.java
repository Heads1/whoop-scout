package com.heads.whoopscout;

import org.json.JSONObject;
import org.junit.Test;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

public class PushCatsTest {
    @Test
    public void missingPrefsDefaultOn() {
        assertTrue(PushCats.enabled(null, "raid"));
        assertTrue(PushCats.enabled(new JSONObject(), "friends"));
    }

    @Test
    public void explicitFalseTurnsCategoryOff() throws Exception {
        JSONObject raw = new JSONObject().put("trades", false).put("gifts", true);
        JSONObject n = PushCats.normalize(raw);
        assertFalse(PushCats.enabled(n, "trades"));
        assertTrue(PushCats.enabled(n, "gifts"));
        assertTrue(PushCats.enabled(n, "raid"));
        assertEquals(7, PushCats.IDS.length);
    }

    @Test
    public void unknownCategoryIsOff() {
        assertFalse(PushCats.enabled(null, "spam"));
        assertFalse(PushCats.known("spam"));
    }
}
