// A plain grey sheet over the whole screen, put behind the test window, so that a program under test sees no other
// window. It ends with the test (its parent), or after 90 minutes. A line on standard input brings it to the front
// again, behind the next test window; each time it is up it says so.
import AppKit

final class Sheet: NSWindow {
  override var canBecomeKey: Bool { true }
}

let app = NSApplication.shared
app.setActivationPolicy(.accessory)

let sheets = NSScreen.screens.map { screen -> Sheet in
  // The menu bar stays free: programs need it.
  let area = NSRect(
    x: screen.frame.minX, y: screen.frame.minY,
    width: screen.frame.width, height: screen.visibleFrame.maxY - screen.frame.minY)
  let sheet = Sheet(contentRect: area, styleMask: .borderless, backing: .buffered, defer: false)
  sheet.setFrame(area, display: true)
  sheet.backgroundColor = NSColor(calibratedWhite: 0.55, alpha: 1)
  sheet.collectionBehavior = [.canJoinAllSpaces, .stationary]
  sheet.isReleasedWhenClosed = false
  sheet.setAccessibilityElement(false)
  return sheet
}

func up() {
  app.activate(ignoringOtherApps: true)
  sheets.forEach { $0.orderFrontRegardless() }
  print("up")
  fflush(stdout)
}

let parent = getppid()
let born = Date()
Timer.scheduledTimer(withTimeInterval: 0.5, repeats: true) { _ in
  if getppid() != parent || Date().timeIntervalSince(born) > 90 * 60 { exit(0) }
}
FileHandle.standardInput.readabilityHandler = { handle in
  if handle.availableData.isEmpty { exit(0) }
  DispatchQueue.main.async { up() }
}
up()
app.run()
