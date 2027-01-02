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
  /// Like the website: nothing is asked on its own. If the player already allowed notifications, the phone is
  /// registered again (its token can change); otherwise the "Activa los avisos" card and the profile setting ask.
  func setUpPush() async {
    let status = await UNUserNotificationCenter.current().notificationSettings().authorizationStatus
    pushStatus = status
    if [.authorized, .provisional, .ephemeral].contains(status) { UIApplication.shared.registerForRemoteNotifications() }
  }

  /// The player tapped "Activar": the iPhone's own question, then registering with Apple if they said yes.
  func enablePush() async {
    _ = try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge])
    await setUpPush()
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

/// "Activa los avisos" at the top of Partidos, the website's card: until the player answers or says not now.
struct PushNudge: View {
  @Environment(AppModel.self) private var app
  @AppStorage("venze.pushNudgeSeen") private var seen = false
  @State private var busy = false
  var body: some View {
    if !seen && app.pushStatus == .notDetermined {
      Card {
        HStack(alignment: .top, spacing: 12) {
          Image(systemName: "bell.fill").font(.title3).foregroundStyle(Theme.lime).frame(width: 28)
          VStack(alignment: .leading, spacing: 8) {
            Text(t("Activa los avisos")).font(.headline)
            Text(t("Entérate cuando alguien se une a tu partido y una hora antes de jugar.")).font(.subheadline).foregroundStyle(Theme.muted)
            HStack {
              Button(t("Activar")) { busy = true; Task { await app.enablePush(); seen = true; busy = false } }
                .buttonStyle(PrimaryButton(busy: busy)).disabled(busy)
              Button(t("Ahora no")) { seen = true }.buttonStyle(SecondaryButton())
            }
          }
        }
      }
      .accessibilityElement(children: .contain)
    }
  }
}

/// Notifications on this phone, in the profile (the website's "Notificaciones" panel).
struct PushSetting: View {
  @Environment(AppModel.self) private var app
  @State private var busy = false
  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      Label(t("Notificaciones"), systemImage: "bell.fill")
      Text(t("Cuando alguien se une a tu partido, una hora antes de jugar, los resultados y el chat de tu equipo.")).font(.caption).foregroundStyle(Theme.muted)
      switch app.pushStatus {
      case .authorized, .provisional, .ephemeral:
        Label(t("Activados en este dispositivo"), systemImage: "checkmark").font(.caption.weight(.semibold)).foregroundStyle(Theme.good)
      case .denied:
        Text(t("Bloqueaste los avisos para Venze. Actívalos en los ajustes del navegador o del teléfono.")).font(.caption).foregroundStyle(Theme.muted)
        Button(t("Abrir Ajustes")) { if let u = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(u) } }.font(.caption.weight(.semibold))
      default:
        Button(t("Activar")) { busy = true; Task { await app.enablePush(); busy = false } }.disabled(busy).font(.subheadline.weight(.semibold))
      }
    }
    .padding(.vertical, 4)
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
        case .levelUp: LevelUpScreen()
        case .path: ProgressScreen()
        case .league: MajorLeagueScreen()
        case .nearby: NearbyScreen()
        }
      }
      .toolbar { ToolbarItem(placement: .cancellationAction) { Button(t("Cerrar")) { dismiss() } } }
    }
  }
}

extension PushLink: Identifiable {
  public var id: String { String(describing: self) }
}
