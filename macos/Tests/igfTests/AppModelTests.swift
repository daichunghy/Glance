import AppKit
import Foundation
import Testing
@testable import igf

@Test @MainActor func darkCameraFrameClearsProtectionAndMarksCovered() {
    let model = AppModel.shared
    let prevEnabled = model.isEnabled
    let prevCall = model.isVideoCallActive
    let prevPopover = model.isPopoverOpen
    defer {
        model.isVideoCallActive = prevCall
        model.isPopoverOpen = prevPopover
        model.isEnabled = prevEnabled
        model.clearProtection()
        model.isCameraCoveredOrDark = false
    }

    model.isEnabled = true
    model.isVideoCallActive = false
    model.isPopoverOpen = false
    model.shareUntil = nil

    model.processFaceState(angleDegrees: 30.0, isPresent: true)
    #expect(model.isLookingAway)
    #expect(model.activeSide != .none)

    model.handleDarkCameraFrame()
    #expect(model.isCameraCoveredOrDark)
    #expect(!model.isLookingAway)
    #expect(!model.isAwayFromDesk)
    #expect(model.activeSide == .none)
}

@Test @MainActor func shareModeTemporarilySuspendsBlurAndCanToggleOff() {
    let model = AppModel.shared
    let prevEnabled = model.isEnabled
    defer {
        model.cancelShareMode()
        model.isEnabled = prevEnabled
        model.clearProtection()
    }

    model.isEnabled = true
    model.isVideoCallActive = false
    model.isPopoverOpen = false

    model.processFaceState(angleDegrees: nil, isPresent: false)
    #expect(model.activeSide == .full)

    model.toggleShareMode()
    #expect(model.isSharing)
    #expect(model.activeSide == .none)

    model.processFaceState(angleDegrees: 32.0, isPresent: true)
    #expect(model.activeSide == .none)

    model.toggleShareMode()
    #expect(!model.isSharing)
    model.processFaceState(angleDegrees: 32.0, isPresent: true)
    #expect(model.activeSide != .none)
}

@Test @MainActor func videoAppAndCameraInterruptionAreTrackedIndependently() {
    let model = AppModel.shared
    let prevEnabled = model.isEnabled
    defer {
        model.isVideoCallActive = false
        model.isEnabled = prevEnabled
        model.clearProtection()
    }

    model.isEnabled = true
    model.isVideoCallActive = false

    model.setCameraInterrupted(true)
    #expect(model.isVideoCallActive)

    // Switching away from a non-video app should not clear an active camera interruption.
    model.setVideoAppFrontmost(false)
    #expect(model.isVideoCallActive)

    model.setVideoAppFrontmost(true)
    model.setCameraInterrupted(false)
    #expect(model.isVideoCallActive)

    model.setVideoAppFrontmost(false)
    #expect(!model.isVideoCallActive)
}

@Test @MainActor func postureEnabledPersistsInUserDefaults() {
    let model = AppModel.shared
    let prev = model.postureEnabled
    defer { model.postureEnabled = prev }

    model.postureEnabled = true
    #expect(UserDefaults.standard.bool(forKey: "glance_postureEnabled") == true)
    model.postureEnabled = false
    #expect(UserDefaults.standard.bool(forKey: "glance_postureEnabled") == false)
}

@Test func hotkeyMatchesOnlyExactOptionShift() {
    #expect(AppDelegate.matchesHotkeyAction(modifiers: [.option, .shift], keyCode: 35) == 35)
    #expect(AppDelegate.matchesHotkeyAction(modifiers: [.option, .shift], keyCode: 1) == 1)
    #expect(AppDelegate.matchesHotkeyAction(modifiers: [.command, .option, .shift], keyCode: 35) == nil)
    #expect(AppDelegate.matchesHotkeyAction(modifiers: [.control, .option, .shift], keyCode: 1) == nil)
    #expect(AppDelegate.matchesHotkeyAction(modifiers: [.option, .shift], keyCode: 12) == nil)
}
