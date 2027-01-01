import SwiftUI
import UserNotifications
import VenzeKit

/// Push notifications: Apple gives the phone a token, the app saves it for the signed-in player, and the website's
/// server sends every notification and chat message through Apple. Tapping one opens its screen in the app.
final class PushDelegate: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate {
  /// Set by the app once it starts, so tokens and taps reach it.
  @MainActor static var app: AppModel? {
    didSet { if let app, let p = pending { pending = nil; app.open(p) } }
  }
  /// A tap that opened the app before it was ready.
  @MainActor static var pending: PushLink?

  func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
    UNUserNotificationCenter.current().delegate = self
    return true
  }

  func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
    Task { @MainActor in await Self.app?.savePushToken(deviceToken) }
  }

  func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
    NSLog("push registration failed: %@", error.localizedDescription)
  }

  /// While the app is open, notifications still show as a banner (the chat you're looking at aside).
  func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification) async -> UNNotificationPresentationOptions {
    [.banner, .sound, .list]
  }

  /// A tap opens what the notification is about.
  func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse) async {
    let link = response.notification.request.content.userInfo["link"] as? String
    await MainActor.run {
      if let app = Self.app { app.open(PushLink(link)) } else { Self.pending = PushLink(link) }
    }
  }
}

extension AppModel {
  /// Asks once, after the player has finished setting up, then registers the phone with Apple every launch
  /// (the token can change). Nothing is asked before there's a player to send notifications to.
  func setUpPush() async {
    let center = UNUserNotificationCenter.current()
    var status = await center.notificationSettings().authorizationStatus
    if status == .notDetermined {
      _ = try? await center.requestAuthorization(options: [.alert, .sound, .badge])
      status = await center.notificationSettings().authorizationStatus
    }
    guard status == .authorized || status == .provisional || status == .ephemeral else { return }
    UIApplication.shared.registerForRemoteNotifications()
  }

  func savePushToken(_ token: Data) async {
    pushToken = token
    guard phase == .ready else { return }
    #if DEBUG
    let env = PushEnv.sandbox
    #else
    let env = PushEnv.production
    #endif
    do { try await api.saveDevice(token: token, env: env) } catch { NSLog("saving the push token failed: %@", String(describing: error)) }
  }
}

/// The screen a tapped notification opens, over whatever tab is showing.
struct PushTarget: View {
  let link: PushLink
  @Environment(\.dismiss) private var dismiss
  var body: some View {
    NavigationStack {
      Group {
        switch link {
        case .game(let id): GameView(id: id)
        case .player(let handle): PlayerView(handle: handle)
        case .ranking: RankingScreen()
        case .goals: ChallengesScreen()
        case .tournament(let id): TournamentScreen(id: id)
        case .event(let slug, let draft): EventLink(slug: slug, draft: draft)
        case .tournaments: ChampionshipsScreen()
        case .notifications, .team, .profile: NotificationsScreen()
        }
      }
      .toolbar { ToolbarItem(placement: .cancellationAction) { Button(t("Cerrar")) { dismiss() } } }
    }
  }
}

extension PushLink: Identifiable {
  public var id: String { String(describing: self) }
}
