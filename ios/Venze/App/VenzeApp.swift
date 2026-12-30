import SwiftUI
import VenzeKit

@main
struct VenzeApp: App {
  @State private var app = AppModel()

  init() {
    // the system bars in Venze's colours
    let tab = UITabBarAppearance()
    tab.configureWithOpaqueBackground()
    tab.backgroundColor = UIColor(Theme.bg)
    tab.shadowColor = UIColor(white: 1, alpha: 0.08)
    UITabBar.appearance().standardAppearance = tab
    UITabBar.appearance().scrollEdgeAppearance = tab
    let nav = UINavigationBarAppearance()
    nav.configureWithOpaqueBackground()
    nav.backgroundColor = UIColor(Theme.bg)
    nav.shadowColor = .clear
    nav.titleTextAttributes = [.foregroundColor: UIColor.white]
    nav.largeTitleTextAttributes = [.foregroundColor: UIColor.white, .font: UIFont(name: "VenzeDisplay-Italic", size: 38) ?? .boldSystemFont(ofSize: 34)]
    UINavigationBar.appearance().standardAppearance = nav
    UINavigationBar.appearance().scrollEdgeAppearance = nav
  }

  var body: some Scene {
    WindowGroup {
      RootView()
        .environment(app)
        .preferredColorScheme(.dark)
        .tint(Theme.lime)
    }
  }
}

struct RootView: View {
  @Environment(AppModel.self) private var app

  var body: some View {
    ZStack {
      Theme.bg.ignoresSafeArea()
      switch app.phase {
      case .loading: Splash()
      case .signedOut: WelcomeView()
      case .needsSetup: SetupView()
      case .ready: MainTabs()
      }
    }
    .animation(.easeInOut(duration: 0.3), value: app.phase)
  }
}

private struct Splash: View {
  var body: some View {
    Image("Mark").resizable().scaledToFit().frame(width: 120)
  }
}

/// A new account finishes its profile (name, birth date, area, position) on the website's setup screens for now,
/// shown inside the app; the app picks the session back up when it's done.
struct SetupView: View {
  @Environment(AppModel.self) private var app
  var body: some View {
    NavigationStack {
      WebScreen(path: "/onboarding", onSessionChange: { Task { await app.reload() } })
        .navigationTitle("Tu perfil")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
          ToolbarItem(placement: .topBarTrailing) {
            Button("Listo") { Task { await app.reload() } }
          }
          ToolbarItem(placement: .topBarLeading) {
            Button("Salir") { Task { await app.signOut() } }.foregroundStyle(Theme.muted)
          }
        }
    }
  }
}
