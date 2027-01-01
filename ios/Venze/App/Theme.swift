import SwiftUI
import VenzeKit
import UIKit

/// Venze's look on iPhone: near-black, lime accent, heavy condensed italic titles (Archivo, like the website) and the
/// system font for everything you read.
enum Theme {
  static let bg = Color(hex: 0x050605)
  static let s1 = Color(hex: 0x0E100D)
  static let s2 = Color(hex: 0x151813)
  static let s3 = Color(hex: 0x1E221B)
  static let line = Color.white.opacity(0.08)
  static let line2 = Color.white.opacity(0.14)
  static let text = Color.white
  static let muted = Color(hex: 0xA3A79E)
  static let muted2 = Color(hex: 0x6E7269)
  static let lime = Color(hex: 0xD4FF3A)
  static let onLime = Color(hex: 0x0A0C08)
  static let good = Color(hex: 0x5BE584)
  static let bad = Color(hex: 0xFF6B6B)

  /// Titles: "PARTIDOS", "TU PRÓXIMO PARTIDO".
  static func display(_ size: CGFloat, italic: Bool = true) -> Font {
    .custom(italic ? "VenzeDisplay-Italic" : "VenzeDisplay-Regular", size: size, relativeTo: size > 28 ? .largeTitle : .title2)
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

/// The lime pill button.
struct PrimaryButton: ButtonStyle {
  var busy = false
  func makeBody(configuration: Configuration) -> some View {
    ZStack {
      configuration.label.opacity(busy ? 0 : 1)
      if busy { ProgressView().tint(Theme.onLime) }
    }
    .font(.system(size: 17, weight: .bold))
    .foregroundStyle(Theme.onLime)
    .frame(maxWidth: .infinity, minHeight: 54)
    .background(Theme.lime, in: Capsule())
    .scaleEffect(configuration.isPressed ? 0.97 : 1)
    .opacity(configuration.isPressed ? 0.9 : 1)
    .animation(.spring(response: 0.25, dampingFraction: 0.7), value: configuration.isPressed)
  }
}

/// The quieter outlined pill.
struct SecondaryButton: ButtonStyle {
  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .font(.system(size: 16, weight: .semibold))
      .foregroundStyle(Theme.text)
      .frame(maxWidth: .infinity, minHeight: 50)
      .background(Theme.s2, in: Capsule())
      .overlay(Capsule().strokeBorder(Theme.line2))
      .scaleEffect(configuration.isPressed ? 0.97 : 1)
      .animation(.spring(response: 0.25, dampingFraction: 0.7), value: configuration.isPressed)
  }
}

/// A glass card with a bright edge.
struct Card<Content: View>: View {
  var padding: CGFloat = 16
  @ViewBuilder var content: Content
  var body: some View {
    content
      .padding(padding)
      .frame(maxWidth: .infinity, alignment: .leading)
      .background(
        LinearGradient(colors: [Color.white.opacity(0.07), Color.white.opacity(0.025), Color.white.opacity(0.04)], startPoint: .top, endPoint: .bottom),
        in: RoundedRectangle(cornerRadius: 22, style: .continuous))
      .overlay(RoundedRectangle(cornerRadius: 22, style: .continuous).strokeBorder(Color.white.opacity(0.12)))
  }
}

/// A small section heading with the lime dash, like the website's.
struct SectionTitle: View {
  let text: String
  var body: some View {
    HStack(spacing: 8) {
      Rectangle().fill(Theme.lime).frame(width: 10, height: 2)
      Text(text.uppercased()).font(.system(size: 11, weight: .bold)).tracking(1.8).foregroundStyle(Theme.muted)
    }
    .frame(maxWidth: .infinity, alignment: .leading)
    .padding(.top, 10)
  }
}

/// A rounded tag: "5 vs 5", "S/ 12 c/u", "Sintético".
struct Pill: View {
  let text: String
  var accent = false
  var body: some View {
    Text(text)
      .font(.system(size: 12, weight: .semibold))
      .padding(.horizontal, 10).padding(.vertical, 5)
      .foregroundStyle(accent ? Theme.onLime : Theme.text)
      .background(accent ? AnyShapeStyle(Theme.lime) : AnyShapeStyle(Theme.s3), in: Capsule())
  }
}

/// A round initials badge (the 3D avatar is drawn by the website for now).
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

/// Venze's dark look for every screen.
struct VenzeScreen: ViewModifier {
  func body(content: Content) -> some View {
    content
      .scrollContentBackground(.hidden)
      .background(Theme.bg.ignoresSafeArea())
      // the bar's colour and title font come from the app-wide appearance (VenzeApp): a per-screen
      // toolbarBackground would replace it and drop the Venze title face
  }
}
extension View {
  func venzeScreen() -> some View { modifier(VenzeScreen()) }
}
