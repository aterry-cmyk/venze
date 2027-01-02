import SwiftUI
import VenzeKit

/// Cerca, the website's /nearby: courts in an area (paid and free), the games being organized there, and official events.
/// The area starts on the player's own place and can be changed (country → region → city or district).
struct NearbyScreen: View {
  enum Tab: Hashable { case courts, games, events }
  @Environment(AppModel.self) private var app
  @State var tab: Tab = .courts
  @State private var country = ""
  @State private var state = ""
  @State private var area = ""
  @State private var kind: String?
  @State private var courts: [CourtListing] = []
  @State private var games: [Game] = []
  @State private var events: [Tournament] = []
  @State private var picking = false
  @State private var opened: CourtListing?
  @State private var loading = true
  @State private var error: String?

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 14) {
        Text(t("CERCA")).font(Theme.display(44)).accessibilityAddTraits(.isHeader)
        Segmented(options: [(Tab.courts, t("Canchas")), (.games, t("Partidos")), (.events, t("Eventos"))], selection: $tab)
        Button { picking = true } label: {
          HStack {
            Image(systemName: "mappin.and.ellipse").foregroundStyle(Theme.lime)
            Text([area, regionName].filter { !$0.isEmpty }.joined(separator: " · ")).font(.system(size: 15, weight: .semibold)).lineLimit(1)
            Spacer()
            Text(t("Cambiar")).font(.caption.weight(.bold)).foregroundStyle(Theme.muted)
          }
          .padding(14).background(GlassFill(), in: RoundedRectangle(cornerRadius: 16)).overlay(RoundedRectangle(cornerRadius: 16).strokeBorder(Theme.edge))
        }
        .buttonStyle(.plain)
        if let e = error { Notice(text: e) }
        switch tab {
        case .courts: courtList
        case .games: gameList
        case .events: eventList
        }
      }
      .padding(.horizontal, 16).padding(.bottom, 24)
    }
    .venzeScreen()
    .navigationBarTitleDisplayMode(.inline)
    .sheet(isPresented: $picking) {
      NavigationStack {
        Form { AreaPickerView(country: $country, state: $state, area: $area).glassRow() }
          .venzeScreen()
          .navigationTitle(t("Dónde")).navigationBarTitleDisplayMode(.inline)
          .toolbar { ToolbarItem(placement: .confirmationAction) { Button(t("Listo")) { picking = false; Task { await load() } } } }
      }
      .presentationDetents([.medium, .large])
    }
    .sheet(item: $opened) { c in
      CourtSheet(court: NearbyCourt(id: c.id, name: c.name, lat: c.lat, lng: c.lng, surface: c.surface ?? "", lit: false, distanceM: 0, upcoming: c.upcoming), showDistance: false)
    }
    .task {
      if country.isEmpty, let p = app.me?.profile { country = p.country; state = p.state ?? ""; area = p.area ?? "" }
      await load()
    }
    .onChange(of: tab) { Task { await load() } }
    .onChange(of: kind) { Task { await load() } }
  }

  private var regionName: String { Region.of(country).name }

  @ViewBuilder private var courtList: some View {
    HStack(spacing: 8) {
      Chip(text: t("Todas"), on: kind == nil) { kind = nil }
      Chip(text: t("Pagadas"), on: kind == "paid") { kind = "paid" }
      Chip(text: t("Gratis"), on: kind == "free") { kind = "free" }
    }
    if loading { ProgressView().tint(Theme.lime).frame(maxWidth: .infinity).padding(.top, 20) }
    else if courts.isEmpty { Card { Text(t("Aún no hay canchas aquí. ¿Conoces una? Agrégala.")).foregroundStyle(Theme.muted) } }
    ForEach(courts) { c in
      Button { opened = c } label: {
        HStack(spacing: 0) {
          Image(courtPhoto(c.id.uuidString.lowercased())).resizable().scaledToFill().frame(width: 96, height: 92).clipShape(RoundedRectangle(cornerRadius: 13, style: .continuous))
          VStack(alignment: .leading, spacing: 4) {
            HStack(spacing: 6) {
              Text(c.name).font(.system(size: 15, weight: .bold)).lineLimit(1)
              if c.verified == false { Pill(text: t("por confirmar")) }
            }
            Text([c.district, Surface.name(c.surface), c.sizes.map { $0.map(Mode.name).joined(separator: ", ") }].compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: " · "))
              .font(.caption).foregroundStyle(Theme.muted).lineLimit(2)
            HStack {
              Text(c.kind == "free" ? t("Gratis") : c.priceHour.flatMap { Region.of(country).money($0) }.map { t("\($0)/hora") } ?? t("Pagada"))
                .font(.system(size: 13, weight: .bold)).foregroundStyle(Theme.lime)
              Spacer()
              if c.upcoming > 0 { Label(t("\(c.upcoming) partidos por jugar"), systemImage: "sportscourt").font(.caption.weight(.semibold)).foregroundStyle(Theme.muted) }
            }
          }
          .padding(.leading, 12).padding(.trailing, 6)
        }
        .padding(6)
        .background(GlassFill(), in: RoundedRectangle(cornerRadius: 18, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).strokeBorder(Theme.edge))
      }
      .buttonStyle(.plain)
    }
  }

  @ViewBuilder private var gameList: some View {
    if loading { ProgressView().tint(Theme.lime).frame(maxWidth: .infinity).padding(.top, 20) }
    else if games.isEmpty {
      Card {
        VStack(alignment: .leading, spacing: 10) {
          Text(t("No hay partidos abiertos por ahora. Organiza uno y compártelo en tu grupo.")).foregroundStyle(Theme.muted)
          Button(t("Organizar")) { app.tab = .organize }.buttonStyle(PrimaryButton(arrow: true, small: true))
        }
      }
    }
    ForEach(games) { g in
      NavigationLink { GameView(id: g.id) } label: { GameCard(game: g, region: Region.of(country), inIt: app.me.map { g.has($0.id) } ?? false) }.buttonStyle(.plain)
    }
  }

  @ViewBuilder private var eventList: some View {
    if loading { ProgressView().tint(Theme.lime).frame(maxWidth: .infinity).padding(.top, 20) }
    else if events.isEmpty { Card { Text(t("No hay eventos oficiales ahora. Te avisamos cuando abra el próximo.")).foregroundStyle(Theme.muted) } }
    ForEach(events) { ev in
      NavigationLink { TournamentScreen(id: ev.id) } label: { CupCard(event: ev) }.buttonStyle(.plain)
    }
  }

  private func load() async {
    guard !country.isEmpty else { return }
    loading = true
    do {
      switch tab {
      case .courts: courts = try await app.api.courts(country: country, state: state, district: area, kind: kind)
      case .games: games = try await app.api.games(country: country, state: state, district: area)
      case .events: events = try await app.api.tournaments().filter { $0.official && ["registration", "bracket"].contains($0.status) }
      }
      error = nil
    } catch { self.error = VenzeError.from(error).message }
    loading = false
  }
}
