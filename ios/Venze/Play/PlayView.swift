import SwiftUI
import VenzeKit

/// Partidos: your next games, the courts map, and open games near you.
struct PlayView: View {
  @Environment(AppModel.self) private var app
  @State private var mine: [Game] = []
  @State private var open: [Game] = []
  @State private var loading = true
  @State private var error: String?
  @State private var path: [Route] = []

  var body: some View {
    NavigationStack(path: $path) {
      ScrollView {
        VStack(alignment: .leading, spacing: 14) {
          header
          NavigationLink(value: Route.map) { mapCard }.buttonStyle(.plain)

          if !mine.isEmpty {
            SectionTitle(text: "Tus partidos")
            ForEach(mine) { g in NavigationLink(value: Route.game(g.id)) { GameRow(game: g, region: region, mine: true) }.buttonStyle(.plain) }
          }

          SectionTitle(text: placeTitle)
          if loading && open.isEmpty {
            ForEach(0..<3, id: \.self) { _ in RoundedRectangle(cornerRadius: 22).fill(Theme.s1).frame(height: 96).redacted(reason: .placeholder) }
          } else if open.isEmpty {
            Card {
              VStack(alignment: .leading, spacing: 10) {
                Text(error ?? "No hay partidos abiertos cerca todavía.").foregroundStyle(Theme.muted)
                Button("Organiza el primero") { app.tab = .organize }.buttonStyle(PrimaryButton())
              }
            }
          } else {
            ForEach(open) { g in NavigationLink(value: Route.game(g.id)) { GameRow(game: g, region: region, mine: false) }.buttonStyle(.plain) }
          }

          SectionTitle(text: "Más")
          LazyVGrid(columns: [GridItem(.flexible(), spacing: 12), GridItem(.flexible(), spacing: 12)], spacing: 12) {
            more("Campeonatos", "trophy.fill") { ChampionshipsScreen() }
            more("Ranking", "chart.bar.fill") { RankingScreen() }
            more("Avisos", "bell.fill") { NotificationsScreen() }
            more("Cómo funciona", "questionmark.circle.fill") { HowItWorksScreen() }
          }
        }
        .padding(.horizontal, 16)
        .padding(.bottom, 24)
      }
      .refreshable { await load() }
      .venzeScreen()
      .venzeRoutes()
    }
    .task {
      #if DEBUG
      if app.debugOpen == "map", path.isEmpty { path = [.map] }
      #endif
      await load()
    }
  }

  private var region: Region { app.me?.region ?? .of("PE") }
  private var placeTitle: String {
    if let a = app.me?.profile.area { return "Abiertos en \(a)" }
    return "Partidos abiertos"
  }

  private var header: some View {
    HStack(alignment: .firstTextBaseline) {
      VStack(alignment: .leading, spacing: 2) {
        Text("Hola, \(app.me?.profile.displayName.split(separator: " ").first.map(String.init) ?? "crack")").font(.subheadline).foregroundStyle(Theme.muted)
        Text("PARTIDOS").font(Theme.display(40))
      }
      Spacer()
      if let st = app.me?.stats {
        VStack(alignment: .trailing, spacing: 0) {
          Text("NIVEL").font(.system(size: 10, weight: .bold)).tracking(1.4).foregroundStyle(Theme.muted)
          Text("\(st.level)").font(Theme.display(34, italic: false)).foregroundStyle(Theme.lime)
        }
      }
    }
    .padding(.top, 8)
  }

  private var mapCard: some View {
    ZStack(alignment: .bottomLeading) {
      LinearGradient(colors: [Theme.lime.opacity(0.25), Theme.s2], startPoint: .topTrailing, endPoint: .bottomLeading)
      Image(systemName: "map.fill").font(.system(size: 90)).foregroundStyle(Theme.lime.opacity(0.18))
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topTrailing).padding(14)
      VStack(alignment: .leading, spacing: 4) {
        Text("CANCHAS CERCA").font(Theme.display(28))
        Text("Mira el mapa, elige una cancha y arma el partido.").font(.subheadline).foregroundStyle(Theme.muted)
      }
      .padding(18)
    }
    .frame(height: 150)
    .clipShape(RoundedRectangle(cornerRadius: 24, style: .continuous))
    .overlay(RoundedRectangle(cornerRadius: 24, style: .continuous).strokeBorder(Color.white.opacity(0.12)))
  }

  private func more<D: View>(_ title: String, _ icon: String, @ViewBuilder _ destination: @escaping () -> D) -> some View {
    NavigationLink(destination: destination()) {
      Card(padding: 14) {
        VStack(alignment: .leading, spacing: 10) {
          Image(systemName: icon).font(.title3).foregroundStyle(Theme.lime)
          Text(title).font(.subheadline.weight(.semibold)).foregroundStyle(Theme.text)
        }
      }
    }
    .buttonStyle(.plain)
  }

  private func load() async {
    guard let me = app.me else { return }
    loading = true
    do { open = try await app.api.openGames(for: me).filter { !$0.has(me.id) }; error = nil }
    catch { self.error = VenzeError.from(error).message }
    mine = (try? await app.api.myGames(me.id)) ?? []
    loading = false
  }
}

enum Route: Hashable {
  case map
  case game(UUID)
  case web(String, String)
}

/// A game in a list: when, where, how many are in, and the share of the court.
struct GameRow: View {
  let game: Game
  let region: Region
  let mine: Bool

  var body: some View {
    Card(padding: 14) {
      HStack(spacing: 14) {
        VStack(spacing: 0) {
          Text(region.dayLabel(game.startsAt).uppercased()).font(.system(size: 10, weight: .bold)).tracking(1).foregroundStyle(Theme.muted).lineLimit(1)
          Text(time).font(Theme.display(26, italic: false)).foregroundStyle(mine ? Theme.lime : Theme.text)
        }
        .frame(width: 74)
        VStack(alignment: .leading, spacing: 6) {
          Text(game.courts?.name ?? "Cancha").font(.headline).lineLimit(1)
          HStack(spacing: 6) {
            Pill(text: Mode.name(game.mode))
            if let share = game.perPlayer.flatMap({ region.money($0) }) { Pill(text: "\(share) c/u") } else { Pill(text: "Gratis") }
            if !game.ranked { Pill(text: "Amistoso") }
          }
        }
        Spacer(minLength: 0)
        VStack(spacing: 2) {
          Text("\(game.playerCount)\(game.capacity > 0 ? "/\(game.capacity)" : "")").font(Theme.display(20, italic: false))
          Text(game.isFull ? "lleno" : "jugadores").font(.caption2).foregroundStyle(Theme.muted)
        }
      }
    }
  }

  private var time: String {
    let f = DateFormatter()
    f.locale = Locale(identifier: "es")
    f.timeZone = TimeZone(identifier: region.timeZone)
    f.dateFormat = "h:mm"
    return f.string(from: game.startsAt)
  }
}

/// Where a link can lead, available in every tab's navigation stack.
struct VenzeRoutes: ViewModifier {
  @Environment(AppModel.self) private var app
  func body(content: Content) -> some View {
    content.navigationDestination(for: Route.self) { r in
      switch r {
      case .map: CourtsMapView()
      case .game(let id): GameView(id: id)
      case .web(let path, let title):
        WebScreen(path: path, onSessionChange: { Task { await app.reload() } })
          .navigationTitle(title).navigationBarTitleDisplayMode(.inline).venzeScreen()
      }
    }
  }
}
extension View {
  func venzeRoutes() -> some View { modifier(VenzeRoutes()) }
}
