import SwiftUI
import VenzeKit

/// The trophy cabinet, as on the website's profile: shelves of cups, season medals and achievements.
/// Locked ones show what they need and how far along the player is.
struct TrophyCabinet: View {
  let uid: UUID
  let stats: PlayerStats
  @Environment(AppModel.self) private var app
  @State private var cab: Cabinet?

  var body: some View {
    VStack(alignment: .leading, spacing: 14) {
      if let cab {
        let done = Achievement.all.filter { cab.earned.contains($0.code) }.count
        HStack {
          summary("\(cab.cups.count)", t("Copas")); summary("\(cab.medals.count)", t("Medallas")); summary("\(done)/\(Achievement.all.count)", t("Logros"))
        }
        SectionTitle(text: t("Copas"))
        shelf {
          if cab.cups.isEmpty { item(art: TrophyArt.cup(dim: true), title: t("Tu primera copa"), note: t("Gana un torneo o termina Top 3 de tu distrito en una temporada."), locked: true) }
          ForEach(cab.cups) { c in item(art: TrophyArt.cup(dim: false), title: tr(c.title), note: c.detail.map(tr) ?? "\(Calendar.current.component(.year, from: c.earnedAt))") }
        }
        SectionTitle(text: t("Medallas de temporada"))
        shelf {
          ForEach(cab.medals) { m in item(art: TrophyArt.medal(Metal.of(m.title), dim: false), title: tr(m.title), note: nil) }
          if cab.medals.isEmpty { ForEach(Metal.allCases, id: \.self) { m in item(art: TrophyArt.medal(m, dim: true), title: m.name, note: m.need, locked: true) } }
        }
        if cab.medals.isEmpty {
          Text(t("Al cierre de cada temporada de dos meses recibes la medalla de los XP que sumaste en ella.")).font(.caption).foregroundStyle(Theme.muted)
        }
        SectionTitle(text: t("Logros"))
        LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible()), GridItem(.flexible())], spacing: 14) {
          ForEach(Achievement.all) { a in
            let got = cab.earned.contains(a.code), n = cab.progress(a, games: stats.games, wins: stats.wins, mvps: stats.mvps)
            VStack(spacing: 6) {
              TrophyArt.badge(a.mark, dim: !got).frame(width: 56, height: 56)
              Text(a.title).font(.caption.weight(.semibold)).multilineTextAlignment(.center).lineLimit(2)
              if got { Text(t("Logrado")).font(.caption2.weight(.bold)).foregroundStyle(Theme.lime) }
              else {
                ProgressView(value: Double(max(n, 0)), total: Double(a.goal)).tint(Theme.lime).frame(width: 56)
                Text("\(n)/\(a.goal)").font(.caption2).foregroundStyle(Theme.muted).monospacedDigit()
              }
            }
            .opacity(got ? 1 : 0.75)
            .accessibilityElement(children: .combine)
          }
        }
      } else {
        ProgressView().tint(Theme.lime).frame(maxWidth: .infinity)
      }
    }
    .task(id: uid) { cab = try? await app.api.cabinet(uid) }
  }

  private func summary(_ n: String, _ label: String) -> some View {
    VStack(spacing: 2) { Text(n).font(Theme.display(26, italic: false)); Text(label).font(.caption).foregroundStyle(Theme.muted) }
      .frame(maxWidth: .infinity).padding(.vertical, 10).background(Theme.s1, in: RoundedRectangle(cornerRadius: 14))
  }

  private func shelf<C: View>(@ViewBuilder _ c: () -> C) -> some View {
    ScrollView(.horizontal, showsIndicators: false) { HStack(alignment: .top, spacing: 12) { c() } }
  }

  private func item(art: some View, title: String, note: String?, locked: Bool = false) -> some View {
    VStack(spacing: 6) {
      art.frame(width: 64, height: 64)
      Text(title).font(.caption.weight(.semibold)).multilineTextAlignment(.center).lineLimit(2)
      if let note { Text(note).font(.caption2).foregroundStyle(Theme.muted).multilineTextAlignment(.center).lineLimit(3) }
    }
    .frame(width: 104)
    .opacity(locked ? 0.7 : 1)
    .accessibilityElement(children: .combine)
  }
}

/// The cup, medal and badge drawings from the website (components/Trophies.tsx), on a 64 × 64 grid.
enum TrophyArt {
  static let metals: [String: [UInt32]] = [
    "cup": [0xFFE89A, 0xF5C542, 0x9C6B00], "elite": [0xF4FFB8, 0xD6FF29, 0x6E8A00], "diamond": [0xE6FBFF, 0x7FE3FF, 0x1F7FA8],
    "gold": [0xFFE89A, 0xF5C542, 0x9C6B00], "silver": [0xFFFFFF, 0xC9CED6, 0x6B717B], "bronze": [0xFFD3A8, 0xD98A4A, 0x7A3E12],
  ]

  private static func shade(_ key: String, mid: Double = 0.5) -> (Gradient, Color) {
    let c = metals[key]!
    return (Gradient(stops: [.init(color: Color(hex: c[0]), location: 0), .init(color: Color(hex: c[1]), location: mid), .init(color: Color(hex: c[2]), location: 1)]), Color(hex: c[2]))
  }

  static func cup(dim: Bool) -> some View {
    Canvas { ctx, sz in
      ctx.scaleBy(x: sz.width / 64, y: sz.height / 64)
      let (g, dark) = shade("cup")
      let fill = GraphicsContext.Shading.linearGradient(g, startPoint: .zero, endPoint: CGPoint(x: 64, y: 64))
      var bowl = Path(); bowl.move(to: CGPoint(x: 18, y: 10)); bowl.addLine(to: CGPoint(x: 46, y: 10)); bowl.addLine(to: CGPoint(x: 46, y: 20))
      bowl.addCurve(to: CGPoint(x: 32, y: 36), control1: CGPoint(x: 46, y: 29), control2: CGPoint(x: 40, y: 36))
      bowl.addCurve(to: CGPoint(x: 18, y: 20), control1: CGPoint(x: 24, y: 36), control2: CGPoint(x: 18, y: 29)); bowl.closeSubpath()
      ctx.fill(bowl, with: fill)
      var handles = Path()
      handles.move(to: CGPoint(x: 18, y: 14)); handles.addLine(to: CGPoint(x: 9, y: 14)); handles.addCurve(to: CGPoint(x: 19, y: 27), control1: CGPoint(x: 9, y: 22), control2: CGPoint(x: 13, y: 26))
      handles.move(to: CGPoint(x: 46, y: 14)); handles.addLine(to: CGPoint(x: 55, y: 14)); handles.addCurve(to: CGPoint(x: 45, y: 27), control1: CGPoint(x: 55, y: 22), control2: CGPoint(x: 51, y: 26))
      ctx.stroke(handles, with: fill, style: StrokeStyle(lineWidth: 4, lineCap: .round))
      ctx.fill(Path(CGRect(x: 28, y: 36, width: 8, height: 8)), with: .color(dark))
      var base = Path(); base.move(to: CGPoint(x: 20, y: 46)); base.addLine(to: CGPoint(x: 44, y: 46)); base.addLine(to: CGPoint(x: 47, y: 54)); base.addLine(to: CGPoint(x: 17, y: 54)); base.closeSubpath()
      ctx.fill(base, with: fill)
      var shine = Path(); shine.move(to: CGPoint(x: 23, y: 13)); shine.addQuadCurve(to: CGPoint(x: 30, y: 28), control: CGPoint(x: 24, y: 22))
      ctx.stroke(shine, with: .color(.white.opacity(0.55)), style: StrokeStyle(lineWidth: 3, lineCap: .round))
    }
    .saturation(dim ? 0 : 1).opacity(dim ? 0.35 : 1)
  }

  static func medal(_ metal: Metal, dim: Bool) -> some View {
    Canvas { ctx, sz in
      ctx.scaleBy(x: sz.width / 64, y: sz.height / 64)
      let (g, dark) = shade(metal.rawValue, mid: 0.55)
      let mid = Color(hex: metals[metal.rawValue]![1])
      var ribbon = Path()
      ribbon.move(to: CGPoint(x: 20, y: 2)); ribbon.addLine(to: CGPoint(x: 30, y: 2)); ribbon.addLine(to: CGPoint(x: 36, y: 24)); ribbon.addLine(to: CGPoint(x: 26, y: 24)); ribbon.closeSubpath()
      ribbon.move(to: CGPoint(x: 44, y: 2)); ribbon.addLine(to: CGPoint(x: 34, y: 2)); ribbon.addLine(to: CGPoint(x: 28, y: 24)); ribbon.addLine(to: CGPoint(x: 38, y: 24)); ribbon.closeSubpath()
      ctx.fill(ribbon, with: .color(Color(hex: metal == .elite ? 0x050608 : 0x1B1E25)))
      ctx.stroke(ribbon, with: .color(mid), lineWidth: 1.5)
      ctx.fill(Path(ellipseIn: CGRect(x: 13, y: 21, width: 38, height: 38)), with: .linearGradient(g, startPoint: .zero, endPoint: CGPoint(x: 64, y: 64)))
      ctx.stroke(Path(ellipseIn: CGRect(x: 18.5, y: 26.5, width: 27, height: 27)), with: .color(dark.opacity(0.7)), lineWidth: 2)
      var star = Path()
      let pts: [(CGFloat, CGFloat)] = [(32, 31), (34.8, 36.7), (41, 37.6), (36.5, 42), (37.6, 48.2), (32, 45.3), (26.4, 48.2), (27.5, 42), (23, 37.6), (29.2, 36.7)]
      star.move(to: CGPoint(x: pts[0].0, y: pts[0].1)); for p in pts.dropFirst() { star.addLine(to: CGPoint(x: p.0, y: p.1)) }; star.closeSubpath()
      ctx.fill(star, with: .color(dark.opacity(0.85)))
      var shine = Path(); shine.addArc(center: CGPoint(x: 32, y: 40), radius: 14, startAngle: .degrees(180), endAngle: .degrees(235), clockwise: false)
      ctx.stroke(shine, with: .color(.white.opacity(0.6)), style: StrokeStyle(lineWidth: 2.5, lineCap: .round))
    }
    .saturation(dim ? 0 : 1).opacity(dim ? 0.35 : 1)
  }

  static func badge(_ mark: String, dim: Bool) -> some View {
    Canvas { ctx, sz in
      ctx.scaleBy(x: sz.width / 64, y: sz.height / 64)
      func hex(_ r: CGFloat) -> Path {
        var p = Path(); p.move(to: CGPoint(x: 32, y: 32 - r))
        for (x, y) in [(32 + r, 32 - r / 2), (32 + r, 32 + r / 2), (32, 32 + r), (32 - r, 32 + r / 2), (32 - r, 32 - r / 2)] as [(CGFloat, CGFloat)] { p.addLine(to: CGPoint(x: x, y: y)) }
        p.closeSubpath(); return p
      }
      let g = Gradient(stops: [.init(color: Color(hex: 0xECFF8F), location: 0), .init(color: Color(hex: 0xD6FF29), location: 0.6), .init(color: Color(hex: 0x7E9A00), location: 1)])
      ctx.fill(hex(28), with: .linearGradient(g, startPoint: CGPoint(x: 0, y: 4), endPoint: CGPoint(x: 0, y: 60)))
      ctx.fill(hex(22), with: .color(Color(hex: 0x050608)))
      ctx.draw(Text(mark).font(.system(size: mark.count > 2 ? 13 : 17, weight: .black)).foregroundColor(Color(hex: 0xD6FF29)), at: CGPoint(x: 32, y: 32))
    }
    .saturation(dim ? 0 : 1).opacity(dim ? 0.35 : 1)
  }
}
