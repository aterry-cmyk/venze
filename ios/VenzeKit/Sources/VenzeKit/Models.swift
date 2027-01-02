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
  public let avatar: AvatarConfig?
  public let isMinor: Bool
  public let onboardedAt: Date?

  enum CodingKeys: String, CodingKey {
    case id, handle, country, state, area, position, foot, bio
    case displayName = "display_name", avatarPath = "avatar_path", isMinor = "is_minor", onboardedAt = "onboarded_at", avatar = "avatar_cfg"
  }
  public init(from d: Decoder) throws {
    let c = try d.container(keyedBy: CodingKeys.self)
    id = try c.decode(UUID.self, forKey: .id); displayName = try c.decode(String.self, forKey: .displayName); handle = try c.decode(String.self, forKey: .handle)
    country = try c.decode(String.self, forKey: .country); state = try c.decodeIfPresent(String.self, forKey: .state)
    area = try c.decodeIfPresent(String.self, forKey: .area); position = try c.decodeIfPresent(String.self, forKey: .position)
    foot = try c.decodeIfPresent(String.self, forKey: .foot); bio = try c.decodeIfPresent(String.self, forKey: .bio)
    avatarPath = try c.decodeIfPresent(String.self, forKey: .avatarPath)
    avatar = (try? c.decodeIfPresent(SafeAvatar.self, forKey: .avatar))??.value
    isMinor = try c.decode(Bool.self, forKey: .isMinor); onboardedAt = try c.decodeIfPresent(Date.self, forKey: .onboardedAt)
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
  /// Games missed, and a suspension for missing too many (fair play).
  public var noShows: Int? = nil
  public var suspendedUntil: Date? = nil

  enum CodingKeys: String, CodingKey {
    case level, points, games, wins, draws, losses, mvps, platinum, verified
    case goalsDone = "goals_done", fairPlay = "fair_play", noShows = "no_shows", suspendedUntil = "suspended_until"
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
  public var verified: Bool? = nil
  public var contact: String? = nil
  public var sizes: [String]? = nil
  public var zoneId: UUID? = nil

  enum CodingKeys: String, CodingKey {
    case id, name, lat, lng, district, state, country, address, surface, lit, kind, verified, contact, sizes
    case priceHour = "price_hour", zoneId = "zone_id"
  }

  /// A Peruvian WhatsApp number from the court's contact, or nil (lib/share.ts waNumber).
  public var whatsApp: String? {
    let d = (contact ?? "").filter(\.isNumber)
    if d.count == 9 && d.hasPrefix("9") { return "51" + d }
    if d.count == 11 && d.hasPrefix("519") { return d }
    return nil
  }
  /// Booking by WhatsApp with the request already written (Venze doesn't take the payment).
  public func bookingURL(text: String) -> URL? {
    guard let n = whatsApp, let q = text.addingPercentEncoding(withAllowedCharacters: .alphanumerics) else { return nil }
    return URL(string: "https://wa.me/\(n)?text=\(q)")
  }
  /// A phone link for any other contact with at least six digits.
  public var phoneURL: URL? {
    let d = (contact ?? "").filter(\.isNumber)
    return d.count >= 6 ? URL(string: "tel:\(d)") : nil
  }
}

/// A team's share of a zone (the zone_control view), for "Quién domina esta zona".
public struct ZoneLeader: Sendable, Identifiable, Equatable {
  public let id: UUID
  public let name: String
  public let tag: String?
  public let share: Int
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

  public init(id: UUID, name: String, lat: Double, lng: Double, surface: String, lit: Bool, distanceM: Double, upcoming: Int) {
    self.id = id; self.name = name; self.lat = lat; self.lng = lng; self.surface = surface; self.lit = lit; self.distanceM = distanceM; self.upcoming = upcoming
  }

  enum CodingKeys: String, CodingKey {
    case id, name, lat, lng, surface, lit, upcoming
    case distanceM = "distance_m"
  }
}

public struct PlayerRef: Decodable, Sendable, Equatable, Hashable {
  public let displayName: String
  public let handle: String
  /// The block avatar, when the player made one and it's valid (the website shows it instead of the photo).
  public let avatar: AvatarConfig?
  public init(displayName: String, handle: String, avatar: AvatarConfig? = nil) { self.displayName = displayName; self.handle = handle; self.avatar = avatar }
  enum CodingKeys: String, CodingKey { case handle; case displayName = "display_name", avatar = "avatar_cfg" }
  public init(from d: Decoder) throws {
    let c = try d.container(keyedBy: CodingKeys.self)
    displayName = try c.decode(String.self, forKey: .displayName); handle = try c.decode(String.self, forKey: .handle)
    avatar = (try? c.decodeIfPresent(SafeAvatar.self, forKey: .avatar))??.value
  }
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
  public var tournamentId: UUID? = nil
  public var home: CrewRef? = nil
  public var away: CrewRef? = nil
  public var homeScore: Int? = nil
  public var awayScore: Int? = nil
  public var winner: String? = nil
  public var tiebreak: String? = nil
  public var settledAt: Date? = nil
  public var teamsAt: Date? = nil

  public struct CrewRef: Decodable, Sendable, Equatable, Hashable { public let id: UUID; public let name: String; public let tag: String? }

  enum CodingKeys: String, CodingKey {
    case id, mode, status, ranked, notes, carrier, courts, home, away, winner, tiebreak
    case startsAt = "starts_at", durationMin = "duration_min", costTotal = "cost_total", isPrivate = "private"
    case createdBy = "created_by", gamePlayers = "game_players", tournamentId = "tournament_id"
    case homeScore = "home_score", awayScore = "away_score", settledAt = "settled_at", teamsAt = "teams_at"
  }

  public init(from d: Decoder) throws {
    let c = try d.container(keyedBy: CodingKeys.self)
    id = try c.decode(UUID.self, forKey: .id); mode = try c.decode(String.self, forKey: .mode)
    startsAt = try c.decode(Date.self, forKey: .startsAt); durationMin = try c.decode(Int.self, forKey: .durationMin)
    status = try c.decode(String.self, forKey: .status); costTotal = try c.decodeIfPresent(Double.self, forKey: .costTotal)
    isPrivate = try c.decodeIfPresent(Bool.self, forKey: .isPrivate) ?? false; ranked = try c.decodeIfPresent(Bool.self, forKey: .ranked) ?? true
    notes = try c.decodeIfPresent(String.self, forKey: .notes); createdBy = try c.decodeIfPresent(UUID.self, forKey: .createdBy)
    carrier = try c.decodeIfPresent(UUID.self, forKey: .carrier); courts = try c.decodeIfPresent(Court.self, forKey: .courts)
    gamePlayers = try c.decodeIfPresent([GamePlayer].self, forKey: .gamePlayers) ?? []
    tournamentId = try c.decodeIfPresent(UUID.self, forKey: .tournamentId)
    home = try c.decodeIfPresent(CrewRef.self, forKey: .home); away = try c.decodeIfPresent(CrewRef.self, forKey: .away)
    homeScore = try c.decodeIfPresent(Int.self, forKey: .homeScore); awayScore = try c.decodeIfPresent(Int.self, forKey: .awayScore)
    winner = try c.decodeIfPresent(String.self, forKey: .winner); tiebreak = try c.decodeIfPresent(String.self, forKey: .tiebreak)
    settledAt = try c.decodeIfPresent(Date.self, forKey: .settledAt); teamsAt = try c.decodeIfPresent(Date.self, forKey: .teamsAt)
  }

  public var isPickup: Bool { tournamentId == nil }
  public var isTraining: Bool { mode == "training" }
  public var homeName: String { home?.name ?? tr(isTraining ? "Entrenamiento" : "Equipo A") }
  public var awayName: String { away?.name ?? tr("Equipo B") }
  public func side(_ s: String) -> [GamePlayer] { gamePlayers.filter { $0.side == s } }
  /// Players who checked in at the court (they're the ones who vote).
  public var checkedIn: [GamePlayer] { gamePlayers.filter { $0.checkedInAt != nil && $0.side != "scorekeeper" } }
  /// The vote opens 15 minutes before the scheduled end (the database checks the same).
  public func voteOpen(now: Date = Date()) -> Bool { now >= startsAt.addingTimeInterval(Double(durationMin - 15) * 60) }
  public func voting(now: Date = Date()) -> Bool {
    isPickup && !isTraining && settledAt == nil && ["scheduled", "awaiting", "confirmed"].contains(status) && voteOpen(now: now)
  }
  /// Votes needed for a decision: half of those checked in, at least two.
  public var votesNeeded: Int { max(2, Int((Double(checkedIn.count) / 2).rounded(.up))) }
  /// "home", "away", "draw", or nil while undecided.
  public var result: String? {
    if let winner { return winner }
    guard let h = homeScore, let a = awayScore else { return nil }
    return h > a ? "home" : a > h ? "away" : (tiebreak ?? "draw")
  }
  public var statusLabel: String {
    tr(["scheduled": "Programado", "awaiting": "Esperando resultado", "confirmed": "Confirmado", "played": "Jugado",
        "disputed": "En revisión", "cancelled": "Cancelado"][status] ?? status)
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
  public var comments: Int
  public let views: Int
  /// An official video of the player's club or national team (team_videos), mixed into the feed.
  public var isTeam = false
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
    let avatar: AvatarConfig?
    struct Stats: Decodable { let level: Int?; let platinum: Bool? }
    enum CodingKeys: String, CodingKey { case handle; case displayName = "display_name", playerStats = "player_stats", avatar = "avatar_cfg" }
    init(from decoder: Decoder) throws {
      let c = try decoder.container(keyedBy: CodingKeys.self)
      displayName = try c.decode(String.self, forKey: .displayName)
      handle = try c.decode(String.self, forKey: .handle)
      avatar = (try? c.decodeIfPresent(SafeAvatar.self, forKey: .avatar))??.value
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
