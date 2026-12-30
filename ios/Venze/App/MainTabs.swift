import SwiftUI
import VenzeKit

/// The five tabs, the same as the website's bar.
struct MainTabs: View {
  @Environment(AppModel.self) private var app

  var body: some View {
    @Bindable var app = app
    TabView(selection: $app.tab) {
      FeedView()
        .tabItem { Label("Feed", systemImage: "play.rectangle.on.rectangle.fill") }
        .tag(AppModel.Tab.feed)
      PlayView()
        .tabItem { Label("Partidos", systemImage: "soccerball") }
        .tag(AppModel.Tab.play)
      CreateGameView()
        .tabItem { Label("Organizar", systemImage: "plus.circle.fill") }
        .tag(AppModel.Tab.organize)
      NavigationStack {
        WebScreen(path: "/crew")
          .navigationTitle("Equipo")
          .navigationBarTitleDisplayMode(.inline)
      }
      .tabItem { Label("Equipo", systemImage: "person.3.fill") }
      .tag(AppModel.Tab.team)
      ProfileView()
        .tabItem { Label("Perfil", systemImage: "person.crop.circle.fill") }
        .tag(AppModel.Tab.profile)
    }
    .onChange(of: app.tab) { Haptic.tap() }
  }
}
