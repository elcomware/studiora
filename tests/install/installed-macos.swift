// Drives the installed Studiora.app the way a person does: through the
// macOS accessibility tree and real key presses. It edits a heading, closes the
// window, checks the file on disk, then reopens the app and reads the heading.
//
//   swift installed-macos.swift <Studiora.app> <design/site.json> <screenshot folder>
import AppKit
import ApplicationServices

struct Failure: Error, CustomStringConvertible { let description: String }

let arguments = CommandLine.arguments
guard arguments.count == 4 else { fatalError("usage: installed-macos <app> <site.json> <screenshots>") }
let bundle = URL(fileURLWithPath: arguments[1])
let project = URL(fileURLWithPath: arguments[2])
let shots = arguments[3]
let proof = "Installed Mac Studiora heading saved and reopened"

func attribute(_ element: AXUIElement, _ name: String) -> CFTypeRef? {
    var value: CFTypeRef?
    return AXUIElementCopyAttributeValue(element, name as CFString, &value) == .success ? value : nil
}
func text(_ element: AXUIElement, _ name: String) -> String { attribute(element, name) as? String ?? "" }

func waitUntil<T>(_ label: String, seconds: Double = 40, _ test: () throws -> T?) throws -> T {
    let deadline = Date().addingTimeInterval(seconds)
    repeat {
        if let result = try test() { return result }
        RunLoop.current.run(until: Date().addingTimeInterval(0.2))
    } while Date() < deadline
    throw Failure(description: "Timed out waiting for \(label)")
}

func screenshot(_ name: String) {
    let capture = Process()
    capture.executableURL = URL(fileURLWithPath: "/usr/sbin/screencapture")
    capture.arguments = ["-x", "\(shots)/\(name).png"]
    try? capture.run()
    capture.waitUntilExit()
}

func all(_ root: AXUIElement) -> [AXUIElement] {
    var found: [AXUIElement] = [], queue = [root]
    while let next = queue.popLast() {
        found.append(next)
        queue.append(contentsOf: (attribute(next, kAXChildrenAttribute) as? [AXUIElement] ?? []).reversed())
    }
    return found
}

func find(_ app: AXUIElement, _ name: String, _ roles: [String], prefix: Bool = false) throws -> AXUIElement {
    try waitUntil("\(roles) \(name)") {
        all(app).first { element in
            guard roles.contains(text(element, kAXRoleAttribute)),
                  attribute(element, kAXEnabledAttribute) as? Bool ?? true else { return false }
            return [kAXTitleAttribute, kAXDescriptionAttribute].contains {
                let label = text(element, $0)
                return label == name || (prefix && label.hasPrefix(name))
            }
        }
    }
}

/// What the multi-line fields hold; the Inspector's heading is one.
func values(_ app: AXUIElement) -> [String] {
    all(app).filter { text($0, kAXRoleAttribute) == "AXTextArea" }.map { text($0, kAXValueAttribute) }
}

func press(_ element: AXUIElement) throws {
    let result = AXUIElementPerformAction(element, kAXPressAction as CFString)
    if result != .success { throw Failure(description: "AXPress failed: \(result.rawValue)") }
}

func key(_ code: CGKeyCode, _ flags: CGEventFlags = [], characters: String? = nil) {
    for down in [true, false] {
        let event = CGEvent(keyboardEventSource: nil, virtualKey: code, keyDown: down)!
        event.flags = flags
        if let characters {
            let units = Array(characters.utf16)
            event.keyboardSetUnicodeString(stringLength: units.count, unicodeString: units)
        }
        event.post(tap: .cghidEventTap)
        usleep(12_000)
    }
}

func type(_ value: String, into field: AXUIElement) throws {
    AXUIElementSetAttributeValue(field, kAXFocusedAttribute as CFString, kCFBooleanTrue)
    _ = try waitUntil("keyboard focus in the field", seconds: 10) {
        attribute(field, kAXFocusedAttribute) as? Bool == true ? true : nil
    }
    key(0, .maskCommand) // Command-A, through the app's Edit menu
    usleep(200_000)
    for character in value { key(0, characters: String(character)) }
}

func open() throws -> (NSRunningApplication, AXUIElement) {
    // Launch Services starts it as the Dock would, without this shell's PATH.
    var started: NSRunningApplication?, problem: Error?
    NSWorkspace.shared.openApplication(at: bundle, configuration: .init()) { started = $0; problem = $1 }
    let app = try waitUntil("the app to start") { () -> NSRunningApplication? in
        if let problem { throw problem }
        return started
    }
    guard app.bundleURL?.resolvingSymlinksInPath() == bundle.resolvingSymlinksInPath() else {
        throw Failure(description: "started \(String(describing: app.bundleURL)) instead of the installed app")
    }
    guard app.localizedName == "Studiora" else { throw Failure(description: "the Dock shows \(app.localizedName ?? "no name")") }
    let root = AXUIElementCreateApplication(app.processIdentifier)
    try press(find(root, "My projects", ["AXButton"]))
    try press(find(root, "Studiora Native Bakery", ["AXButton"], prefix: true))
    try press(find(root, "Open Studio", ["AXButton"]))
    _ = try find(root, "Find an element", ["AXTextField"])
    return (app, root)
}

func editor(_ root: AXUIElement, heading: String) throws -> AXUIElement {
    try type(heading, into: find(root, "Find an element", ["AXTextField"]))
    try press(find(root, "Heading: \(heading)", ["AXButton"]))
    return try find(root, "Text", ["AXTextArea", "AXTextField"])
}

func close(_ app: NSRunningApplication, _ root: AXUIElement) throws {
    guard let window = (attribute(root, kAXWindowsAttribute) as? [AXUIElement])?.first,
          let button = attribute(window, kAXCloseButtonAttribute) else { throw Failure(description: "no close button") }
    // The app can quit before it answers the press; what counts is that it quits.
    AXUIElementPerformAction(button as! AXUIElement, kAXPressAction as CFString)
    _ = try waitUntil("the app to quit after its window closed", seconds: 25) { app.isTerminated ? true : nil }
}

func revision() throws -> (Int, String) {
    let raw = try Data(contentsOf: project)
    let value = try JSONSerialization.jsonObject(with: raw) as? [String: Any]
    return (value?["revision"] as? Int ?? -1, String(decoding: raw, as: UTF8.self))
}

var running: NSRunningApplication?
do {
    guard AXIsProcessTrusted() else { throw Failure(description: "this runner does not allow accessibility control") }
    let before = try revision().0
    var (app, root) = try open()
    running = app
    try type(proof, into: editor(root, heading: "What we do"))
    // Read the field afresh: the page may have replaced it while typing.
    do {
        _ = try waitUntil("the whole typed heading") { values(root).contains(proof) ? true : nil }
    } catch { throw Failure(description: "\(error); the fields hold \(values(root)); saved: \(try revision().1.contains(proof))") }
    screenshot("mac-edited")
    try close(app, root)
    let after = try revision()
    guard after.0 > before, after.1.contains(proof) else { throw Failure(description: "the edit is not in the saved file") }

    (app, root) = try open()
    running = app
    _ = try editor(root, heading: proof)
    _ = try waitUntil("the reopened heading") { values(root).contains(proof) ? true : nil }
    screenshot("mac-reopened")
    try close(app, root)
    print("Installed Mac Studiora saved real typing, closed from its window and reopened the same heading.")
} catch {
    screenshot("mac-failure")
    if let running, !running.isTerminated {
        for element in all(AXUIElementCreateApplication(running.processIdentifier)).prefix(400) {
            let label = [kAXTitleAttribute, kAXDescriptionAttribute].map { text(element, $0) }.filter { !$0.isEmpty }
            if !label.isEmpty { print(text(element, kAXRoleAttribute), label) }
        }
        running.forceTerminate()
    }
    print("FAILED: \(error)")
    exit(1)
}
