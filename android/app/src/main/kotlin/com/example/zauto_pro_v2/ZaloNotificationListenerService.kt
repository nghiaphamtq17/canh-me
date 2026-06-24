package com.example.zauto_pro_v2

import android.app.Notification
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification

class ZaloNotificationListenerService : NotificationListenerService() {
    private val mainHandler = Handler(Looper.getMainLooper())

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        if (sbn == null) return
        if (!sbn.packageName.startsWith("com.zing.zalo")) return

        val notification = sbn.notification ?: return
        val extras = notification.extras ?: Bundle.EMPTY

        val title = extractText(extras, Notification.EXTRA_TITLE)
        val text = extractText(extras, Notification.EXTRA_BIG_TEXT)
            ?: extractText(extras, Notification.EXTRA_TEXT)
        val conversationTitle = extractText(extras, Notification.EXTRA_CONVERSATION_TITLE)
        val subText = extractText(extras, Notification.EXTRA_SUB_TEXT)
        val summaryText = extractText(extras, Notification.EXTRA_SUMMARY_TEXT)

        if (text.isNullOrBlank()) return

        val payload = hashMapOf<String, Any?>(
            "packageName" to sbn.packageName,
            "notificationKey" to sbn.key,
            "title" to title,
            "text" to text,
            "conversationTitle" to conversationTitle,
            "subText" to subText,
            "summaryText" to summaryText,
            "postTime" to sbn.postTime,
            "isClearable" to sbn.isClearable,
        )

        mainHandler.post {
            ZaloNotificationStreamHandler.emit(payload)
        }
    }

    private fun extractText(extras: Bundle, key: String): String? {
        val value = extras.getCharSequence(key)?.toString()?.trim()
        return value?.takeIf { it.isNotEmpty() }
    }
}
