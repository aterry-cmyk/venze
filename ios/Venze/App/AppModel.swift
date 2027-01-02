import SwiftUI
import UserNotifications
import VenzeKit

/// Who's signed in, and what the app should show. One for the whole app.
@MainActor @Observable
final class AppModel {
  enum Phase: Equatable { case loading, signedOut, needsSetup, ready }

  let api = VenzeAPI.live()
  private(set) var phase: Phase = .loading
  private(set) var me: Me?
  /// Sends the player to a tab from anywhere (e.g. "Organizar aquí" on a court opens Organizar).
  var tab: Tab = .play
  var organizeCourt: OrganizeCourt?
  /// "Retar a <team>" from another team's page: Organizar opens as a team game against them.
  var organizeChallenge: UUID?
  /// Set when the confirmation email's link opens the app, so the sign-up screen signs in by itself.
  var confirmedLink = false
  /// A tapped notification's screen, shown over the tabs (team and profile notices switch tab instead).
  var opened: PushLink?
  /// This phone's Apple push token, once Apple gives it (see Push.swift).
  var pushToken: Data?
  /// Whether the player allowed notifications on this phone (asked only from the card or the profile).
  var pushStatus: UNAuthorizationStatus = .notDetermined

  enum Tab: Hashable { case feed, play, organize, team, profile }
  struct OrganizeCourt: Equatable { let id: UUID; let name: String }

  init() {
    Task { await watchSession() }
    #if DEBUG
    Task { await debugLaunch() }
    #endif
  }

  #if DEBUG
  /// Only in debug builds (never TestFlight or the App Store): launch arguments the cloud build's screenshot script
  /// uses: -VenzeTestEmail/-VenzeTestPassword sign in a test account, -VenzeTab opens a tab, -VenzeOpen map opens
  /// the courts map.
  var debugOpen: String? { UserDefaults.standard.string(forKey: "VenzeOpen") }
  private func debugLaunch() async {
    let d = UserDefaults.standard
    if let tt = d.string(forKey: "VenzeTab") {
      tab = ["feed": .feed, "play": .play, "organize": .organize, "team": .team, "profile": .profile][tt] ?? .play
    }
    if api.currentUserId == nil, let email = d.string(forKey: "VenzeTestEmail"), let password = d.string(forKey: "VenzeTestPassword") {
      do { try await api.signIn(email: email, password: password); NSLog("VenzeDebug: signed in as test account") }
      catch { NSLog("VenzeDebug: test sign-in failed: %@", String(describing: (error as? VenzeError)?.detail ?? error.localizedDescription)) }
    }
  }
  #endif

  /// Follows the session for as long as the app runs: signing in, out, or a refreshed token.
  private func watchSession() async {
    for await (event, _) in api.client.auth.authStateChanges {
      switch event {
      case .initialSession, .signedIn, .userUpdated: await reload()
      case .signedOut, .userDeleted: me = nil; phase = .signedOut
      default: break
      }
    }
  }

  /// Loads the player again (after signing in, finishing setup, or editing the profile on the website).
  func reload() async {
    guard api.currentUserId != nil else { me = nil; phase = .signedOut; return }
    do {
      me = try await api.me()
      if let me { Accent.shared.set(level: me.stats.level, platinum: me.stats.platinum) }
      let wasReady = phase == .ready
      phase = me == nil ? .needsSetup : .ready
      if phase == .ready && !wasReady {
        Task { await setUpPush() }
        if let token = pushToken { Task { await savePushToken(token) } }
      }
      #if DEBUG
      NSLog("VenzeDebug: phase %@", String(describing: phase))
      #endif
    } catch {
      // keep what we had when the network drops; a first launch without a connection shows sign-in
      if me == nil { phase = .signedOut }
    }
  }

  func signOut() async {
    // this phone stops getting the player's notifications
    if let token = pushToken { await api.removeDevice(token: token) }
    await api.signOut()
    me = nil
    phase = .signedOut
    tab = .play
  }

  /// Opens what a notification is about: team and profile notices switch tab, the rest open over the tabs.
  func open(_ link: PushLink) {
    switch link {
    case .team: tab = .team
    case .profile: tab = .profile
    default: opened = link
    }
  }

  func challenge(_ crew: UUID) {
    organizeChallenge = crew
    tab = .organize
  }

  func organize(at court: UUID, name: String) {
    organizeCourt = OrganizeCourt(id: court, name: name)
    tab = .organize
  }
}
