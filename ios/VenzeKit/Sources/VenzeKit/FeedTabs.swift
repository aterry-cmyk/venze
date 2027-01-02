import Foundation

/// The feed's tabs, the website's /feed: Para ti, Siguiendo, Tendencias, Equipo.
public enum FeedTab: String, CaseIterable, Sendable { case forYou, following, trending, team }

extension VenzeAPI {
  /// One page of a tab. "Para ti" puts the player's area first and mixes in their teams' official videos
  /// (one after every three posts); "Tendencias" is the last two weeks' clips by likes and views.
  public func feed(tab: FeedTab, me: Me, before: Date? = nil) async throws -> [FeedPost] {
    switch tab {
    case .forYou:
      let place = me.profile.state.flatMap { s in me.profile.area.map { (state: s, area: $0) } }
      let local = try await feed(me: me.id, limit: 25, before: before, place: place)
      guard before == nil else { return local }
      let teams = await feedTeams(me)
      return Self.interleave(local, await teamVideos(teams))
    case .following:
      struct F: Decodable { let followee: UUID }
      let ids: [F] = (try? await decode(client.from("follows").select("followee").eq("follower", value: me.id))) ?? []
      return try await feed(me: me.id, limit: 25, before: before, authors: ids.map(\.followee))
    case .team:
      guard let crew = try await myCrew(me.id) else { return [] }
      let members = try await crewMembers(crew.crew.id)
      return try await feed(me: me.id, limit: 25, before: before, authors: members.map(\.userId))
    case .trending:
      guard before == nil else { return [] }
      let since = Date().addingTimeInterval(-14 * 24 * 3600)
      return try await feed(me: me.id, limit: 60).filter { $0.createdAt >= since && !$0.isEmbed }
        .sorted { ($0.likes * 5 + $0.views) > ($1.likes * 5 + $1.views) }
    }
  }

  /// The player's club and national team, or their country's big clubs when they follow none (lib/teams.ts feedTeams).
  public func feedTeams(_ me: Me) async -> [String] {
    let d = try? await profileDetails(me.id)
    let mine = [d?.favClub, d?.favNational].compactMap { $0 }
    if !mine.isEmpty { return mine }
    let country: [String: [String]] = ["PE": ["alianza-lima", "universitario", "melgar", "cienciano", "sport-boys"],
      "CO": ["atletico-nacional", "millonarios", "america-de-cali", "deportivo-cali", "sel-colombia"],
      "BR": ["flamengo", "corinthians", "palmeiras", "sao-paulo", "sel-brasil"], "US": ["inter-miami", "la-galaxy", "lafc", "sel-eeuu"], "SV": ["fas"]]
    return (country[me.profile.country] ?? []) + ["real-madrid", "barcelona"]
  }

  /// Official videos of these teams: two Shorts, then one regular video (lib/teams.ts teamFeed).
  public func teamVideos(_ teamIds: [String], limit: Int = 12) async -> [FeedPost] {
    guard !teamIds.isEmpty else { return [] }
    struct T: Decodable { let id: String; let name: String }
    struct V: Decodable { let video_id: String; let title: String?; let channel_title: String?; let published_at: Date; let short: Bool?; let source: String?; let teams: T? }
    let cols = "video_id,title,channel_title,published_at,short,source,teams(id,name)"
    async let sQ: [V] = decode(client.from("team_videos").select(cols).in("team_id", values: teamIds).eq("short", value: true).order("published_at", ascending: false).limit(limit))
    async let vQ: [V] = decode(client.from("team_videos").select(cols).in("team_id", values: teamIds).eq("short", value: false).order("published_at", ascending: false).limit(limit))
    let s = (try? await sQ) ?? [], v = (try? await vQ) ?? []
    var mixed: [V] = [], i = 0, j = 0
    while mixed.count < limit && (i < s.count || j < v.count) {
      if i < s.count { mixed.append(s[i]); i += 1 }
      if i < s.count && mixed.count < limit { mixed.append(s[i]); i += 1 }
      if j < v.count && mixed.count < limit { mixed.append(v[j]); j += 1 }
    }
    return mixed.map { x in
      let name = x.teams?.name ?? x.channel_title ?? (x.source == "instagram" ? "Instagram" : "YouTube")
      var p = FeedPost(id: Self.stableId("team:" + x.video_id), userId: UUID(), kind: x.source == "instagram" ? .instagram : .youtube, mediaURL: nil,
                       embedId: x.video_id, embedAuthor: name, caption: x.title, isGoal: false, createdAt: x.published_at, courtName: nil,
                       author: PlayerRef(displayName: name, handle: ""), level: 0, likes: 0, liked: false, comments: 0, views: 0)
      p.isTeam = true
      return p
    }
  }

  /// One team video after every three posts; with almost no posts, the team videos carry the feed (lib/youtube.ts interleave).
  static func interleave(_ main: [FeedPost], _ extra: [FeedPost], every: Int = 3) -> [FeedPost] {
    guard !extra.isEmpty else { return main }
    var out: [FeedPost] = [], e = 0
    for (i, m) in main.enumerated() {
      out.append(m)
      if (i + 1) % every == 0 && e < extra.count { out.append(extra[e]); e += 1 }
    }
    if main.count < every { out += extra[e..<min(e + 6, extra.count)] }
    return out
  }

  /// The same id every time for the same video, so the feed doesn't jump when it reloads.
  static func stableId(_ s: String) -> UUID {
    var h1: UInt64 = 0xcbf29ce484222325, h2: UInt64 = 0x84222325cbf29ce4
    for b in s.utf8 { h1 = (h1 ^ UInt64(b)) &* 0x100000001b3; h2 = (h2 ^ UInt64(b)) &* 0x1000193 }
    var bytes = [UInt8](repeating: 0, count: 16)
    for k in 0..<8 { bytes[k] = UInt8((h1 >> (8 * UInt64(k))) & 0xff); bytes[8 + k] = UInt8((h2 >> (8 * UInt64(k))) & 0xff) }
    return UUID(uuid: (bytes[0], bytes[1], bytes[2], bytes[3], bytes[4], bytes[5], bytes[6], bytes[7], bytes[8], bytes[9], bytes[10], bytes[11], bytes[12], bytes[13], bytes[14], bytes[15]))
  }
}

extension VenzeAPI {
  /// How many games a player has organized (the first-1v1 invitation shows until the first one).
  public func organizedCount(_ uid: UUID) async -> Int {
    (try? await client.from("games").select("id", head: true, count: .exact).eq("created_by", value: uid).execute().count) ?? 0
  }
  public func myInvites() async -> Int {
    (try? VenzeJSON.decoder.decode(Int.self, from: try await client.rpc("my_invites").execute().data)) ?? 0
  }
}
