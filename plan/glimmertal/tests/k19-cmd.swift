// k19-cmd.swift — Cmd-Taste am Mac (Korrektur B23): Was meldet WebKit, wenn W losgelassen wird, während Cmd gedrückt ist?
//   swiftc -O -o /tmp/k19-cmd plan/glimmertal/tests/k19-cmd.swift
//   /tmp/k19-cmd "$GLIMMER_URL/plan/glimmertal/tests/browser/pages/k19-cmd.html"
// Eigenes Fenster außerhalb des Bildschirms, das nie den Fokus nimmt. Die Tasten laufen durch NSApplication.sendEvent, denn dort
// verschluckt macOS das Loslassen. Die echte Tastatur ersetzt das nicht: dafür dieselbe Seite in Safari und Chrome öffnen.
import AppKit
import WebKit
let app = NSApplication.shared
app.setActivationPolicy(.accessory)
final class W: NSWindow { override var canBecomeKey: Bool { true } }
let win = W(contentRect: NSRect(x: -3000, y: -3000, width: 500, height: 400), styleMask: [.borderless], backing: .buffered, defer: false)
let web = WKWebView(frame: NSRect(x: 0, y: 0, width: 500, height: 400))
win.contentView = web
app.finishLaunching(); win.orderBack(nil); win.makeKey()
win.makeFirstResponder(web)
func run(_ s: Double) { RunLoop.main.run(until: Date(timeIntervalSinceNow: s)) }
func js(_ s: String) -> Any? { var out: Any?; var done = false; web.evaluateJavaScript(s) { r, e in out = r ?? e.map { "\($0)" }; done = true }; while !done { run(0.02) }; return out }
web.load(URLRequest(url: URL(string: CommandLine.arguments[1])!))
for _ in 0..<200 { run(0.1); if (js("!!window.bereit") as? Bool) == true { break } }
func ev(_ t: NSEvent.EventType, _ ch: String, _ code: UInt16, _ f: NSEvent.ModifierFlags = []) {
  let e = NSEvent.keyEvent(with: t, location: .zero, modifierFlags: f, timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: win.windowNumber, context: nil, characters: ch, charactersIgnoringModifiers: ch, isARepeat: false, keyCode: code)!
  app.sendEvent(e); run(0.25)
}
ev(.keyDown, "w", 13); ev(.flagsChanged, "", 55, .command)
ev(.keyUp, "w", 13, .command)
_ = js("log.push('W losgelassen: forward ' + move.forward)")
ev(.flagsChanged, "", 55, [])
_ = js("log.push('Cmd losgelassen: forward ' + move.forward)")
ev(.keyDown, "w", 13); ev(.keyUp, "w", 13)
print(js("log.join('\\n')") ?? "nichts")
