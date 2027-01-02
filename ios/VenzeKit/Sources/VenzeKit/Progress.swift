import Foundation

/// Levels and tiers (same numbers as lib/tiers.ts; the database is the authority).
public enum Tier: String, CaseIterable, Sendable {
  case rookie, street, pro, elite, legend, major

  public var name: String { rawValue.prefix(1).uppercased() + rawValue.dropFirst() }
  public var range: String {
    let es = switch self {
    case .rookie: "Nivel 1–10"; case .street: "Nivel 11–20"; case .pro: "Nivel 21–30"
    case .elite: "Nivel 31–40"; case .legend: "Nivel 41–50"; case .major: "Major League Venze"
    }
    return tr(es)
  }
  /// The tier's colour, as hex.
  public var hex: UInt32 {
    switch self {
    case .rookie: 0xD4FF3A; case .street: 0x5EE6D2; case .pro: 0x5B9BFF
    case .elite: 0xFF6A2B; case .legend: 0xF5C542; case .major: 0xC7B5FF
    }
  }
  /// Game types a tier unlocks.
  public var unlocks: [String] {
    let es: [String] = switch self {
    case .street: ["Penales", "Freestyle"]; case .pro: ["Torneo Pro", "Regional"]; case .elite: ["Nacional"]
    case .major: ["Major League Venze"]; default: []
    }
    return es.map(tr)
  }

  public static let maxLevel = 50
  public static let platinumPoints = 18000

  public static func forLevel(_ level: Int, platinum: Bool) -> Tier {
    if platinum { return .major }
    switch level { case ...10: return .rookie; case ...20: return .street; case ...30: return .pro; case ...40: return .elite; default: return .legend }
  }

  public static func pointsForLevel(_ l: Int) -> Int {
    if l <= 0 { return 0 }
    if l <= 10 { return 150 * l }
    if l <= 20 { return 1500 + 250 * (l - 10) }
    if l <= 30 { return 4000 + 350 * (l - 20) }
    if l <= 40 { return 7500 + 350 * (l - 30) }
    return 11000 + 500 * (min(l, maxLevel) - 40)
  }

  public static func levelForPoints(_ p: Int) -> Int {
    var l = 0
    while l < maxLevel && pointsForLevel(l + 1) <= p { l += 1 }
    return l
  }

  /// Points into the current level and what the level needs (past 50: the way to the Major invitation).
  public static func progress(points: Int, platinum: Bool) -> (level: Int, into: Int, need: Int, pct: Int) {
    let level = levelForPoints(points)
    if platinum { return (level, 0, 0, 100) }
    if level >= maxLevel {
      let top = pointsForLevel(maxLevel), need = platinumPoints - top, into = min(points - top, need)
      return (level, into, need, Int((Double(into) / Double(need) * 100).rounded()))
    }
    let into = points - pointsForLevel(level), need = pointsForLevel(level + 1) - pointsForLevel(level)
    return (level, into, need, Int((Double(into) / Double(need) * 100).rounded()))
  }
}

public struct RankRow: Sendable, Identifiable, Hashable {
  public let userId: UUID
  public let name: String
  public let handle: String
  public let points: Int
  public var avatar: AvatarConfig? = nil
  public var id: UUID { userId }
}

public struct Season: Decodable, Sendable, Equatable { public let id: Int; public let name: String; public let endsOn: String?
  enum CodingKeys: String, CodingKey { case id, name; case endsOn = "ends_on" } }

public struct VenzeNotification: Decodable, Sendable, Identifiable, Equatable {
  public let id: Int
  public let kind: String
  public let title: String
  public let body: String?
  public let link: String?
  public let readAt: Date?
  public let createdAt: Date
  enum CodingKeys: String, CodingKey { case id, kind, title, body, link; case readAt = "read_at", createdAt = "created_at" }
}

public struct Challenge: Decodable, Sendable, Identifiable, Equatable {
  /// Goals have short text ids (goals.id is text).
  public let id: String
  public let title: String
  public let details: String
  public let points: Int
  public let levelUp: Bool
  public let tierMin: Int
  enum CodingKeys: String, CodingKey { case id, title, details, points; case levelUp = "level_up", tierMin = "tier_min" }
}

extension VenzeAPI {
  // MARK: Ranking (per country, this season or all time)

  public func currentSeason() async throws -> Season? {
    do {
      let data = try await client.rpc("current_season").execute().data
      guard let id = Int(String(decoding: data, as: UTF8.self).trimmingCharacters(in: .whitespacesAndNewlines)) else { return nil }
      let rows: [Season] = try await decode(client.from("seasons").select("id,name,ends_on").eq("id", value: id).limit(1))
      return rows.first
    } catch { throw VenzeError.from(error) }
  }

  /// The top 50 of the player's country, and where the player stands (nil rank: no points this season yet).
  public func ranking(for me: Me, season: Season?) async throws -> (rows: [RankRow], myRank: Int?, myPoints: Int) {
    struct Row: Decodable { let user_id: UUID; let points: Int; let profiles: PlayerRef? }
    struct Pts: Decodable { let points: Int }
    do {
      let cc = me.profile.country
      let rows: [Row]
      let myPts: Int
      let ahead: Int?
      if let s = season {
        rows = try await decode(client.from("season_points").select("user_id,points,profiles!inner(display_name,handle,avatar_cfg,country)")
          .eq("profiles.country", value: cc).eq("season_id", value: s.id).gt("points", value: 0).order("points", ascending: false).limit(50))
        let mine: [Pts] = try await decode(client.from("season_points").select("points").eq("season_id", value: s.id).eq("user_id", value: me.id).limit(1))
        myPts = mine.first?.points ?? 0
        ahead = try await client.from("season_points").select("user_id,profiles!inner(country)", head: true, count: .exact)
          .eq("profiles.country", value: cc).eq("season_id", value: s.id).gt("points", value: myPts).execute().count
      } else {
        rows = try await decode(client.from("player_stats").select("user_id,points,profiles!inner(display_name,handle,avatar_cfg,country)")
          .eq("profiles.country", value: cc).order("points", ascending: false).limit(50))
        myPts = me.stats.points
        ahead = try await client.from("player_stats").select("user_id,profiles!inner(country)", head: true, count: .exact)
          .eq("profiles.country", value: cc).gt("points", value: myPts).execute().count
      }
      let list = rows.map { RankRow(userId: $0.user_id, name: $0.profiles?.displayName ?? tr("Jugador"), handle: $0.profiles?.handle ?? "", points: $0.points, avatar: $0.profiles?.avatar) }
      return (list, (myPts > 0 || season == nil) ? (ahead ?? 0) + 1 : nil, myPts)
    } catch { throw VenzeError.from(error) }
  }

  // MARK: Notifications

  public func notifications(_ uid: UUID) async throws -> [VenzeNotification] {
    do { return try await decode(client.from("notifications").select("*").eq("user_id", value: uid).order("created_at", ascending: false).limit(60)) }
    catch { throw VenzeError.from(error) }
  }

  public func markNotificationsRead(_ uid: UUID) async {
    struct U: Encodable { let read_at: String }
    _ = try? await client.from("notifications").update(U(read_at: VenzeJSON.isoString(Date()))).eq("user_id", value: uid).is("read_at", value: nil).execute()
  }

  /// The newest unread level-up notice, which the app celebrates once (the website's LevelUpMoment).
  public func pendingLevelUp(_ uid: UUID) async -> VenzeNotification? {
    let rows: [VenzeNotification] = (try? await decode(client.from("notifications").select("*").eq("user_id", value: uid).eq("kind", value: "level_up")
      .is("read_at", value: nil).order("created_at", ascending: false).limit(1))) ?? []
    return rows.first
  }

  /// Marks one notice read (after its celebration has played).
  public func markNotificationRead(_ id: Int) async {
    struct U: Encodable { let read_at: String }
    _ = try? await client.from("notifications").update(U(read_at: VenzeJSON.isoString(Date()))).eq("id", value: id).execute()
  }

  public func unreadNotifications(_ uid: UUID) async -> Int {
    (try? await client.from("notifications").select("id", head: true, count: .exact).eq("user_id", value: uid).is("read_at", value: nil).execute().count) ?? 0
  }

  // MARK: Challenges (goals)

  public func challenges(_ uid: UUID) async throws -> (list: [Challenge], status: [String: String]) {
    struct S: Decodable { let goal_id: String; let status: String }
    do {
      let list: [Challenge] = try await decode(client.from("goals").select("id,title,details,points,level_up,tier_min").eq("active", value: true).order("sort"))
      let subs: [S] = try await decode(client.from("goal_submissions").select("goal_id,status,created_at").eq("user_id", value: uid).order("created_at", ascending: false))
      var status: [String: String] = [:]
      for s in subs where status[s.goal_id] == nil { status[s.goal_id] = s.status }
      return (list, status)
    } catch { throw VenzeError.from(error) }
  }

  /// Sends an uploaded video for a challenge; the Venze team reviews it.
  public func submitChallenge(_ goal: String, videoPath: String) async throws {
    do { try await client.rpc("submit_goal", params: ["p_goal": goal, "p_video_path": videoPath]).execute() }
    catch { throw VenzeError.from(error) }
  }
}

/// A row of the club or district ranking (the website's ranking tabs).
public struct RankEntry: Sendable, Identifiable, Hashable {
  public let id: String
  public let name: String
  public let players: Int
  public let score: Int
  public let mine: Bool
  public let crewId: UUID?
}

extension VenzeAPI {
  /// Points per player this season (or all time), in batches of 300 like the website.
  private func points(of ids: [UUID], season: Season?) async -> [UUID: Int] {
    struct R: Decodable { let user_id: UUID; let points: Int }
    var out: [UUID: Int] = [:]
    var i = 0
    while i < ids.count {
      let chunk = ids[i..<min(i + 300, ids.count)].map { $0.uuidString.lowercased() }
      let rows: [R]
      if let s = season { rows = (try? await decode(client.from("season_points").select("user_id,points").eq("season_id", value: s.id).in("user_id", values: chunk))) ?? [] }
      else { rows = (try? await decode(client.from("player_stats").select("user_id,points").in("user_id", values: chunk))) ?? [] }
      for r in rows { out[r.user_id] = r.points }
      i += 300
    }
    return out
  }

  /// Clubs by their players' points (youth and event teams never appear). Returns the top 50 and your team's place.
  public func rankingTeams(for me: Me, myCrew: UUID?, season: Season?) async throws -> (rows: [RankEntry], myRank: Int?, myScore: Int) {
    struct M: Decodable { let user_id: UUID }
    struct C: Decodable { let id: UUID; let name: String; let crew_members: [M] }
    do {
      let crews: [C] = try await decode(client.from("crews").select("id,name,tag,crew_members(user_id)").eq("country", value: me.profile.country)
        .is("event_id", value: nil).eq("youth", value: false).limit(500))
      let pts = await points(of: Array(Set(crews.flatMap { $0.crew_members.map(\.user_id) })), season: season)
      var rows: [RankEntry] = []
      for c in crews {
        var score = 0
        for m in c.crew_members { score += pts[m.user_id] ?? 0 }
        rows.append(RankEntry(id: c.id.uuidString, name: c.name, players: c.crew_members.count, score: score, mine: c.id == myCrew, crewId: c.id))
      }
      rows.sort { $0.score > $1.score }
      let at = rows.firstIndex { $0.mine }
      return (Array(rows.prefix(50)), at.map { $0 + 1 }, at.map { rows[$0].score } ?? 0)
    } catch { throw VenzeError.from(error) }
  }

  /// Districts (cities outside Peru) by their players' points; an area is a place within a state.
  public func rankingAreas(for me: Me, season: Season?) async throws -> (rows: [RankEntry], myRank: Int?, myScore: Int) {
    struct P: Decodable { let area: String?; let state: String? }
    struct R: Decodable { let points: Int; let profiles: P? }
    do {
      let cc = me.profile.country
      let data: [R]
      if let s = season {
        data = try await decode(client.from("season_points").select("points,profiles!inner(area,state,country)").eq("profiles.country", value: cc)
          .eq("season_id", value: s.id).gt("points", value: 0).limit(5000))
      } else {
        data = try await decode(client.from("player_stats").select("points,profiles!inner(area,state,country)").eq("profiles.country", value: cc).gt("points", value: 0).limit(5000))
      }
      var sum: [String: (score: Int, n: Int)] = [:]
      for r in data {
        guard let a = r.profiles?.area, let st = r.profiles?.state else { continue }
        let k = st + "|" + a
        let x = sum[k] ?? (score: 0, n: 0)
        sum[k] = (score: x.score + r.points, n: x.n + 1)
      }
      let myKey = "\(me.profile.state ?? "")|\(me.profile.area ?? "")"
      var rows: [RankEntry] = []
      for (k, x) in sum {
        let parts = k.split(separator: "|", maxSplits: 1).map(String.init)
        let name: String = cc == "PE" ? parts[1] : parts[1] + ", " + parts[0]
        rows.append(RankEntry(id: k, name: name, players: x.n, score: x.score, mine: k == myKey, crewId: nil))
      }
      rows.sort { a, b in a.score != b.score ? a.score > b.score : a.name < b.name }
      let at = rows.firstIndex { $0.mine }
      return (Array(rows.prefix(50)), at.map { $0 + 1 }, at.map { rows[$0].score } ?? 0)
    } catch { throw VenzeError.from(error) }
  }
}
