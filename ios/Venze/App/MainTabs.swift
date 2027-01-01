import SwiftUI
import VenzeKit

/// The five tabs, the same as the website's bar.
struct MainTabs: View {
  @Environment(AppModel.self) private var app

  var body: some View {
    @Bindable var app = app
    TabView(selection: $app.tab) {
      FeedView()
        .tabItem { Label(t("Feed"), systemImage: "play.rectangle.on.rectangle.fill") }
        .tag(AppModel.Tab.feed)
      PlayView()
        .tabItem { Label(t("Partidos"), systemImage: "soccerball") }
        .tag(AppModel.Tab.play)
      CreateGameView()
        .tabItem { Label(t("Organizar"), systemImage: "plus.circle.fill") }
        .tag(AppModel.Tab.organize)
      TeamView()
      .tabItem { Label(t("Equipo"), systemImage: "person.3.fill") }
      .tag(AppModel.Tab.team)
      ProfileView()
        .tabItem { Label(t("Perfil"), systemImage: "person.crop.circle.fill") }
        .tag(AppModel.Tab.profile)
    }
    .onChange(of: app.tab) { Haptic.tap() }
    // a tapped notification opens its screen here
    .sheet(item: $app.opened) { PushTarget(link: $0) }
    #if DEBUG
    // the cloud build's screenshot script opens a screen with -VenzeOpen <name>
    .sheet(isPresented: .constant(DebugScreen.names.contains(app.debugOpen ?? ""))) { DebugScreen(name: app.debugOpen ?? "") }
    #endif
  }
}

#if DEBUG
/// The first tournament's page (debug builds only, for the screenshot script).
private struct FirstTournament: View {
  @Environment(AppModel.self) private var app
  @State private var id: UUID?
  var body: some View {
    Group { if let id { TournamentScreen(id: id) } else { ProgressView() } }
      .task { id = (try? await app.api.tournaments())?.first?.id }
  }
}

/// Only in debug builds: screens the screenshot script opens directly.
struct DebugScreen: View {
  static let names: Set<String> = ["tournaments", "tournament", "ranking", "notifications", "progress", "avatar", "howto", "goals"]
  let name: String
  var body: some View {
    NavigationStack {
      switch name {
      case "tournaments": ChampionshipsScreen()
      case "tournament": FirstTournament()
      case "ranking": RankingScreen()
      case "notifications": NotificationsScreen()
      case "progress": ProgressScreen()
      case "avatar": AvatarEditorScreen()
      case "goals": ChallengesScreen()
      default: HowItWorksScreen()
      }
    }
  }
}
#endif
