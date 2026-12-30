import Foundation

// The shapes the database sends back. Field names match the columns; everything a player didn't fill in is optional.

public struct Profile: Decodable, Sendable, Identifiable, Equatable {
  public let id: UUID
  public let displayName: String
  public let handle: String
  public let country: String
  public let state: String?
  public let area: String?
  public let position: String?
  public let foot: String?
  public let bio: String?
  public let avatarPath: String?
  public let isMinor: Bool
  public let onboardedAt: Date?

  enum CodingKeys: String, CodingKey {
    case id, handle, country, state, area, position, foot, bio
    case displayName = "display_name", avatarPath = "avatar_path", isMinor = "is_minor", onboardedAt = "onboarded_at"
  }
}

public struct PlayerStats: Decodable, Sendable, Equatable {
  public let level: Int
  public let points: Int
  public let games: Int
  public let wins: Int
  public let draws: Int
  public let losses: Int
  public let mvps: Int
  public let goalsDone: Int
  public let fairPlay: Int
  public let platinum: Bool
  public let verified: Bool

  enum CodingKeys: String, CodingKey {
    case level, points, games, wins, draws, losses, mvps, platinum, verified
    case goalsDone = "goals_done", fairPlay = "fair_play"
  }

  public static let empty = PlayerStats(level: 0, points: 0, games: 0, wins: 0, draws: 0, losses: 0, mvps: 0, goalsDone: 0, fairPlay: 100, platinum: false, verified: false)
  public init(level: Int, points: Int, games: Int, wins: Int, draws: Int, losses: Int, mvps: Int, goalsDone: Int, fairPlay: Int, platinum: Bool, verified: Bool) {
    self.level = level; self.points = points; self.games = games; self.wins = wins; self.draws = draws; self.losses = losses
    self.mvps = mvps; self.goalsDone = goalsDone; self.fairPlay = fairPlay; self.platinum = platinum; self.verified = verified
  }
}

/// The signed-in player.
public struct Me: Sendable, Equatable {
  public let profile: Profile
  public let stats: PlayerStats
  public var id: UUID { profile.id }
  public var region: Region { Region.of(profile.country) }
}

public struct Court: Decodable, Sendable, Identifiable, Equatable, Hashable {
  public let id: UUID
  public let name: String
  public let lat: Double
  public let lng: Double
  public let district: String?
  public let state: String?
  public let country: String?
  public let address: String?
  public let surface: String?
  public let lit: Bool?
  public let kind: String?
  public let priceHour: Double?

  enum CodingKeys: String, CodingKey {
    case id, name, lat, lng, district, state, country, address, surface, lit, kind
    case priceHour = "price_hour"
  }
}

/// A court from `nearby_courts`: the court, how far it is, and how many games are coming up there.
public struct NearbyCourt: Decodable, Sendable, Identifiable, Equatable, Hashable {
  public let id: UUID
  public let name: String
  public let lat: Double
  public let lng: Double
  public let surface: String
  public let lit: Bool
  public let distanceM: Double
  public let upcoming: Int

  enum CodingKeys: String, CodingKey {
    case id, name, lat, lng, surface, lit, upcoming
    case distanceM = "distance_m"
  }
}

public struct PlayerRef: Decodable, Sendable, Equatable, Hashable {
  public let displayName: String
  public let handle: String
  enum CodingKeys: String, CodingKey { case handle; case displayName = "display_name" }
}

public struct GamePlayer: Decodable, Sendable, Identifiable, Equatable, Hashable {
  public let userId: UUID
  public let side: String?
  public let captain: Bool?
  public let checkedInAt: Date?
  public let paid: Bool?
  public let profiles: PlayerRef?
  public var id: UUID { userId }

  enum CodingKeys: String, CodingKey {
    case side, captain, paid, profiles
    case userId = "user_id", checkedInAt = "checked_in_at"
  }
}

public struct Game: Decodable, Sendable, Identifiable, Equatable, Hashable {
  public let id: UUID
  public let mode: String
  public let startsAt: Date
  public let durationMin: Int
  public let status: String
  public let costTotal: Double?
  public let isPrivate: Bool
  public let ranked: Bool
  public let notes: String?
  public let createdBy: UUID?
  public let carrier: UUID?
  public let courts: Court?
  public let gamePlayers: [GamePlayer]

  enum CodingKeys: String, CodingKey {
    case id, mode, status, ranked, notes, carrier, courts
    case startsAt = "starts_at", durationMin = "duration_min", costTotal = "cost_total", isPrivate = "private"
    case createdBy = "created_by", gamePlayers = "game_players"
  }

  public var sideSize: Int { Mode.sideSize(mode) }
  /// How many can play: both sides full. A training session has no limit (0).
  public var capacity: Int { mode == "training" ? 0 : sideSize * 2 }
  public var playerCount: Int { gamePlayers.count }
  public var isFull: Bool { capacity > 0 && playerCount >= capacity }
  public func has(_ user: UUID) -> Bool { gamePlayers.contains { $0.userId == user } }
  /// Who runs the game now: whoever it was handed to, else whoever organized it.
  public var inCharge: UUID? { carrier ?? createdBy }
  /// Each player's share of the court, rounded up to the half (same rule as the website).
  public var perPlayer: Double? {
    guard let total = costTotal, total > 0 else { return nil }
    let n = capacity > 0 ? capacity : max(playerCount, 1)
    return (total / Double(n) * 2).rounded(.up) / 2
  }
  /// Check-in opens 30 minutes before kick-off and stays open through the game.
  public func checkInOpen(now: Date = Date()) -> Bool {
    now >= startsAt.addingTimeInterval(-30 * 60) && now <= startsAt.addingTimeInterval(Double(durationMin) * 60)
  }
}

/// A post in the feed (a player's clip or photo, or a video from TikTok/YouTube/Instagram/Facebook posted by staff).
public struct FeedPost: Sendable, Identifiable, Equatable {
  public enum Kind: String, Sendable { case video, image, tiktok, youtube, instagram, facebook }
  public let id: UUID
  public let userId: UUID
  public let kind: Kind
  /// Signed address of an uploaded clip or photo (valid one hour).
  public let mediaURL: URL?
  public let embedId: String?
  public let embedAuthor: String?
  public let caption: String?
  public let isGoal: Bool
  public let createdAt: Date
  public let courtName: String?
  public let author: PlayerRef
  public let level: Int
  public var likes: Int
  public var liked: Bool
  public let comments: Int
  public let views: Int
  public var isEmbed: Bool { [.tiktok, .youtube, .instagram, .facebook].contains(kind) }
  public var shareURL: URL { VenzeConfig.page("/p/\(id.uuidString.lowercased())") }
}

/// The raw row the feed query returns, before media links are signed.
struct PostRow: Decodable {
  struct Count: Decodable { let count: Int }
  struct Author: Decodable {
    let displayName: String
    let handle: String
    let playerStats: Stats?
    struct Stats: Decodable { let level: Int?; let platinum: Bool? }
    enum CodingKeys: String, CodingKey { case handle; case displayName = "display_name", playerStats = "player_stats" }
    init(from decoder: Decoder) throws {
      let c = try decoder.container(keyedBy: CodingKeys.self)
      displayName = try c.decode(String.self, forKey: .displayName)
      handle = try c.decode(String.self, forKey: .handle)
      // one-to-one embeds come as an object, but older PostgREST versions send a one-item list
      playerStats = (try? c.decodeIfPresent(Stats.self, forKey: .playerStats)) ?? (try? c.decodeIfPresent([Stats].self, forKey: .playerStats))?.first
    }
  }
  struct CourtName: Decodable { let name: String }
  let id: UUID
  let userId: UUID
  let views: Int?
  let mediaPath: String?
  let mediaKind: String?
  let embedKind: String?
  let embedId: String?
  let embedAuthor: String?
  let isGoal: Bool?
  let caption: String?
  let createdAt: Date
  let courts: CourtName?
  let profiles: Author
  let likes: [Count]
  let comments: [Count]

  enum CodingKeys: String, CodingKey {
    case id, views, caption, courts, profiles, likes, comments
    case userId = "user_id", mediaPath = "media_path", mediaKind = "media_kind", embedKind = "embed_kind", embedId = "embed_id"
    case embedAuthor = "embed_author", isGoal = "is_goal", createdAt = "created_at"
  }

  var kind: FeedPost.Kind? {
    // the same rule as the website: an embed's site, else what was uploaded (a photo when unsure)
    if let e = embedKind { return FeedPost.Kind(rawValue: e) }
    if mediaPath != nil { return mediaKind == "video" ? .video : .image }
    return nil
  }
}
