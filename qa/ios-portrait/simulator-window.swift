import AppKit
import ApplicationServices
import Foundation

// Drag a pointer on the Simulator's normal device window. The page independently
// records whether iOS actually delivered trusted touch events and changed scrollY.
guard CommandLine.arguments.count == 2, CGPreflightPostEventAccess() else { exit(2) }
let start: CGFloat = CommandLine.arguments[1] == "up" ? 0.44 : 0.71
let finish: CGFloat = CommandLine.arguments[1] == "up" ? 0.68 : 0.41
let info = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]] ?? []
let candidates = info.compactMap { entry -> CGRect? in
    guard entry[kCGWindowOwnerName as String] as? String == "Simulator",
          entry[kCGWindowLayer as String] as? Int == 0,
          let dict = entry[kCGWindowBounds as String] as? [String: Any],
          let x = dict["X"] as? CGFloat, let y = dict["Y"] as? CGFloat,
          let w = dict["Width"] as? CGFloat, let h = dict["Height"] as? CGFloat,
          w > 150, h > w else { return nil }
    return CGRect(x: x, y: y, width: w, height: h)
}
guard let box = candidates.max(by: { $0.height < $1.height }) else { exit(3) }
NSRunningApplication.runningApplications(withBundleIdentifier:"com.apple.iphonesimulator").first?.activate(options: [])
Thread.sleep(forTimeInterval: 0.12)
func emit(_ type: CGEventType, _ fraction: CGFloat) {
    let pos = CGPoint(x:box.midX, y:box.minY + 28 + (box.height - 28)*fraction)
    CGEvent(mouseEventSource:nil,mouseType:type,mouseCursorPosition:pos,mouseButton:.left)?.post(tap:.cghidEventTap)
}
emit(.mouseMoved,start)
emit(.leftMouseDown,start)
for n in 1...14 {
    Thread.sleep(forTimeInterval:0.024)
    emit(.leftMouseDragged,start+(finish-start)*CGFloat(n)/14)
}
emit(.leftMouseUp,finish)
