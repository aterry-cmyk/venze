import SwiftUI
import VenzeKit

/// The five tabs, the same as the website's bar.
struct MainTabs: View {
  @Environment(AppModel.self) private var app

  var body: some View {
    @Bindable var app = app
    // the system bar is hidden; the website's floating glass bar sits over every tab
    TabView(selection: $app.tab) {
      FeedView().toolbar(.hidden, for: .tabBar).tag(AppModel.Tab.feed)   // the video runs under the bar, like the website
      PlayView().tabSpace().tag(AppModel.Tab.play)
      CreateGameView().tabSpace().tag(AppModel.Tab.organize)
      TeamView().tabSpace().tag(AppModel.Tab.team)
      ProfileView().tabSpace().tag(AppModel.Tab.profile)
    }
    .overlay(alignment: .bottom) { VenzeTabBar(tab: $app.tab) }
    .ignoresSafeArea(.keyboard)
    .onChange(of: app.tab) { Haptic.tap() }
    // a tapped notification opens its screen here
    .sheet(item: $app.opened) { PushTarget(link: $0) }
    #if DEBUG
    // the cloud build's screenshot script opens a screen with -VenzeOpen <name>
    .sheet(isPresented: .constant(DebugScreen.names.contains(app.debugOpen ?? ""))) { DebugScreen(name: app.debugOpen ?? "") }
    #endif
  }
}

/// The website's bottom bar: dark glass pill, five tabs, the lime rounded-square "+" (Organizar) in the middle.
struct VenzeTabBar: View {
  @Binding var tab: AppModel.Tab
  var body: some View {
    HStack(spacing: 0) {
      item(.feed, "play.rectangle", t("Feed"))
      item(.play, "sportscourt", t("Partidos"))
      Button { tab = .organize } label: {
        Image(systemName: "plus").font(.system(size: 24, weight: .heavy))
          .foregroundStyle(Theme.onLime)
          .frame(width: 52, height: 52)
          .background(Theme.lime, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
          .overlay(RoundedRectangle(cornerRadius: 16, style: .continuous).strokeBorder(.white.opacity(0.35), lineWidth: 1))
          .shadow(color: Theme.lime.opacity(0.7), radius: 14, y: 8)
          .padding(4)
          .background(Theme.lime.opacity(0.12), in: RoundedRectangle(cornerRadius: 20, style: .continuous))
      }
      .frame(maxWidth: .infinity)
      .accessibilityLabel(t("Organizar"))
      .accessibilityAddTraits(tab == .organize ? .isSelected : [])
      item(.team, "person.3", t("Equipo"))
      item(.profile, "person.crop.circle", t("Perfil"))
    }
    .padding(.horizontal, 6)
    .frame(height: 72)
    .background(.ultraThinMaterial, in: RoundedRectangle(cornerRadius: 26, style: .continuous))
    .background(Theme.s1.opacity(0.82), in: RoundedRectangle(cornerRadius: 26, style: .continuous))
    .overlay(RoundedRectangle(cornerRadius: 26, style: .continuous).strokeBorder(Theme.edge))
    .shadow(color: .black.opacity(0.6), radius: 20, y: 10)
    .padding(.horizontal, 12)
    .padding(.bottom, 4)
  }

  private func item(_ t: AppModel.Tab, _ icon: String, _ label: String) -> some View {
    let on = tab == t
    return Button { tab = t } label: {
      VStack(spacing: 4) {
        Image(systemName: on ? icon + ".fill" : icon).font(.system(size: 20, weight: .semibold)).frame(height: 24)
        Text(label).font(.system(size: 11, weight: .semibold)).lineLimit(1).minimumScaleFactor(0.8)
      }
      .foregroundStyle(on ? Theme.lime : Color(hex: 0x7C8077))
      .frame(maxWidth: .infinity, minHeight: 56)
      .contentShape(Rectangle())
    }
    .buttonStyle(.plain)
    .accessibilityAddTraits(on ? .isSelected : [])
  }
}

extension View {
  /// Room at the bottom of a tab for the floating bar, and the system bar hidden.
  func tabSpace() -> some View {
    toolbar(.hidden, for: .tabBar).safeAreaInset(edge: .bottom) { Color.clear.frame(height: 84) }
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
