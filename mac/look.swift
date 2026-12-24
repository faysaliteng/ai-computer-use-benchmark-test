// Draws the photo and the film of the desk test, and measures afterwards what became of them.
//   look photo <out.jpg>           the photo, lying on its side
//   look film <out.mov> <seconds>  the film; the second is written on every picture
//   look upright <file>            width, height, distance to the upright photo, distance to it standing on its head
//   look cut <file>                length in seconds, and the second of the old film at which this one begins
import AVFoundation
import AppKit

let rgb = CGColorSpaceCreateDeviceRGB()
let bgra = CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue

/// A made-up landscape: sky, a sun that moves with the time, hills, a house, and a line of text.
func scene(_ width: Int, _ height: Int, _ time: Double, _ text: String) -> CGImage {
  let c = CGContext(
    data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width * 4, space: rgb, bitmapInfo: bgra)!
  let w = CGFloat(width)
  let h = CGFloat(height)
  func color(_ r: CGFloat, _ g: CGFloat, _ b: CGFloat) { c.setFillColor(CGColor(red: r, green: g, blue: b, alpha: 1)) }
  func shape(_ points: [(CGFloat, CGFloat)]) {
    c.move(to: CGPoint(x: points[0].0 * w, y: points[0].1 * h))
    for p in points.dropFirst() { c.addLine(to: CGPoint(x: p.0 * w, y: p.1 * h)) }
    c.fillPath()
  }
  for i in 0..<40 {
    let k = CGFloat(i) / 40
    color(0.75 - 0.4 * k, 0.88 - 0.25 * k, 0.97)
    c.fill(CGRect(x: 0, y: h * (0.35 + 0.65 * k), width: w, height: h * 0.65 / 40 + 1))
  }
  color(0.98, 0.85, 0.3)
  c.fillEllipse(in: CGRect(x: w * CGFloat(0.1 + 0.07 * time), y: h * 0.75, width: h * 0.14, height: h * 0.14))
  color(0.3, 0.55, 0.3)
  shape([(0, 0.35), (0.3, 0.65), (0.55, 0.38), (0.8, 0.7), (1, 0.35), (1, 0), (0, 0)])
  color(0.55, 0.75, 0.4)
  c.fill(CGRect(x: 0, y: 0, width: w, height: h * 0.36))
  color(0.8, 0.3, 0.25)
  c.fill(CGRect(x: w * 0.42, y: h * 0.2, width: w * 0.18, height: h * 0.2))
  color(0.4, 0.2, 0.15)
  shape([(0.4, 0.4), (0.51, 0.53), (0.62, 0.4)])
  NSGraphicsContext.saveGraphicsState()
  NSGraphicsContext.current = NSGraphicsContext(cgContext: c, flipped: false)
  (text as NSString).draw(
    at: NSPoint(x: w * 0.04, y: h * 0.05),
    withAttributes: [.font: NSFont.boldSystemFont(ofSize: h * 0.09), .foregroundColor: NSColor.white])
  NSGraphicsContext.restoreGraphicsState()
  return c.makeImage()!
}
let photo = { scene(1600, 1200, 5, "Lake house") }
let picture = { (time: Double) in scene(1280, 720, time, "\(Int(time)) s") }

/// A quarter turn to the left.
func turned(_ image: CGImage) -> CGImage {
  let c = CGContext(
    data: nil, width: image.height, height: image.width, bitsPerComponent: 8, bytesPerRow: 0, space: rgb,
    bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue)!
  c.translateBy(x: CGFloat(image.height), y: 0)
  c.rotate(by: .pi / 2)
  c.draw(image, in: CGRect(x: 0, y: 0, width: image.width, height: image.height))
  return c.makeImage()!
}

/// How different two pictures look, compared at a small size: 0 is the same, 50 what saving as JPEG may do.
func distance(_ a: CGImage, _ b: CGImage) -> Double {
  func small(_ image: CGImage) -> [UInt8] {
    var data = [UInt8](repeating: 0, count: 160 * 120 * 4)
    let c = CGContext(
      data: &data, width: 160, height: 120, bitsPerComponent: 8, bytesPerRow: 640, space: rgb,
      bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue)!
    c.draw(image, in: CGRect(x: 0, y: 0, width: 160, height: 120))
    return data
  }
  let sum = zip(small(a), small(b)).reduce(0) { $0 + abs(Int($1.0) - Int($1.1)) }
  return Double(sum) / 1920
}

func makeFilm(_ url: URL, seconds: Int) {
  let writer = try! AVAssetWriter(outputURL: url, fileType: .mov)
  let input = AVAssetWriterInput(
    mediaType: .video,
    outputSettings: [AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: 1280, AVVideoHeightKey: 720])
  let adaptor = AVAssetWriterInputPixelBufferAdaptor(
    assetWriterInput: input,
    sourcePixelBufferAttributes: [
      kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
      kCVPixelBufferWidthKey as String: 1280, kCVPixelBufferHeightKey as String: 720,
    ])
  writer.add(input)
  writer.startWriting()
  writer.startSession(atSourceTime: .zero)
  let perSecond = 10
  for k in 0..<(seconds * perSecond) {
    while !input.isReadyForMoreMediaData { usleep(2000) }
    var buffer: CVPixelBuffer?
    CVPixelBufferPoolCreatePixelBuffer(nil, adaptor.pixelBufferPool!, &buffer)
    CVPixelBufferLockBaseAddress(buffer!, [])
    let c = CGContext(
      data: CVPixelBufferGetBaseAddress(buffer!), width: 1280, height: 720, bitsPerComponent: 8,
      bytesPerRow: CVPixelBufferGetBytesPerRow(buffer!), space: rgb, bitmapInfo: bgra)!
    c.draw(picture(Double(k) / Double(perSecond)), in: CGRect(x: 0, y: 0, width: 1280, height: 720))
    CVPixelBufferUnlockBaseAddress(buffer!, [])
    adaptor.append(buffer!, withPresentationTime: CMTime(value: CMTimeValue(k), timescale: CMTimeScale(perSecond)))
  }
  input.markAsFinished()
  writer.endSession(atSourceTime: CMTime(value: CMTimeValue(seconds), timescale: 1))
  let done = DispatchSemaphore(value: 0)
  writer.finishWriting { done.signal() }
  done.wait()
}

let words = Array(CommandLine.arguments.dropFirst())
guard words.count >= 2 else { exit(2) }
let file = URL(fileURLWithPath: words[1])
switch words[0] {
case "photo":
  let data = NSBitmapImageRep(cgImage: turned(photo())).representation(
    using: .jpeg, properties: [.compressionFactor: 0.9])!
  try! data.write(to: file)
case "film":
  makeFilm(file, seconds: Int(words[2])!)
case "upright":
  guard let image = NSImage(contentsOf: file)?.cgImage(forProposedRect: nil, context: nil, hints: nil) else {
    print("0 0 999 0")
    break
  }
  let head = turned(turned(photo()))
  print(image.width, image.height, Int(distance(image, photo())), Int(distance(image, head)))
case "cut":
  let asset = AVURLAsset(url: file)
  let length = asset.duration.seconds
  let pictures = AVAssetImageGenerator(asset: asset)
  pictures.requestedTimeToleranceBefore = .zero
  pictures.requestedTimeToleranceAfter = .zero
  var begins = -1.0
  if let first = try? pictures.copyCGImage(at: .zero, actualTime: nil) {
    let times = (0..<140).map { Double($0) / 10 }
    begins = times.map { ($0, distance(first, picture($0))) }.min { $0.1 < $1.1 }!.0
  }
  print(length.isFinite ? length : 0, begins)
default:
  exit(2)
}
