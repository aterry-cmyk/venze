import Foundation

/// The trophy cabinet (lib/trophies.ts): cups, season medals and achievements. Codes mirror the database's
/// grant_achievements, close_seasons and cups_for_winners.
public struct Achievement: Sendable, Identifiable, Equatable {
  public enum Stat: Sendable { case games, wins, mvps, organized, streaks }
  public let code: String, es: String, stat: Stat, goal: Int, mark: String
  public var title: String { tr(es) }
  public var id: String { code }
  init(code: String, title: String, stat: Stat, goal: Int, mark: String) { self.code = code; es = title; self.stat = stat; self.goal = goal; self.mark = mark }
  public static let all: [Achievement] = [
    .init(code: "ach:first-game", title: "Primer partido", stat: .games, goal: 1, mark: "1"),
    .init(code: "ach:games-10", title: "10 partidos", stat: .games, goal: 10, mark: "10"),
    .init(code: "ach:games-50", title: "50 partidos", stat: .games, goal: 50, mark: "50"),
    .init(code: "ach:games-100", title: "100 partidos", stat: .games, goal: 100, mark: "100"),
    .init(code: "ach:games-250", title: "250 partidos", stat: .games, goal: 250, mark: "250"),
    .init(code: "ach:wins-10", title: "10 victorias", stat: .wins, goal: 10, mark: "W10"),
    .init(code: "ach:wins-50", title: "50 victorias", stat: .wins, goal: 50, mark: "W50"),
    .init(code: "ach:mvp-5", title: "5 veces MVP", stat: .mvps, goal: 5, mark: "MVP"),
    .init(code: "ach:mvp-25", title: "25 veces MVP", stat: .mvps, goal: 25, mark: "MVP"),
    .init(code: "ach:organizer-10", title: "Organizador: 10 partidos", stat: .organized, goal: 10, mark: "ORG"),
    .init(code: "ach:organizer-50", title: "Organizador: 50 partidos", stat: .organized, goal: 50, mark: "ORG"),
    .init(code: "ach:streak-4", title: "4 semanas en racha", stat: .streaks, goal: 4, mark: "x4"),
  ]
}

public enum Metal: String, Sendable, CaseIterable { case elite, diamond, gold, silver, bronze
  /// The Spanish name, which is how medal titles are written in the database.
  public var es: String { ["elite": "Élite", "diamond": "Diamante", "gold": "Oro", "silver": "Plata", "bronze": "Bronce"][rawValue]! }
  public var name: String { tr(es) }
  public var need: String { tr(["elite": "Top 10", "diamond": "3.000 XP", "gold": "1.800 XP", "silver": "900 XP", "bronze": "300 XP"][rawValue]!) }
  /// A medal's title starts with its metal ("Oro · Temporada 1").
  public static func of(_ title: String) -> Metal {
    let head = title.split(separator: "·").first.map { $0.trimmingCharacters(in: .whitespaces) } ?? ""
    return allCases.first { $0.es == head } ?? .bronze
  }
}

public struct TrophyRow: Decodable, Sendable, Identifiable, Equatable {
  public let id: UUID
  public let kind: String
  public let code: String
  public let title: String
  public let detail: String?
  public let earnedAt: Date
  enum CodingKeys: String, CodingKey { case id, kind, code, title, detail; case earnedAt = "earned_at" }
}

public struct Cabinet: Sendable, Equatable {
  public let cups: [TrophyRow]
  public let medals: [TrophyRow]
  public let earned: Set<String>
  public let organized: Int
  public let streaks: Int
  /// How far a player is toward an achievement, from their stats.
  public func progress(_ a: Achievement, games: Int, wins: Int, mvps: Int) -> Int {
    let have: Int
    switch a.stat { case .games: have = games; case .wins: have = wins; case .mvps: have = mvps; case .organized: have = organized; case .streaks: have = streaks }
    return min(have, a.goal)
  }
}

extension VenzeAPI {
  public func cabinet(_ uid: UUID) async throws -> Cabinet {
    struct K: Decodable { let kind: String }
    do {
      async let tro: [TrophyRow] = decode(client.from("trophies").select("id,kind,code,title,detail,earned_at").eq("user_id", value: uid)
        .order("earned_at", ascending: false).limit(200))
      async let led: [K] = decode(client.from("points_ledger").select("kind").eq("user_id", value: uid).in("kind", values: ["organizer", "streak"]).limit(1000))
      let list = try await tro, kinds = (try? await led) ?? []
      return Cabinet(cups: list.filter { $0.kind == "cup" }, medals: list.filter { $0.kind == "medal" },
                     earned: Set(list.filter { $0.kind == "achievement" }.map(\.code)),
                     organized: kinds.filter { $0.kind == "organizer" }.count, streaks: kinds.filter { $0.kind == "streak" }.count)
    } catch { throw VenzeError.from(error) }
  }
}
