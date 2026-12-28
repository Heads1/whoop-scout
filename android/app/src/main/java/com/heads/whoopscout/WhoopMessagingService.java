package com.heads.whoopscout;

import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

/** Receives FCM pushes for social events while the app is closed. */
public class WhoopMessagingService extends FirebaseMessagingService {
    @Override
    public void onNewToken(String token) {
        PushNotify.init(this);
        PushNotify.onNewToken(getApplicationContext(), token);
    }

    @Override
    public void onMessageReceived(RemoteMessage message) {
        PushNotify.init(this);
        String title = null, body = null;
        if (message.getNotification() != null) {
            title = message.getNotification().getTitle();
            body = message.getNotification().getBody();
        }
        PushNotify.handleRemote(getApplicationContext(), message.getData(), title, body);
    }
}
