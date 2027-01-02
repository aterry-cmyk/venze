import SwiftUI
import VenzeKit

/// The five tabs, the same as the website's bar.
struct MainTabs: View {
  @Environment(AppModel.self) private var app
  @Environment(\.scenePhase) private var phase
  @State private var levelUp: VenzeNotification?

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
    // a level-up celebrates itself once, like the website's LevelUpMoment
    .overlay { if let up = levelUp, let me = app.me { LevelUpMoment(notice: up, stats: me.stats) { withAnimation { levelUp = nil }; Task { await app.api.markNotificationRead(up.id) } } } }
    .task(id: app.me?.stats.level) { await checkLevelUp() }
    .onChange(of: phase) { _, p in if p == .active { Task { await checkLevelUp() } } }
    // a tapped notification opens its screen here
    .sheet(item: $app.opened) { PushTarget(link: $0) }
    #if DEBUG
    // the cloud build's screenshot script opens a screen with -VenzeOpen <name>
    .sheet(isPresented: .constant(DebugScreen.names.contains(app.debugOpen ?? ""))) { DebugScreen(name: app.debugOpen ?? "") }
    #endif
  }

  private func checkLevelUp() async {
    guard levelUp == nil, let me = app.me, let up = await app.api.pendingLevelUp(me.id) else { return }
    withAnimation(.spring(response: 0.5, dampingFraction: 0.7)) { levelUp = up }
  }
}

/// Level up: the tier shield pops in with a shockwave and rays, the new level counts up (the website's LevelUpMoment).
struct LevelUpMoment: View {
  let notice: VenzeNotification
  let stats: PlayerStats
  var close: () -> Void
  @Environment(\.accessibilityReduceMotion) private var still
  @State private var shown = false
  @State private var spin = false
  @State private var count = 0

  private var tier: Tier { Tier.forLevel(stats.level, platinum: stats.platinum) }
  private var newTier: Bool { (notice.body ?? "").contains("tier") }
  /// The website's shield per tier: which image and how far its colour is turned.
  private var shield: (String, Double) { Self.shield(for: tier) }
  static func shield(for tier: Tier) -> (String, Double) {
    switch tier {
    case .rookie: ("ShieldGraphite", 0)
    case .street: ("ShieldFire", 62)
    case .pro: ("ShieldFire", 195)
    case .elite: ("ShieldFire", 0)
    case .legend: ("ShieldFire", 28)
    case .major: ("ShieldChrome", 0)
    }
  }

  var body: some View {
    ZStack {
      Color.black.opacity(0.82).ignoresSafeArea()
      // turning rays in the tier colour
      AngularGradient(colors: Array(repeating: [Color(hex: tier.hex).opacity(0.35), .clear], count: 12).flatMap { $0 }, center: .center)
        .frame(width: 900, height: 900).mask(RadialGradient(colors: [.white, .clear], center: .center, startRadius: 40, endRadius: 420))
        .rotationEffect(.degrees(spin ? 360 : 0)).opacity(shown ? 1 : 0).allowsHitTesting(false)
      VStack(spacing: 14) {
        ZStack {
          Circle().strokeBorder(Color(hex: tier.hex), lineWidth: 3).frame(width: 240, height: 240)
            .scaleEffect(shown ? 1.8 : 0.4).opacity(shown ? 0 : 0.9)
          Image(shield.0).resizable().scaledToFit().frame(width: 260).hueRotation(.degrees(shield.1))
            .shadow(color: Color(hex: tier.hex).opacity(0.6), radius: 40)
          VStack(spacing: 0) {
            Text(t("NIVEL")).font(Theme.display(36))
            Text(stats.platinum ? "∞" : "\(count)").font(.system(size: 76, weight: .black, design: .rounded)).monospacedDigit()
              .foregroundStyle(LinearGradient(colors: [.white, Color(hex: tier.hex)], startPoint: .top, endPoint: .bottom))
              .contentTransition(.numericText(value: Double(count)))
          }
          .offset(y: 24)
        }
        .scaleEffect(shown ? 1 : 0.3).opacity(shown ? 1 : 0)
        Text(newTier ? t("Desbloqueaste \(tier.name)") : t("Nivel \(stats.level)")).font(Theme.display(28))
          .opacity(shown ? 1 : 0).offset(y: shown ? 0 : 20)
        if newTier { Text(t("Tu tarjeta cambia de color. Hay formatos nuevos.")).font(.subheadline).foregroundStyle(Theme.muted).opacity(shown ? 1 : 0) }
        Text(t("Toca para seguir")).font(.caption).foregroundStyle(Theme.muted2).padding(.top, 20).opacity(shown ? 1 : 0)
      }
      .padding(24)
    }
    .contentShape(Rectangle())
    .onTapGesture(perform: close)
    .accessibilityElement(children: .combine)
    .accessibilityLabel(t("Subiste de nivel"))
    .accessibilityAddTraits(.isModal)
    .accessibilityAction(named: t("Cerrar"), close)
    .transition(.opacity)
    .task {
      count = max(0, stats.level - 1)
      Haptic.success()
      withAnimation(still ? nil : .spring(response: 0.6, dampingFraction: 0.6)) { shown = true }
      if !still { withAnimation(.linear(duration: 30).repeatForever(autoreverses: false)) { spin = true } }
      try? await Task.sleep(for: .milliseconds(still ? 0 : 500))
      withAnimation(.easeOut(duration: 0.7)) { count = stats.level }
      try? await Task.sleep(for: .seconds(4.2))
      if !Task.isCancelled { close() }
    }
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
