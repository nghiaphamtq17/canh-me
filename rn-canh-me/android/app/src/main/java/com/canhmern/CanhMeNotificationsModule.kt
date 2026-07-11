package com.canhmern

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.os.Build
import androidx.core.app.ActivityCompat
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.facebook.react.modules.core.PermissionAwareActivity
import com.facebook.react.modules.core.PermissionListener

class CanhMeNotificationsModule(
  private val reactContext: ReactApplicationContext,
) : ReactContextBaseJavaModule(reactContext) {
  private var permissionPromise: Promise? = null

  override fun getName(): String = "CanhMeNotifications"

  @ReactMethod
  fun requestPermission(promise: Promise) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
      promise.resolve(true)
      return
    }

    if (
      ContextCompat.checkSelfPermission(
        reactContext,
        Manifest.permission.POST_NOTIFICATIONS,
      ) == PackageManager.PERMISSION_GRANTED
    ) {
      promise.resolve(true)
      return
    }

    val activity = getCurrentActivity()
    if (activity !is PermissionAwareActivity) {
      promise.resolve(false)
      return
    }

    permissionPromise?.resolve(false)
    permissionPromise = promise
    activity.requestPermissions(
      arrayOf(Manifest.permission.POST_NOTIFICATIONS),
      NOTIFICATION_PERMISSION_REQUEST,
      PermissionListener { requestCode, _, grantResults ->
        if (requestCode != NOTIFICATION_PERMISSION_REQUEST) return@PermissionListener false
        val granted = grantResults.firstOrNull() == PackageManager.PERMISSION_GRANTED
        permissionPromise?.resolve(granted)
        permissionPromise = null
        true
      },
    )
  }

  @ReactMethod
  fun show(
    title: String,
    body: String,
    sound: Boolean,
    delay: Int,
    soundType: String,
    soundName: String,
    promise: Promise,
  ) {
    showNotification(title, body, sound, null, null, soundType, promise)
  }

  @ReactMethod
  fun showRide(
    title: String,
    body: String,
    sound: Boolean,
    delay: Int,
    messageId: String,
    conversationId: String,
    soundType: String,
    soundName: String,
    promise: Promise,
  ) {
    showNotification(title, body, sound, messageId, conversationId, soundType, promise)
  }

  @ReactMethod
  fun speak(text: String, rate: Double, promise: Promise) {
    promise.resolve(false)
  }

  @ReactMethod
  fun setString(key: String, value: String, promise: Promise) {
    prefs().edit().putString(key, value).apply()
    promise.resolve(true)
  }

  @ReactMethod
  fun getString(key: String, promise: Promise) {
    promise.resolve(prefs().getString(key, null))
  }

  @ReactMethod
  fun remove(key: String, promise: Promise) {
    prefs().edit().remove(key).apply()
    promise.resolve(true)
  }

  @ReactMethod
  fun pickNotificationSound(promise: Promise) {
    promise.reject("UNSUPPORTED", "Android chưa hỗ trợ chọn file âm báo riêng.")
  }

  fun emitNotificationAction(action: String, messageId: String?) {
    val payload = Arguments.createMap().apply {
      putString("action", action)
      if (messageId != null) putString("messageId", messageId)
    }
    reactContext
      .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
      .emit("notificationAction", payload)
  }

  private fun showNotification(
    title: String,
    body: String,
    sound: Boolean,
    messageId: String?,
    conversationId: String?,
    soundType: String,
    promise: Promise,
  ) {
    if (
      Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
      ActivityCompat.checkSelfPermission(
        reactContext,
        Manifest.permission.POST_NOTIFICATIONS,
      ) != PackageManager.PERMISSION_GRANTED
    ) {
      promise.resolve(false)
      return
    }

    ensureChannel()

    val intent = Intent(reactContext, MainActivity::class.java).apply {
      flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
      putExtra(EXTRA_NOTIFICATION_ACTION, "open")
      if (messageId != null) putExtra(EXTRA_MESSAGE_ID, messageId)
      if (conversationId != null) putExtra(EXTRA_CONVERSATION_ID, conversationId)
    }
    val pendingIntent = PendingIntent.getActivity(
      reactContext,
      (messageId ?: body).hashCode(),
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or immutableFlag(),
    )

    val builder = NotificationCompat.Builder(reactContext, CHANNEL_RIDES)
      .setSmallIcon(android.R.drawable.ic_dialog_info)
      .setContentTitle(title.ifBlank { "Zalo Nhanh" })
      .setContentText(body)
      .setStyle(NotificationCompat.BigTextStyle().bigText(body))
      .setContentIntent(pendingIntent)
      .setAutoCancel(true)
      .setPriority(NotificationCompat.PRIORITY_HIGH)
      .setCategory(NotificationCompat.CATEGORY_MESSAGE)

    if (sound && soundType != "silent") {
      builder.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION))
    } else {
      builder.setSilent(true)
    }

    NotificationManagerCompat.from(reactContext).notify(
      (messageId ?: "${title}:${body}:${System.currentTimeMillis()}").hashCode(),
      builder.build(),
    )
    promise.resolve(true)
  }

  private fun ensureChannel() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return

    val manager =
      reactContext.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (manager.getNotificationChannel(CHANNEL_RIDES) != null) return

    val channel = NotificationChannel(
      CHANNEL_RIDES,
      "Zalo Nhanh",
      NotificationManager.IMPORTANCE_HIGH,
    ).apply {
      description = "Thông báo tin mới từ Zalo Nhanh"
      enableVibration(true)
      val soundUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
      val attrs = AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_NOTIFICATION)
        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
        .build()
      setSound(soundUri, attrs)
    }
    manager.createNotificationChannel(channel)
  }

  private fun prefs() =
    reactContext.getSharedPreferences("canh_me", Context.MODE_PRIVATE)

  private fun immutableFlag(): Int =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE else 0

  companion object {
    private const val CHANNEL_RIDES = "canh_me_rides"
    private const val NOTIFICATION_PERMISSION_REQUEST = 4105
    private const val EXTRA_NOTIFICATION_ACTION = "canh_me.notification_action"
    private const val EXTRA_MESSAGE_ID = "canh_me.message_id"
    private const val EXTRA_CONVERSATION_ID = "canh_me.conversation_id"

    private var instance: CanhMeNotificationsModule? = null

    fun setInstance(module: CanhMeNotificationsModule) {
      instance = module
    }

    fun handleIntent(intent: Intent?) {
      val action = intent?.getStringExtra(EXTRA_NOTIFICATION_ACTION) ?: return
      instance?.emitNotificationAction(action, intent.getStringExtra(EXTRA_MESSAGE_ID))
    }
  }

  init {
    setInstance(this)
  }
}
