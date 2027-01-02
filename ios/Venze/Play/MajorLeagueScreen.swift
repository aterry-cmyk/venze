import SwiftUI
import VenzeKit

/// Major League: the website's /league for Major players, and its /league/invite for everyone else
/// (the invitation to accept, or what it takes to get there).
struct MajorLeagueScreen: View {
  @Environment(AppModel.self) private var app
  @State private var invited = false
  @State private var seasons: [Tournament] = []
  @State private var busy = false
  @State private var error: String?
  @State private var loaded = false

  private var major: Bool { app.me?.stats.platinum == true }

  var body: some View {
    ScrollView {
      if major { league } else { invite }
    }
    .venzeScreen()
    .navigationBarTitleDisplayMode(.inline)
    .task { await load() }
  }

  private var league: some View {
    VStack(alignment: .leading, spacing: 14) {
      Text(t("MAJOR LEAGUE")).font(Theme.display(44)).accessibilityAddTraits(.isHeader)
      Text(t("La Major League Venze abre en 2028: torneos locales, regionales e internacionales con árbitros verificados. Tu equipo se inscribe aquí cuando abra."))
        .font(.subheadline).foregroundStyle(Theme.muted)
      if loaded && seasons.isEmpty {
        Card {
          VStack(spacing: 10) {
            Image("Trophy").resizable().scaledToFit().frame(width: 90)
            Text(t("La primera temporada aún no abre. Te avisaremos.")).foregroundStyle(Theme.muted).multilineTextAlignment(.center)
          }
          .frame(maxWidth: .infinity)
        }
      }
      if !seasons.isEmpty {
        Card(padding: 0) {
          VStack(spacing: 0) {
            ForEach(seasons) { s in
              NavigationLink { TournamentScreen(id: s.id) } label: {
                HStack { Text(s.name).font(.system(size: 15, weight: .bold)); Spacer(); Pill(text: tr(s.status), accent: true) }.padding(14)
              }
              .buttonStyle(.plain)
              if s.id != seasons.last?.id { Divider().overlay(Theme.edge) }
            }
          }
        }
      }
    }
    .padding(16)
  }

  private var invite: some View {
    VStack(spacing: 14) {
      Text(invited ? t("ESTÁS INVITADO") : t("TODAVÍA NO")).font(.system(size: 12, weight: .bold)).tracking(3).foregroundStyle(Theme.muted).padding(.top, 30)
      Image("ShieldChrome").resizable().scaledToFit().frame(width: 260)
        .shadow(color: Color(hex: Tier.major.hex).opacity(0.6), radius: 40)
      Text(t("MAJOR LEAGUE")).font(Theme.display(48))
      Text(invited ? t("Llegaste a lo más alto. Major es el último nivel: la Major League Venze abre en 2028 con torneos locales, regionales e internacionales, árbitros verificados y fichajes para las grandes competencias.")
                   : t("Llega al nivel 50 (Legend) y suma 2.000 puntos más, o recibe una invitación de Venze."))
        .font(.subheadline).foregroundStyle(Theme.muted).multilineTextAlignment(.center).frame(maxWidth: 320)
      if let e = error { Notice(text: e) }
      if invited {
        Button { Task { await accept() } } label: { Text(t("Aceptar invitación")) }.buttonStyle(PrimaryButton(busy: busy)).disabled(busy).padding(.top, 10)
      } else {
        NavigationLink { ProgressScreen() } label: { Text(t("Ver tu camino")) }.buttonStyle(SecondaryButton()).padding(.top, 10)
      }
    }
    .padding(.horizontal, 24).padding(.bottom, 30)
    .frame(maxWidth: .infinity)
  }

  private func load() async {
    guard let me = app.me else { return }
    if major { seasons = (try? await app.api.leagueSeasons()) ?? [] } else { invited = await app.api.majorInvited(me.id) }
    loaded = true
  }

  private func accept() async {
    busy = true
    do { try await app.api.acceptMajor(); Haptic.success(); await app.reload(); await load() }
    catch { self.error = VenzeError.from(error).message; Haptic.error() }
    busy = false
  }
}
