import AppKit

@MainActor
final class AppDelegate: NSObject, NSApplicationDelegate {
    private var appActivationObserver: Any?
    private var globalEventMonitor: Any?
    private var localEventMonitor: Any?
    
    // Known video conferencing and presentation bundle IDs
    private nonisolated static let videoCallBundleIDs: Set<String> = [
        "us.zoom.xos",
        "com.microsoft.teams",
        "com.microsoft.teams2",
        "com.apple.FaceTime",
        "com.cisco.webexmeetingsapp",
        "com.discord",
        "com.hnc.Discord",
        "com.apple.iWork.Keynote"
    ]
    
    func applicationDidFinishLaunching(_ notification: Notification) {
        // Initialize overlays
        _ = BlurOverlayController.shared
        
        // Initialize menu bar item
        _ = MenuBarController.shared
        
        // Start motion/camera tracking only if protection is enabled
        if AppModel.shared.isEnabled {
            if AppModel.shared.trackingSource == .camera {
                CameraTracker.shared.startTracking()
            } else {
                MotionTracker.shared.startTracking()
            }
        }
        
        // Monitor frontmost app changes to auto-pause during video calls & presentations
        setupAppSwitchMonitoring()
        
        // Setup global & local hotkey (Option + Shift + P / S)
        setupGlobalHotkey()
        
        print("[Glance] Started successfully.")
    }
    
    private func setupAppSwitchMonitoring() {
        let callBundleIDs = Self.videoCallBundleIDs
        if let frontmost = NSWorkspace.shared.frontmostApplication,
           let bundleID = frontmost.bundleIdentifier {
            AppModel.shared.setVideoAppFrontmost(callBundleIDs.contains(bundleID))
        }
        appActivationObserver = NSWorkspace.shared.notificationCenter.addObserver(
            forName: NSWorkspace.didActivateApplicationNotification,
            object: nil,
            queue: .main
        ) { notif in
            if let app = notif.userInfo?[NSWorkspace.applicationUserInfoKey] as? NSRunningApplication,
               let bundleID = app.bundleIdentifier {
                let isVideoApp = callBundleIDs.contains(bundleID)
                let appName = app.localizedName ?? bundleID
                Task { @MainActor in
                    AppModel.shared.setVideoAppFrontmost(isVideoApp)
                    if isVideoApp {
                        print("[Glance] Video call app frontmost (\(appName)). Auto-pausing Glance.")
                    }
                }
            }
        }
    }
    
    nonisolated static func matchesHotkeyAction(modifiers: NSEvent.ModifierFlags, keyCode: UInt16) -> UInt16? {
        let activeModifiers = modifiers.intersection([.command, .control, .option, .shift])
        guard activeModifiers == [.option, .shift] else { return nil }
        if keyCode == 35 || keyCode == 1 {
            return keyCode
        }
        return nil
    }

    private nonisolated static func matchesHotkeyAction(_ event: NSEvent) -> UInt16? {
        matchesHotkeyAction(modifiers: event.modifierFlags, keyCode: event.keyCode)
    }

    private func triggerHotkey(keyCode: UInt16) {
        if keyCode == 35 {
            AppModel.shared.isEnabled.toggle()
            print("[Glance] Toggled protection via hotkey: \(AppModel.shared.isEnabled)")
        } else if keyCode == 1 {
            AppModel.shared.toggleShareMode()
            print("[Glance] Share mode toggled: \(AppModel.shared.isSharing)")
        }
    }

    private func setupGlobalHotkey() {
        // Global monitor for Option + Shift + P (KeyCode 35 = 'P') and S (KeyCode 1 = 'S')
        globalEventMonitor = NSEvent.addGlobalMonitorForEvents(matching: .keyDown) { [weak self] event in
            guard let keyCode = Self.matchesHotkeyAction(event) else { return }
            Task { @MainActor in
                self?.triggerHotkey(keyCode: keyCode)
            }
        }
        localEventMonitor = NSEvent.addLocalMonitorForEvents(matching: .keyDown) { [weak self] event in
            guard let keyCode = Self.matchesHotkeyAction(event) else { return event }
            MainActor.assumeIsolated {
                self?.triggerHotkey(keyCode: keyCode)
            }
            return nil
        }
    }
    
    func applicationWillTerminate(_ notification: Notification) {
        CameraTracker.shared.stopTracking()
        MotionTracker.shared.stopTracking()
        if let observer = appActivationObserver {
            NSWorkspace.shared.notificationCenter.removeObserver(observer)
        }
        if let monitor = globalEventMonitor {
            NSEvent.removeMonitor(monitor)
        }
        if let monitor = localEventMonitor {
            NSEvent.removeMonitor(monitor)
        }
    }
}
