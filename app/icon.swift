// Vẽ biểu tượng 1024px: terminal trên nền xanh đậm. Dùng: swift icon.swift ra.png
import Cocoa
let n = 1024.0
let img = NSImage(size: NSSize(width: n, height: n))
img.lockFocus()
NSColor.clear.set(); NSRect(x: 0, y: 0, width: n, height: n).fill()
let r = NSRect(x: 100, y: 100, width: 824, height: 824)
let nen = NSBezierPath(roundedRect: r, xRadius: 185, yRadius: 185)
NSGradient(starting: NSColor(red: 0.11, green: 0.31, blue: 0.85, alpha: 1), ending: NSColor(red: 0.07, green: 0.13, blue: 0.20, alpha: 1))!.draw(in: nen, angle: -70)
let bc = NSBezierPath()
bc.lineWidth = 74; bc.lineCapStyle = .round; bc.lineJoinStyle = .round
bc.move(to: NSPoint(x: 280, y: 690)); bc.line(to: NSPoint(x: 480, y: 512)); bc.line(to: NSPoint(x: 280, y: 334))
NSColor.white.setStroke(); bc.stroke()
let g = NSBezierPath(); g.lineWidth = 74; g.lineCapStyle = .round
g.move(to: NSPoint(x: 540, y: 310)); g.line(to: NSPoint(x: 750, y: 310))
NSColor(red: 0.49, green: 0.88, blue: 0.66, alpha: 1).setStroke(); g.stroke()
img.unlockFocus()
let bm = NSBitmapImageRep(data: img.tiffRepresentation!)!
try! bm.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: CommandLine.arguments[1]))
