import SwiftUI
import VenzeKit

/// Cómo funciona: the website's tutorial, one card per idea, swiped sideways.
struct HowItWorksScreen: View {
  struct Slide: Identifiable { let id: String; let kicker: String; let title: String; let body: String; let icon: String }
  static let slides = [
    Slide(id: "welcome", kicker: "Venze", title: t("FÚTBOL CON TU GENTE."),
          body: t("Encuentra canchas y partidos en tu ciudad, juega, vota al MVP y sube de nivel. Ya estamos en Perú, Estados Unidos, Colombia, Brasil y El Salvador."), icon: "soccerball"),
    Slide(id: "courts", kicker: t("01 · Canchas"), title: t("TU CANCHA, CERCA."),
          body: t("En Partidos, el mapa te muestra las canchas de tu zona: las pagadas con su precio por hora y las públicas gratis. ¿Falta una? Agrégala."), icon: "map.fill"),
    Slide(id: "organize", kicker: t("02 · Organiza"), title: t("ARMA EL PARTIDO."),
          body: t("Elige cancha y hora, y si es con pago o sin pago. Con pago, Venze divide la cancha entre todos y muestra cómo pagarte; sin pago, solo se juega. Compártelo por WhatsApp y la gente se apunta sola."), icon: "plus.circle.fill"),
    Slide(id: "checkin", kicker: t("03 · Check-in"), title: t("DEMUESTRA QUE FUISTE."),
          body: t("Haz check-in al llegar a la cancha. Tu celular mide la distancia una sola vez; nunca guardamos dónde estás. Si faltas, baja tu confiabilidad."), icon: "location.fill"),
    Slide(id: "vote", kicker: t("04 · Votación"), title: t("LA MAYORÍA DECIDE."),
          body: t("Al final, los que estuvieron en la cancha votan quién ganó y el MVP. Cuenta lo que dice la mitad o más. Sin capitanes, sin peleas."), icon: "hand.raised.fill"),
    Slide(id: "tiers", kicker: t("05 · Sube de nivel"), title: t("SUMA Y SUBE."),
          body: t("+30 por jugar, hasta +50 si ganas, +30 si te votan MVP. De Rookie a Legend en 50 niveles; Major abre la Major League Venze en 2028. Cada nivel cambia el color de tu tarjeta."), icon: "chart.line.uptrend.xyaxis"),
  ]
  /// Shown to a new player before their first setup, like the website's /tutorial; `done` carries on to the setup.
  var first = false
  var done: (() -> Void)?
  @State private var page = 0
  /// Counts as the "Mira cómo funciona Venze" first step, like the website's tour cookie.
  @AppStorage("venze.tourSeen") private var tourSeen = false
  @Environment(\.dismiss) private var dismiss

  private func finish() {
    tourSeen = true
    if let done { done() } else { dismiss() }
  }

  var body: some View {
    VStack(spacing: 20) {
      if first {
        HStack {
          Image("Mark").resizable().scaledToFit().frame(width: 34)
          Spacer()
          Button(t("Saltar"), action: finish).font(.subheadline.weight(.semibold)).foregroundStyle(Theme.muted)
        }
        .padding(.horizontal, 24).padding(.top, 8)
      }
      TabView(selection: $page) {
        ForEach(Array(Self.slides.enumerated()), id: \.element.id) { i, s in
          VStack(alignment: .leading, spacing: 16) {
            Image(systemName: s.icon).font(.system(size: 56)).foregroundStyle(Theme.lime)
              .frame(width: 110, height: 110).background(Theme.lime.opacity(0.12), in: RoundedRectangle(cornerRadius: 28))
            Text(s.kicker.uppercased()).font(.caption.weight(.bold)).tracking(1.6).foregroundStyle(Theme.muted)
            Text(s.title).font(Theme.display(44))
            Text(s.body).font(.body).foregroundStyle(Theme.muted)
            Spacer()
          }
          .padding(24).frame(maxWidth: .infinity, alignment: .leading).tag(i)
        }
      }
      .tabViewStyle(.page(indexDisplayMode: .always))
      Button(page == Self.slides.count - 1 ? t("¡A jugar!") : t("Siguiente")) {
        if page < Self.slides.count - 1 { withAnimation { page += 1 } } else { finish() }
        Haptic.tap()
      }
      .buttonStyle(PrimaryButton()).padding(.horizontal, 24).padding(.bottom, 16)
    }
    .background {
      // the website's tour sits on the tunnel plate
      Image("PlateTunnel").resizable().scaledToFill().opacity(0.35).ignoresSafeArea()
        .overlay(LinearGradient(colors: [Theme.bg.opacity(0.2), Theme.bg], startPoint: .top, endPoint: .bottom).ignoresSafeArea())
    }
    .venzeScreen()
    .navigationTitle(first ? "" : t("Cómo funciona")).navigationBarTitleDisplayMode(.inline)
    .onAppear { if !first { tourSeen = true } }
  }
}
