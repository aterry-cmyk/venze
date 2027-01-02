import Foundation

/// iPhone push notifications: the phone's token is saved for the signed-in player (save_ios_device), and the
/// website's server sends every notification and chat message to it through Apple, in the phone's language.
public enum PushEnv: String, Sendable { case sandbox, production }

extension VenzeAPI {
  /// Apple's device token as the hex text the database keeps.
  public static func tokenText(_ token: Data) -> String { token.map { String(format: "%02x", $0) }.joined() }

  public func saveDevice(token: Data, env: PushEnv, lang: Lang = .current) async throws {
    struct P: Encodable { let p_token: String; let p_env: String; let p_lang: String }
    do { try await client.rpc("save_ios_device", params: P(p_token: Self.tokenText(token), p_env: env.rawValue, p_lang: lang.rawValue)).execute() }
    catch { throw VenzeError.from(error) }
  }

  /// When signing out: this phone stops getting that player's notifications.
  public func removeDevice(token: Data) async {
    _ = try? await client.rpc("remove_ios_device", params: ["p_token": Self.tokenText(token)]).execute()
  }
}

/// Where a notification's link leads (the same links the database writes for the website).
public enum PushLink: Equatable, Sendable {
  case game(UUID), player(String), team, profile, ranking, goals, tournament(UUID), event(slug: String, draft: Bool), tournaments, notifications
  case levelUp, path, league, nearby

  public init(_ link: String?) {
    let p = (link ?? "").split(separator: "?").first.map { $0.split(separator: "/").map(String.init) } ?? []
    switch p.first {
    case "games" where p.count >= 2: self = UUID(uuidString: p[1]).map { .game($0) } ?? .notifications
    case "u" where p.count >= 2: self = .player(p[1])
    case "crew", "crews": self = .team
    case "me": self = .profile
    case "ranking": self = .ranking
    case "goals": self = .goals
    case "championships" where p.count >= 2: self = UUID(uuidString: p[1]).map { .tournament($0) } ?? .tournaments
    case "championships": self = .tournaments
    case "e" where p.count >= 2: self = .event(slug: p[1], draft: p.count >= 3 && p[2] == "draft")
    case "levelup": self = .levelUp
    case "path": self = .path
    case "league": self = .league
    case "nearby": self = .nearby
    default: self = .notifications
    }
  }
}
