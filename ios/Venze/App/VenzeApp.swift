import SwiftUI
import VenzeKit

@main
struct VenzeApp: App {
  @UIApplicationDelegateAdaptor(PushDelegate.self) private var push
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
    // every screen title in the Venze headline face, large or small
    nav.titleTextAttributes = [.foregroundColor: UIColor.white, .font: UIFont(name: "VenzeDisplay-Italic", size: 21) ?? .boldSystemFont(ofSize: 17)]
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
        // venze://confirmed: the confirmation email's "Abrir Venze" button
        .onOpenURL { url in if url.scheme == "venze", url.host == "confirmed" { app.confirmedLink = true } }
        .task { PushDelegate.app = app }
    }
  }
}

struct RootView: View {
  @Environment(AppModel.self) private var app
  @AppStorage("venze.tourSeen") private var tourSeen = false

  var body: some View {
    ZStack {
      Theme.bg.ignoresSafeArea()
      switch app.phase {
      case .loading: Splash()
      case .signedOut: WelcomeView()
      case .needsSetup:
        // like the website: a new player sees how Venze works first, then sets up their profile
        if tourSeen { SetupFlow().transition(.opacity) } else { HowItWorksScreen(first: true) { withAnimation { tourSeen = true } }.transition(.opacity) }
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
