package com.example.zauto_pro_v2

import io.flutter.plugin.common.EventChannel

object ZaloNotificationStreamHandler : EventChannel.StreamHandler {
    private var eventSink: EventChannel.EventSink? = null

    override fun onListen(arguments: Any?, events: EventChannel.EventSink?) {
        eventSink = events
    }

    override fun onCancel(arguments: Any?) {
        eventSink = null
    }

    fun emit(payload: Map<String, Any?>) {
        eventSink?.success(payload)
    }
}
