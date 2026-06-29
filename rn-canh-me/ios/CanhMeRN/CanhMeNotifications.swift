import Foundation
import AVFoundation
import React
import UIKit
import UserNotifications
import UniformTypeIdentifiers

@objc(CanhMeNotifications)
class CanhMeNotifications: RCTEventEmitter, UIDocumentPickerDelegate {
  private let speechSynthesizer = AVSpeechSynthesizer()
  private var soundPickerResolve: RCTPromiseResolveBlock?
  private var soundPickerReject: RCTPromiseRejectBlock?
  private static let categoryIdentifier = "CANH_ME_RIDE_ACTIONS"
  private static let acceptActionIdentifier = "CANH_ME_ACCEPT_RIDE"
  private static let skipActionIdentifier = "CANH_ME_SKIP_RIDE"

  override init() {
    super.init()
    Self.configureRideActions()
    NotificationCenter.default.addObserver(
      self,
      selector: #selector(handleNotificationAction(_:)),
      name: .canhMeNotificationAction,
      object: nil
    )
  }

  deinit {
    NotificationCenter.default.removeObserver(self)
  }

  @objc
  override static func requiresMainQueueSetup() -> Bool {
    return false
  }

  override func supportedEvents() -> [String]! {
    return ["notificationAction"]
  }

  @objc(pickNotificationSound:rejecter:)
  func pickNotificationSound(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    DispatchQueue.main.async {
      guard self.soundPickerResolve == nil else {
        reject("sound_picker_busy", "Đang mở trình chọn âm thanh.", nil)
        return
      }
      guard let presenter = Self.topViewController() else {
        reject("sound_picker_no_presenter", "Không tìm thấy màn hình để mở trình chọn file.", nil)
        return
      }

      self.soundPickerResolve = resolve
      self.soundPickerReject = reject
      let picker = UIDocumentPickerViewController(
        forOpeningContentTypes: [.audio],
        asCopy: true
      )
      picker.delegate = self
      picker.allowsMultipleSelection = false
      presenter.present(picker, animated: true)
    }
  }

  func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
    soundPickerReject?("sound_picker_cancelled", "Đã hủy chọn âm thanh.", nil)
    soundPickerResolve = nil
    soundPickerReject = nil
  }

  func documentPicker(
    _ controller: UIDocumentPickerViewController,
    didPickDocumentsAt urls: [URL]
  ) {
    guard let sourceURL = urls.first else {
      soundPickerReject?("sound_picker_empty", "Không nhận được file âm thanh.", nil)
      soundPickerResolve = nil
      soundPickerReject = nil
      return
    }

    do {
      let fileName = try Self.copySoundToLibrary(sourceURL)
      soundPickerResolve?([
        "fileName": fileName,
        "label": sourceURL.deletingPathExtension().lastPathComponent,
      ])
    } catch {
      soundPickerReject?("sound_picker_copy_failed", error.localizedDescription, error)
    }
    soundPickerResolve = nil
    soundPickerReject = nil
  }

  static func configureRideActions() {
    let accept = UNNotificationAction(
      identifier: acceptActionIdentifier,
      title: "Nhận cuốc",
      options: [.foreground]
    )
    let skip = UNNotificationAction(
      identifier: skipActionIdentifier,
      title: "Bỏ qua",
      options: []
    )
    let category = UNNotificationCategory(
      identifier: categoryIdentifier,
      actions: [accept, skip],
      intentIdentifiers: [],
      options: []
    )
    UNUserNotificationCenter.current().setNotificationCategories([category])
  }

  private static func topViewController(
    base: UIViewController? = UIApplication.shared.connectedScenes
      .compactMap { $0 as? UIWindowScene }
      .flatMap { $0.windows }
      .first { $0.isKeyWindow }?
      .rootViewController
  ) -> UIViewController? {
    if let navigation = base as? UINavigationController {
      return topViewController(base: navigation.visibleViewController)
    }
    if let tab = base as? UITabBarController {
      return topViewController(base: tab.selectedViewController)
    }
    if let presented = base?.presentedViewController {
      return topViewController(base: presented)
    }
    return base
  }

  private static func copySoundToLibrary(_ sourceURL: URL) throws -> String {
    let hasAccess = sourceURL.startAccessingSecurityScopedResource()
    defer {
      if hasAccess {
        sourceURL.stopAccessingSecurityScopedResource()
      }
    }

    let fileManager = FileManager.default
    let libraryURL = try fileManager.url(
      for: .libraryDirectory,
      in: .userDomainMask,
      appropriateFor: nil,
      create: true
    )
    let soundsURL = libraryURL.appendingPathComponent("Sounds", isDirectory: true)
    if !fileManager.fileExists(atPath: soundsURL.path) {
      try fileManager.createDirectory(
        at: soundsURL,
        withIntermediateDirectories: true
      )
    }

    let allowedExtensions = ["caf", "aiff", "aif", "wav"]
    let ext = sourceURL.pathExtension.lowercased()
    guard allowedExtensions.contains(ext) else {
      throw NSError(
        domain: "CanhMeNotifications",
        code: 400,
        userInfo: [
          NSLocalizedDescriptionKey:
            "iOS chỉ hỗ trợ âm notification dạng .caf, .aiff hoặc .wav."
        ]
      )
    }

    let safeBaseName = sourceURL
      .deletingPathExtension()
      .lastPathComponent
      .components(separatedBy: CharacterSet.alphanumerics.inverted)
      .filter { !$0.isEmpty }
      .joined(separator: "-")
      .prefix(32)
    let baseName = safeBaseName.isEmpty ? "custom" : String(safeBaseName)
    let fileName = "canh-me-\(baseName)-\(Int(Date().timeIntervalSince1970)).\(ext)"
    let destinationURL = soundsURL.appendingPathComponent(fileName)
    if fileManager.fileExists(atPath: destinationURL.path) {
      try fileManager.removeItem(at: destinationURL)
    }
    try fileManager.copyItem(at: sourceURL, to: destinationURL)
    return fileName
  }

  @objc
  private func handleNotificationAction(_ notification: Notification) {
    guard let payload = notification.userInfo as? [String: Any] else { return }
    sendEvent(withName: "notificationAction", body: payload)
  }

  @objc(requestPermission:rejecter:)
  func requestPermission(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    UNUserNotificationCenter.current().requestAuthorization(
      options: [.alert, .sound, .badge]
    ) { granted, error in
      if let error = error {
        reject("notification_permission_failed", error.localizedDescription, error)
        return
      }
      resolve(granted)
    }
  }

  @objc(show:body:sound:delay:soundType:soundName:resolver:rejecter:)
  func show(
    _ title: String,
    body: String,
    sound: Bool,
    delay: NSNumber,
    soundType: String,
    soundName: String,
    resolver resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    let center = UNUserNotificationCenter.current()
    let content = UNMutableNotificationContent()
    content.title = title
    content.body = body
    Self.applyNotificationSound(
      to: content,
      enabled: sound,
      soundType: soundType,
      soundName: soundName
    )
    if let attachment = Self.makeLogoAttachment() {
      content.attachments = [attachment]
    }

    let seconds = max(1, delay.doubleValue)
    let trigger = UNTimeIntervalNotificationTrigger(timeInterval: seconds, repeats: false)
    let request = UNNotificationRequest(
      identifier: "canh-me-\(UUID().uuidString)",
      content: content,
      trigger: trigger
    )

    center.add(request) { error in
      if let error = error {
        reject("notification_show_failed", error.localizedDescription, error)
        return
      }
      resolve(true)
    }
  }

  private static func makeLogoAttachment() -> UNNotificationAttachment? {
    let fileManager = FileManager.default
    guard let cacheDir = fileManager.urls(
      for: .cachesDirectory,
      in: .userDomainMask
    ).first else {
      return nil
    }
    let logoURL = cacheDir.appendingPathComponent("zcanh-notification-logo.png")
    if !fileManager.fileExists(atPath: logoURL.path) {
      let size = CGSize(width: 512, height: 512)
      let renderer = UIGraphicsImageRenderer(size: size)
      let image = renderer.image { context in
        let scale = size.width / 200
        let rect = CGRect(origin: .zero, size: size)
        UIColor(red: 0, green: 82 / 255, blue: 1, alpha: 1).setFill()
        UIBezierPath(roundedRect: rect, cornerRadius: 48 * scale).fill()

        let overlay = UIBezierPath()
        overlay.move(to: CGPoint(x: 60 * scale, y: 60 * scale))
        overlay.addLine(to: CGPoint(x: 140 * scale, y: 60 * scale))
        overlay.addLine(to: CGPoint(x: 100 * scale, y: 100 * scale))
        overlay.addLine(to: CGPoint(x: 140 * scale, y: 100 * scale))
        overlay.addLine(to: CGPoint(x: 60 * scale, y: 140 * scale))
        overlay.addLine(to: CGPoint(x: 100 * scale, y: 100 * scale))
        overlay.addLine(to: CGPoint(x: 60 * scale, y: 100 * scale))
        overlay.addLine(to: CGPoint(x: 100 * scale, y: 60 * scale))
        overlay.close()
        UIColor.white.withAlphaComponent(0.1).setFill()
        overlay.fill()

        let bolt = UIBezierPath()
        bolt.move(to: CGPoint(x: 65 * scale, y: 65 * scale))
        bolt.addLine(to: CGPoint(x: 135 * scale, y: 65 * scale))
        bolt.addLine(to: CGPoint(x: 85 * scale, y: 115 * scale))
        bolt.addLine(to: CGPoint(x: 135 * scale, y: 115 * scale))
        bolt.addLine(to: CGPoint(x: 65 * scale, y: 135 * scale))
        bolt.addLine(to: CGPoint(x: 115 * scale, y: 85 * scale))
        bolt.addLine(to: CGPoint(x: 65 * scale, y: 85 * scale))
        bolt.close()
        UIColor.white.setFill()
        bolt.fill()
        UIColor.white.setStroke()
        bolt.lineWidth = 4 * scale
        bolt.lineJoinStyle = .round
        bolt.stroke()

        let circleRect = CGRect(
          x: 30 * scale,
          y: 30 * scale,
          width: 140 * scale,
          height: 140 * scale
        )
        let circle = UIBezierPath(ovalIn: circleRect)
        UIColor.white.withAlphaComponent(0.3).setStroke()
        circle.lineWidth = 2 * scale
        circle.setLineDash([8 * scale, 8 * scale], count: 2, phase: 0)
        circle.stroke()

        context.cgContext.setBlendMode(.normal)
      }
      guard let data = image.pngData() else { return nil }
      try? data.write(to: logoURL, options: .atomic)
    }
    return try? UNNotificationAttachment(
      identifier: "zcanh-logo",
      url: logoURL,
      options: nil
    )
  }

  private static func applyNotificationSound(
    to content: UNMutableNotificationContent,
    enabled: Bool,
    soundType: String,
    soundName: String
  ) {
    guard enabled, soundType != "silent" else { return }

    if soundType == "beep" || soundType == "default" {
      content.sound = UNNotificationSound(
        named: UNNotificationSoundName("canh-me-beep.caf")
      )
      return
    }

    if soundType == "custom" {
      let trimmedName = soundName.trimmingCharacters(in: .whitespacesAndNewlines)
      if !trimmedName.isEmpty {
        content.sound = UNNotificationSound(
          named: UNNotificationSoundName(trimmedName)
        )
        return
      }
    }

    content.sound = UNNotificationSound(
      named: UNNotificationSoundName("canh-me-beep.caf")
    )
  }

  @objc(showRide:body:sound:delay:messageId:conversationId:soundType:soundName:resolver:rejecter:)
  func showRide(
    _ title: String,
    body: String,
    sound: Bool,
    delay: NSNumber,
    messageId: String,
    conversationId: String,
    soundType: String,
    soundName: String,
    resolver resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    let center = UNUserNotificationCenter.current()
    let content = UNMutableNotificationContent()
    content.title = title
    content.body = body
    content.categoryIdentifier = Self.categoryIdentifier
    content.userInfo = [
      "messageId": messageId,
      "conversationId": conversationId,
    ]
    Self.applyNotificationSound(
      to: content,
      enabled: sound,
      soundType: soundType,
      soundName: soundName
    )
    if let attachment = Self.makeLogoAttachment() {
      content.attachments = [attachment]
    }

    let seconds = max(1, delay.doubleValue)
    let trigger = UNTimeIntervalNotificationTrigger(timeInterval: seconds, repeats: false)
    let request = UNNotificationRequest(
      identifier: "canh-me-ride-\(messageId)",
      content: content,
      trigger: trigger
    )

    center.add(request) { error in
      if let error = error {
        reject("notification_show_failed", error.localizedDescription, error)
        return
      }
      resolve(true)
    }
  }

  @objc(speak:rate:resolver:rejecter:)
  func speak(
    _ text: String,
    rate: NSNumber,
    resolver resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    let trimmedText = text.trimmingCharacters(in: .whitespacesAndNewlines)
    if trimmedText.isEmpty {
      resolve(false)
      return
    }

    let utterance = AVSpeechUtterance(string: trimmedText)
    utterance.voice = AVSpeechSynthesisVoice(language: "vi-VN")
    let multiplier = max(0.5, min(2.0, rate.floatValue))
    utterance.rate = AVSpeechUtteranceDefaultSpeechRate * multiplier

    DispatchQueue.main.async {
      if self.speechSynthesizer.isSpeaking {
        self.speechSynthesizer.stopSpeaking(at: .immediate)
      }
      self.speechSynthesizer.speak(utterance)
      resolve(true)
    }
  }

  @objc(setString:value:resolver:rejecter:)
  func setString(
    _ key: String,
    value: String,
    resolver resolve: RCTPromiseResolveBlock,
    rejecter reject: RCTPromiseRejectBlock
  ) {
    UserDefaults.standard.set(value, forKey: key)
    resolve(true)
  }

  @objc(getString:resolver:rejecter:)
  func getString(
    _ key: String,
    resolver resolve: RCTPromiseResolveBlock,
    rejecter reject: RCTPromiseRejectBlock
  ) {
    resolve(UserDefaults.standard.string(forKey: key))
  }

  @objc(remove:resolver:rejecter:)
  func remove(
    _ key: String,
    resolver resolve: RCTPromiseResolveBlock,
    rejecter reject: RCTPromiseRejectBlock
  ) {
    UserDefaults.standard.removeObject(forKey: key)
    resolve(true)
  }
}

extension Notification.Name {
  static let canhMeNotificationAction = Notification.Name("CanhMeNotificationAction")
}

extension CanhMeNotifications {
  static func actionPayload(
    from response: UNNotificationResponse
  ) -> [String: Any]? {
    let action: String
    switch response.actionIdentifier {
    case acceptActionIdentifier:
      action = "accept"
    case skipActionIdentifier:
      action = "skip"
    default:
      return nil
    }

    var payload = [String: Any]()
    for (key, value) in response.notification.request.content.userInfo {
      if let key = key as? String {
        payload[key] = value
      }
    }
    payload["action"] = action
    return payload
  }
}
