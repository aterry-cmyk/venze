import SwiftUI
import VenzeKit

extension Color {
  /// "#RRGGBB" from a saved avatar.
  init(web hex: String) {
    self.init(hex: UInt32(hex.dropFirst(), radix: 16) ?? 0)
  }
}

/// The block avatar as a small drawing (head and shoulders), drawn from the same shapes as the website's
/// AvatarBust (components/AvatarBust.tsx) on a 64 × 64 grid, so both always match.
struct AvatarBust: View {
  let cfg: AvatarConfig
  var size: CGFloat = 40

  private static let hair: [String: [(CGFloat, CGFloat, CGFloat, CGFloat, CGFloat)]] = [
    "none": [],
    "buzz": [(18, 13, 28, 5, 1.5)],
    "short": [(17, 11, 30, 8, 1.5), (17, 15, 4, 8, 1.5), (43, 15, 4, 8, 1.5)],
    "curly": [(16, 9, 32, 10, 5), (15, 14, 6, 10, 3), (43, 14, 6, 10, 3), (22, 7, 8, 5, 3), (34, 7, 8, 5, 3)],
    "long": [(16, 10, 32, 9, 1.5), (15, 15, 6, 24, 1.5), (43, 15, 6, 24, 1.5)],
    "mohawk": [(28, 5, 8, 12, 1.5)],
    "afro": [(12, 4, 40, 15, 7), (12, 12, 8, 16, 4), (44, 12, 8, 16, 4)],
  ]

  var body: some View {
    Canvas { ctx, sz in
      let k = sz.width / 64
      ctx.scaleBy(x: k, y: k)
      func rect(_ x: CGFloat, _ y: CGFloat, _ w: CGFloat, _ h: CGFloat, _ r: CGFloat = 0, _ c: Color, opacity: Double = 1) {
        ctx.fill(Path(roundedRect: CGRect(x: x, y: y, width: w, height: h), cornerRadius: r), with: .color(c.opacity(opacity)))
      }
      func tilted(_ x: CGFloat, _ y: CGFloat, _ w: CGFloat, _ h: CGFloat, deg: Double, about: CGPoint, _ c: Color) {
        let tt = CGAffineTransform(translationX: about.x, y: about.y).rotated(by: deg * .pi / 180).translatedBy(x: -about.x, y: -about.y)
        ctx.fill(Path(roundedRect: CGRect(x: x, y: y, width: w, height: h), cornerRadius: 0.8).applying(tt), with: .color(c))
      }
      let shirt = Color(web: cfg.shirt), two = Color(web: cfg.shirt2), skin = Color(web: cfg.skin), hairC = Color(web: cfg.hairColor)
      ctx.fill(Path(CGRect(x: 0, y: 0, width: 64, height: 64)),
               with: .linearGradient(Gradient(colors: [Color(hex: 0x1B1F24), Color(hex: 0x0B0D10)]), startPoint: .zero, endPoint: CGPoint(x: 64, y: 64)))
      // shirt and pattern
      rect(6, 44, 52, 24, 4, shirt)
      switch cfg.pattern {
      case "stripes": for x in [12, 22, 32, 42, 52] as [CGFloat] { rect(x - 2.5, 44, 5, 24, 0, two) }
      case "hoops": rect(6, 50, 52, 5, 0, two); rect(6, 60, 52, 5, 0, two)
      case "half": rect(32, 44, 26, 24, 0, two)
      case "sash":
        var p = Path(); p.move(to: CGPoint(x: 10, y: 44)); p.addLine(to: CGPoint(x: 20, y: 44)); p.addLine(to: CGPoint(x: 54, y: 68)); p.addLine(to: CGPoint(x: 44, y: 68)); p.closeSubpath()
        ctx.fill(p, with: .color(two))
      case "sleeves": rect(6, 44, 9, 24, 0, two); rect(49, 44, 9, 24, 0, two)
      default: break
      }
      rect(25, 44, 14, 5, 2, two); rect(27, 44, 10, 3.4, 1.5, skin)
      ctx.draw(Text("\(cfg.number)").font(.system(size: 11, weight: .black)).foregroundColor(Color(web: inkOn(cfg.shirt)).opacity(0.95)), at: CGPoint(x: 32, y: 58.5))
      // neck and head
      rect(27, 38, 10, 8, 0, skin)
      rect(18, 14, 28, 27, 3, skin)
      ctx.fill(Path(roundedRect: CGRect(x: 18, y: 14, width: 28, height: 27), cornerRadius: 3),
               with: .linearGradient(Gradient(stops: [.init(color: .white.opacity(0.18), location: 0), .init(color: .white.opacity(0), location: 0.5), .init(color: .black.opacity(0.25), location: 1)]),
                                     startPoint: CGPoint(x: 0, y: 14), endPoint: CGPoint(x: 0, y: 41)))
      // ears, eyes, brows, nose, mouth, facial hair
      rect(16, 25, 3, 7, 1, skin); rect(45, 25, 3, 7, 1, skin)
      rect(23, 24.5, 6, 5.5, 1.4, .white); rect(35, 24.5, 6, 5.5, 1.4, .white)
      rect(25, 25.3, 3, 4, 1, Color(web: cfg.eyes)); rect(36, 25.3, 3, 4, 1, Color(web: cfg.eyes))
      let brow: Double = cfg.face == "focused" ? 12 : cfg.face == "serious" ? 4 : -4
      tilted(23, 21.5, 6.5, 1.8, deg: brow, about: CGPoint(x: 26, y: 22.4), hairC)
      tilted(34.5, 21.5, 6.5, 1.8, deg: -brow, about: CGPoint(x: 38, y: 22.4), hairC)
      rect(30.5, 29, 3, 3.4, 1, .black, opacity: 0.12)
      let ink = Color(hex: 0x141414)
      switch cfg.face {
      case "grin": rect(27, 33.4, 10, 4, 1.6, ink); rect(28, 33.8, 8, 1.4, 0.6, .white)
      case "smile":
        var p = Path(); p.move(to: CGPoint(x: 27, y: 34)); p.addQuadCurve(to: CGPoint(x: 37, y: 34), control: CGPoint(x: 32, y: 37.6))
        ctx.stroke(p, with: .color(ink), style: StrokeStyle(lineWidth: 1.8, lineCap: .round))
      default: rect(cfg.face == "focused" ? 29 : 27.5, 34.2, cfg.face == "focused" ? 6 : 9, 1.8, 0.9, ink)
      }
      if ["moustache", "goatee", "full"].contains(cfg.beard) { rect(27, 31.6, 10, 1.8, 0.8, hairC) }
      if cfg.beard == "goatee" { rect(29.5, 37, 5, 4, 1.2, hairC) }
      if cfg.beard == "full" || cfg.beard == "stubble" {
        var p = Path()
        p.move(to: CGPoint(x: 18, y: 31)); p.addLine(to: CGPoint(x: 18, y: 38)); p.addQuadCurve(to: CGPoint(x: 21, y: 41), control: CGPoint(x: 18, y: 41))
        p.addLine(to: CGPoint(x: 43, y: 41)); p.addQuadCurve(to: CGPoint(x: 46, y: 38), control: CGPoint(x: 46, y: 41)); p.addLine(to: CGPoint(x: 46, y: 31))
        p.addLine(to: CGPoint(x: 44, y: 31)); p.addLine(to: CGPoint(x: 44, y: 37)); p.addQuadCurve(to: CGPoint(x: 20, y: 37), control: CGPoint(x: 32, y: 40))
        p.addLine(to: CGPoint(x: 20, y: 31)); p.closeSubpath()
        ctx.fill(p, with: .color(hairC.opacity(cfg.beard == "stubble" ? 0.4 : 1)))
      }
      for r in Self.hair[cfg.hair] ?? [] { rect(r.0, r.1, r.2, r.3, r.4, hairC) }
      if let hb = cfg.headband { rect(17, 17, 30, 3.4, 1, Color(web: hb)) }
    }
    .frame(width: size, height: size)
    .clipShape(RoundedRectangle(cornerRadius: size * 14 / 64))
    .accessibilityHidden(true)
  }
}
