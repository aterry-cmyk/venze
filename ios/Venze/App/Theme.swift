import SwiftUI
import VenzeKit
import UIKit

/// Venze's look on iPhone, the website's "Venze concept" (app/globals.css v7): black, light beams in the player's tier
/// colour, glass cards with bright edges, action photos, heavy italic titles, glowing pill buttons.
enum Theme {
  static let bg = Color(hex: 0x050605)
  static let s1 = Color(hex: 0x0E100D)
  static let s2 = Color(hex: 0x151813)
  static let s3 = Color(hex: 0x1E221B)
  static let line = Color.white.opacity(0.08)
  static let line2 = Color.white.opacity(0.14)
  static let edge = Color.white.opacity(0.12)
  static let text = Color.white
  static let muted = Color(hex: 0xA3A79E)
  static let muted2 = Color(hex: 0x6E7269)
  static let good = Color(hex: 0x5BE584)
  static let bad = Color(hex: 0xFF6B6B)
  /// The accent: lime for new players, then the tier's colour, like the website. Views that read it redraw when it changes.
  @MainActor static var lime: Color { Accent.shared.color }
  /// Text on the accent.
  @MainActor static var onLime: Color { Accent.shared.on }

  /// Titles: "PARTIDOS", "TU PRÓXIMO PARTIDO".
  static func display(_ size: CGFloat, italic: Bool = true) -> Font {
    .custom(italic ? "VenzeDisplay-Italic" : "VenzeDisplay-Regular", size: size, relativeTo: size > 28 ? .largeTitle : .title2)
  }
}

/// The player's tier colour (the website's .app.t-* classes).
@MainActor @Observable final class Accent {
  static let shared = Accent()
  private(set) var color = Color(hex: 0xD4FF3A)
  private(set) var on = Color(hex: 0x0A0C08)
  private var rgb: UInt32 = 0xD4FF3A

  func set(level: Int, platinum: Bool) {
    let (c, o): (UInt32, UInt32)
    switch Tier.forLevel(level, platinum: platinum) {
    case .street: (c, o) = (0x5EE6D2, 0x0A0C08)
    case .pro: (c, o) = (0x5B9BFF, 0x04122E)
    case .elite: (c, o) = (0xFF6A2B, 0x1A0700)
    case .legend: (c, o) = (0xF5C542, 0x1A1200)
    case .major: (c, o) = (0xC7B5FF, 0x120A2E)
    default: (c, o) = (0xD4FF3A, 0x0A0C08)
    }
    guard c != rgb else { return }
    rgb = c; color = Color(hex: c); on = Color(hex: o)
  }
}

extension Color {
  init(hex: UInt32, opacity: Double = 1) {
    self.init(.sRGB, red: Double((hex >> 16) & 0xFF) / 255, green: Double((hex >> 8) & 0xFF) / 255, blue: Double(hex & 0xFF) / 255, opacity: opacity)
  }
}

/// Taps you can feel.
enum Haptic {
  static func tap() { UIImpactFeedbackGenerator(style: .light).impactOccurred() }
  static func pop() { UIImpactFeedbackGenerator(style: .medium).impactOccurred() }
  static func success() { UINotificationFeedbackGenerator().notificationOccurred(.success) }
  static func error() { UINotificationFeedbackGenerator().notificationOccurred(.error) }
}

// MARK: - Background

/// The website's background: a soft light in the tier colour at the top, and long diagonal light beams (a wide soft band
/// with a thin bright line beside it, rising to the right at about 40°) that drift slowly. Still under Reduce Motion.
struct VenzeBackground: View {
  @Environment(\.accessibilityReduceMotion) private var reduce
  @State private var drift = false
  private struct Beam { let y: CGFloat; let band: CGFloat; let line: CGFloat; let opacity: Double; let move: CGFloat }
  private let beams = [Beam(y: 0.10, band: 90, line: 2, opacity: 0.55, move: 18), Beam(y: 0.46, band: 70, line: 1.5, opacity: 0.35, move: 26),
                       Beam(y: 0.82, band: 110, line: 2.5, opacity: 0.45, move: 20)]

  var body: some View {
    GeometryReader { geo in
      let w = geo.size.width, h = geo.size.height
      ZStack {
        Theme.bg
        RadialGradient(colors: [Theme.lime.opacity(0.16), .clear], center: UnitPoint(x: 0.62, y: 0), startRadius: 0, endRadius: w * 0.9)
          .frame(height: 460).frame(maxHeight: .infinity, alignment: .top)
        ForEach(0..<beams.count, id: \.self) { i in
          let b = beams[i]
          beam(b, width: w * 2.2)
            .rotationEffect(.degrees(-40))
            .position(x: w * 0.5, y: h * b.y + (drift ? b.move : -b.move))
        }
      }
      .frame(width: w, height: h)
      .clipped()
    }
    .ignoresSafeArea()
    .allowsHitTesting(false)
    .onAppear {
      guard !reduce else { return }
      withAnimation(.easeInOut(duration: 9).repeatForever(autoreverses: true)) { drift = true }
    }
  }

  private func beam(_ b: Beam, width: CGFloat) -> some View {
    let fade = Gradient(stops: [.init(color: .clear, location: 0), .init(color: .white, location: 0.35), .init(color: .white, location: 0.65), .init(color: .clear, location: 1)])
    return ZStack(alignment: .top) {
      // the wide soft glow
      LinearGradient(colors: [.clear, Theme.lime.opacity(0.10 * b.opacity), .clear], startPoint: .top, endPoint: .bottom)
        .frame(height: b.band)
      // the thin bright line beside it
      Rectangle().fill(Theme.lime.opacity(0.55 * b.opacity)).frame(height: b.line).offset(y: b.band * 0.62).blur(radius: 0.6)
    }
    .frame(width: width, height: b.band)
    .mask(LinearGradient(gradient: fade, startPoint: .leading, endPoint: .trailing))
    .blendMode(.screen)
  }
}

// MARK: - Buttons

/// The lime pill: 54pt, glow under it, a light top edge, optionally the website's arrow.
struct PrimaryButton: ButtonStyle {
  var busy = false
  var arrow = false
  var small = false
  func makeBody(configuration: Configuration) -> some View {
    HStack(spacing: 6) {
      if busy { ProgressView().tint(Theme.onLime) }
      else {
        configuration.label
        if arrow { Image(systemName: "arrow.right").font(.system(size: small ? 13 : 15, weight: .bold)) }
      }
    }
    .font(.system(size: small ? 14 : 16, weight: .bold))
    .foregroundStyle(Theme.onLime)
    .padding(.horizontal, small ? 16 : 22)
    .frame(maxWidth: small ? nil : .infinity, minHeight: small ? 38 : 54)
    .background(Theme.lime, in: Capsule())
    .overlay(Capsule().strokeBorder(LinearGradient(colors: [.white.opacity(0.5), .clear], startPoint: .top, endPoint: .center), lineWidth: 1))
    .shadow(color: Theme.lime.opacity(configuration.isPressed ? 0.25 : 0.55), radius: 16, y: 10)
    .scaleEffect(configuration.isPressed ? 0.97 : 1)
    .animation(.spring(response: 0.25, dampingFraction: 0.7), value: configuration.isPressed)
  }
}

/// The glass pill.
struct SecondaryButton: ButtonStyle {
  var small = false
  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .font(.system(size: small ? 14 : 16, weight: .semibold))
      .foregroundStyle(Theme.text)
      .padding(.horizontal, small ? 16 : 22)
      .frame(maxWidth: small ? nil : .infinity, minHeight: small ? 38 : 54)
      .background(.ultraThinMaterial, in: Capsule())
      .background(Color.white.opacity(0.06), in: Capsule())
      .overlay(Capsule().strokeBorder(Theme.edge))
      .scaleEffect(configuration.isPressed ? 0.97 : 1)
      .animation(.spring(response: 0.25, dampingFraction: 0.7), value: configuration.isPressed)
  }
}

/// A round glass icon button (bell, settings, back).
struct IconButton: ButtonStyle {
  var size: CGFloat = 42
  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .font(.system(size: size * 0.42, weight: .semibold))
      .foregroundStyle(Theme.text)
      .frame(width: size, height: size)
      .background(.ultraThinMaterial, in: Circle())
      .background(Color.white.opacity(0.06), in: Circle())
      .overlay(Circle().strokeBorder(Theme.edge))
      .scaleEffect(configuration.isPressed ? 0.93 : 1)
  }
}

// MARK: - Cards

/// Dark glass with a bright top edge. `tier` adds the accent glow and border (the website's .card.tier).
struct Card<Content: View>: View {
  var padding: CGFloat = 16
  var tier = false
  var radius: CGFloat = 22
  @ViewBuilder var content: Content
  var body: some View {
    let shape = RoundedRectangle(cornerRadius: radius, style: .continuous)
    content
      .padding(padding)
      .frame(maxWidth: .infinity, alignment: .leading)
      .background(GlassFill(tier: tier), in: shape)
      .overlay(shape.strokeBorder(tier ? Theme.lime.opacity(0.45) : Theme.edge))
      .overlay(shape.inset(by: 1).stroke(LinearGradient(colors: [.white.opacity(0.10), .clear], startPoint: .top, endPoint: UnitPoint(x: 0.5, y: 0.08)), lineWidth: 1))
      .shadow(color: tier ? Theme.lime.opacity(0.28) : .black.opacity(0.6), radius: tier ? 18 : 24, y: tier ? 0 : 16)
  }
}

/// The glass fill, also used for list rows.
struct GlassFill: View {
  var tier = false
  var body: some View {
    ZStack {
      Theme.s1
      LinearGradient(stops: [.init(color: .white.opacity(0.07), location: 0), .init(color: .white.opacity(0.025), location: 0.45), .init(color: .white.opacity(0.04), location: 1)],
                     startPoint: .top, endPoint: .bottom)
      if tier { RadialGradient(colors: [Theme.lime.opacity(0.14), .clear], center: .topLeading, startRadius: 0, endRadius: 260) }
    }
  }
}

extension View {
  /// The glass fill behind a view, clipped to a shape (GlassFill is a view, not a colour, so it needs its own form).
  func background<S: Shape>(_ glass: GlassFill, in shape: S) -> some View {
    background { glass.clipShape(shape) }
  }
}

/// A photo card: the image, a dark fade to the bottom and a thin accent beam across it (the website's .hero).
struct PhotoCard<Content: View>: View {
  let image: String
  var height: CGFloat = 300
  @ViewBuilder var content: Content
  var body: some View {
    let shape = RoundedRectangle(cornerRadius: 26, style: .continuous)
    ZStack(alignment: .bottomLeading) {
      Color.clear.overlay { Image(image).resizable().scaledToFill() }.clipped()
      LinearGradient(stops: [.init(color: Theme.bg.opacity(0.05), location: 0.2), .init(color: Theme.bg.opacity(0.9), location: 0.92)], startPoint: .top, endPoint: .bottom)
      LinearGradient(stops: [.init(color: .clear, location: 0.6), .init(color: Theme.lime.opacity(0.18), location: 0.63), .init(color: .clear, location: 0.67)],
                     startPoint: .topLeading, endPoint: .bottomTrailing)
      content.padding(20).frame(maxWidth: .infinity, alignment: .leading)
    }
    .frame(height: height)
    .clipShape(shape)
    .overlay(shape.strokeBorder(Theme.edge))
    .shadow(color: .black.opacity(0.7), radius: 26, y: 18)
  }
}

/// The small pill over a photo ("NO HAY PARTIDOS EN MIRAFLORES TODAVÍA").
struct Kicker: View {
  let text: String
  var body: some View {
    Text(text.uppercased()).font(.system(size: 11, weight: .bold)).tracking(0.6).lineLimit(1)
      .foregroundStyle(Theme.lime)
      .padding(.horizontal, 11).frame(height: 26)
      .background(.ultraThinMaterial, in: Capsule())
      .overlay(Capsule().strokeBorder(Theme.lime.opacity(0.35)))
  }
}

// MARK: - Small parts

/// The website's section head: "Próximos partidos ········ Ver todos →".
struct SectionTitle: View {
  let text: String
  var action: String? = nil
  var tap: (() -> Void)? = nil
  var body: some View {
    HStack(alignment: .firstTextBaseline) {
      Text(text).font(.system(size: 18, weight: .bold)).foregroundStyle(Theme.text)
      Spacer()
      if let action, let tap {
        Button(action: tap) { HStack(spacing: 4) { Text(action); Image(systemName: "arrow.right") } }
          .font(.system(size: 13.5, weight: .semibold)).foregroundStyle(Theme.muted)
      }
    }
    .padding(.top, 18)
  }
}

/// A rounded tag: "5 vs 5", "S/ 12 c/u", "Abierto". `accent` is the tinted one.
struct Pill: View {
  let text: String
  var accent = false
  var body: some View {
    Text(text)
      .font(.system(size: 11.5, weight: .bold))
      .padding(.horizontal, 10).frame(height: 24)
      .foregroundStyle(accent ? Theme.lime : Theme.muted)
      .background(accent ? Theme.lime.opacity(0.14) : Color.white.opacity(0.06), in: Capsule())
      .overlay(Capsule().strokeBorder(accent ? Theme.lime.opacity(0.45) : Theme.edge))
  }
}

/// A choice pill; the chosen one is lime with a glow (the website's .chip).
struct Chip: View {
  let text: String
  var icon: String? = nil
  var on = false
  var action: () -> Void
  var body: some View {
    Button { action(); Haptic.tap() } label: {
      HStack(spacing: 6) {
        if let icon { Image(systemName: icon).font(.system(size: 13, weight: .semibold)) }
        Text(text).lineLimit(1)
      }
      .font(.system(size: 13.5, weight: .semibold))
      .padding(.horizontal, 15).frame(height: 36)
      .foregroundStyle(on ? Theme.onLime : Theme.text)
      .background(on ? AnyShapeStyle(Theme.lime) : AnyShapeStyle(Color.white.opacity(0.05)), in: Capsule())
      .overlay(Capsule().strokeBorder(on ? Theme.lime : Theme.edge))
      .shadow(color: on ? Theme.lime.opacity(0.5) : .clear, radius: 10)
    }
    .buttonStyle(.plain)
    .accessibilityAddTraits(on ? .isSelected : [])
  }
}

/// The website's segmented control: a glass track with the chosen option as a lime pill that slides.
struct Segmented<T: Hashable>: View {
  let options: [(value: T, label: String)]
  @Binding var selection: T
  @Namespace private var ns
  var body: some View {
    HStack(spacing: 0) {
      ForEach(0..<options.count, id: \.self) { i in
        let o = options[i], on = o.value == selection
        Button { withAnimation(.spring(response: 0.32, dampingFraction: 0.8)) { selection = o.value }; Haptic.tap() } label: {
          Text(o.label).font(.system(size: 14, weight: .semibold)).lineLimit(1).minimumScaleFactor(0.8)
            .foregroundStyle(on ? Theme.onLime : Theme.muted)
            .frame(maxWidth: .infinity, minHeight: 40)
            .background {
              if on { Capsule().fill(Theme.lime).shadow(color: Theme.lime.opacity(0.5), radius: 10).matchedGeometryEffect(id: "seg", in: ns) }
            }
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(on ? .isSelected : [])
      }
    }
    .padding(4)
    .background(Color.white.opacity(0.04), in: Capsule())
    .overlay(Capsule().strokeBorder(Theme.edge))
  }
}

/// A glowing progress bar (XP, levels).
struct GlowBar: View {
  var value: Double
  var total: Double = 1
  var height: CGFloat = 6
  var body: some View {
    let share = min(1, max(0, value / max(total, 0.0001)))
    GeometryReader { g in
      ZStack(alignment: .leading) {
        Capsule().fill(Color.white.opacity(0.08))
        Capsule().fill(Theme.lime).frame(width: max(height, g.size.width * share)).shadow(color: Theme.lime.opacity(0.6), radius: 6)
      }
    }
    .frame(height: height)
    .accessibilityElement()
    .accessibilityValue(Text("\(Int(share * 100))%"))
  }
}

/// A text field in the website's style: 54pt, glass, a lime ring while typing (`on`).
struct FieldStyle: ViewModifier {
  var on = false
  func body(content: Content) -> some View {
    content
      .font(.system(size: 16))
      .padding(.horizontal, 16).frame(minHeight: 54)
      .background(Color.white.opacity(0.04), in: RoundedRectangle(cornerRadius: 16, style: .continuous))
      .overlay(RoundedRectangle(cornerRadius: 16, style: .continuous).strokeBorder(on ? Theme.lime : Theme.edge, lineWidth: on ? 1.5 : 1))
      .shadow(color: on ? Theme.lime.opacity(0.18) : .clear, radius: 6)
      .animation(.easeOut(duration: 0.15), value: on)
  }
}

/// The same, following its own focus (for fields that don't track focus themselves).
struct SelfFocusedField: ViewModifier {
  @FocusState private var focused: Bool
  func body(content: Content) -> some View { content.focused($focused).modifier(FieldStyle(on: focused)) }
}

/// A round initials badge.
struct Initials: View {
  let name: String
  var size: CGFloat = 44
  var body: some View {
    Text(name.split(separator: " ").prefix(2).compactMap(\.first).map(String.init).joined().uppercased())
      .font(.system(size: size * 0.38, weight: .heavy))
      .foregroundStyle(Theme.onLime)
      .frame(width: size, height: size)
      .background(Theme.lime, in: Circle())
  }
}

/// The message under a form: red when something went wrong, green when it worked.
struct Notice: View {
  let text: String
  var ok = false
  var body: some View {
    // messages from the database and the server arrive in Spanish: shown in the player's language
    Label(tr(text), systemImage: ok ? "checkmark.circle.fill" : "exclamationmark.circle.fill")
      .font(.footnote.weight(.medium))
      .foregroundStyle(ok ? Theme.good : Theme.bad)
      .frame(maxWidth: .infinity, alignment: .leading)
      .transition(.opacity.combined(with: .move(edge: .top)))
  }
}

/// Venze's background on every screen.
struct VenzeScreen: ViewModifier {
  func body(content: Content) -> some View {
    content
      .scrollContentBackground(.hidden)
      .background(VenzeBackground())
      // the bar's colour and title font come from the app-wide appearance (VenzeApp): a per-screen
      // toolbarBackground would replace it and drop the Venze title face
  }
}
extension View {
  func venzeScreen() -> some View { modifier(VenzeScreen()) }
  func venzeField() -> some View { modifier(SelfFocusedField()) }
  /// A List or Form row in dark glass.
  func glassRow() -> some View { listRowBackground(GlassFill()) }
}
