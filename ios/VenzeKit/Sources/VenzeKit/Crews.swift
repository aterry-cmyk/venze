import Foundation

public struct Crew: Decodable, Sendable, Identifiable, Equatable, Hashable {
  public let id: UUID
  public let name: String
  public let tag: String
  public let area: String?
  public let open: Bool
  public let youth: Bool
}

/// The player's team and their role in it ("captain" or "member").
public struct MyCrew: Sendable, Equatable {
  public let crew: Crew
  public let role: String
  public var isCaptain: Bool { role == "captain" }
}

public struct CrewMember: Sendable, Identifiable, Equatable {
  public let userId: UUID
  public let role: String
  public let name: String
  public let handle: String
  public let level: Int
  public var avatar: AvatarConfig? = nil
  public var id: UUID { userId }
}

public struct CrewRecord: Sendable, Equatable { public let won: Int; public let drawn: Int; public let lost: Int; public let zones: Int }

public struct Friend: Sendable, Identifiable, Hashable {
  public let id: UUID
  public let name: String
  public let handle: String
  public let area: String?
  public var avatar: AvatarConfig? = nil
}

extension VenzeAPI {
  private func lower(_ u: UUID) -> String { u.uuidString.lowercased() }

  public func myCrew(_ uid: UUID) async throws -> MyCrew? {
    struct Row: Decodable { let role: String; let crews: Crew? }
    do {
      let rows: [Row] = try await decode(client.from("crew_members").select("role,crews(id,name,tag,area,open,youth)").eq("user_id", value: uid).limit(1))
      guard let r = rows.first, let c = r.crews else { return nil }
      return MyCrew(crew: c, role: r.role)
    } catch { throw VenzeError.from(error) }
  }

  public func crewMembers(_ crew: UUID) async throws -> [CrewMember] {
    struct Row: Decodable {
      let user_id: UUID; let role: String; let profiles: P?
      struct P: Decodable {
        let display_name: String; let handle: String; let player_stats: S?; let avatar_cfg: SafeAvatar?
        struct S: Decodable { let level: Int? }
        init(from d: Decoder) throws {
          let c = try d.container(keyedBy: K.self)
          display_name = try c.decode(String.self, forKey: .display_name); handle = try c.decode(String.self, forKey: .handle)
          player_stats = (try? c.decodeIfPresent(S.self, forKey: .player_stats)) ?? (try? c.decodeIfPresent([S].self, forKey: .player_stats))?.first
          avatar_cfg = try? c.decodeIfPresent(SafeAvatar.self, forKey: .avatar_cfg)
        }
        enum K: String, CodingKey { case display_name, handle, player_stats, avatar_cfg }
      }
    }
    do {
      let rows: [Row] = try await decode(client.from("crew_members").select("user_id,role,profiles(display_name,handle,avatar_cfg,player_stats(level,platinum))")
        .eq("crew_id", value: crew).order("role").limit(30))
      return rows.map { CrewMember(userId: $0.user_id, role: $0.role, name: $0.profiles?.display_name ?? tr("Jugador"),
                                   handle: $0.profiles?.handle ?? "", level: $0.profiles?.player_stats?.level ?? 0, avatar: $0.profiles?.avatar_cfg?.value) }
    } catch { throw VenzeError.from(error) }
  }

  /// People asking to join (only the captain sees them).
  public func crewRequests(_ crew: UUID) async throws -> [Friend] {
    struct Row: Decodable { let user_id: UUID; let profiles: PlayerRef? }
    do {
      let rows: [Row] = try await decode(client.from("crew_requests").select("user_id,profiles(display_name,handle,avatar_cfg)").eq("crew_id", value: crew))
      return rows.map { Friend(id: $0.user_id, name: $0.profiles?.displayName ?? tr("Jugador"), handle: $0.profiles?.handle ?? "", area: nil, avatar: $0.profiles?.avatar) }
    } catch { throw VenzeError.from(error) }
  }

  /// Ranked wins, draws and losses, and zones the team controls (same count as the website).
  public func crewRecord(_ crew: UUID) async throws -> CrewRecord {
    struct G: Decodable { let home_crew: UUID?; let away_crew: UUID?; let home_score: Int?; let away_score: Int?; let tiebreak: String? }
    struct Z: Decodable { let zone_id: UUID }
    do {
      let id = lower(crew)
      let games: [G] = try await decode(client.from("games").select("home_crew,away_crew,home_score,away_score,tiebreak")
        .eq("status", value: "confirmed").eq("ranked", value: true).or("home_crew.eq.\(id),away_crew.eq.\(id)").limit(1000))
      let zones: [Z] = (try? await decode(client.from("zone_control").select("zone_id").eq("crew_id", value: crew))) ?? []
      var w = 0, d = 0, l = 0
      for g in games {
        let home = g.home_crew == crew
        let diff = (g.home_score ?? 0) - (g.away_score ?? 0)
        let r = diff > 0 ? "home" : diff < 0 ? "away" : (g.tiebreak ?? "draw")
        if r == "draw" { d += 1 } else if (r == "home") == home { w += 1 } else { l += 1 }
      }
      return CrewRecord(won: w, drawn: d, lost: l, zones: zones.count)
    } catch { throw VenzeError.from(error) }
  }

  /// The team's invite link: whoever opens it joins the team.
  public func crewInviteLink() async throws -> URL? {
    do {
      let data = try await client.rpc("crew_invite").execute().data
      guard let code = try? VenzeJSON.decoder.decode(String.self, from: data), !code.isEmpty else { return nil }
      return VenzeConfig.page("/join/\(code)")
    } catch { throw VenzeError.from(error) }
  }

  /// Teams to join near the player (under-16 players only see youth teams, like the website).
  public func openCrews(minor: Bool) async throws -> [Crew] {
    do {
      return try await decode(client.from("crews").select("id,name,tag,area,open,youth").is("event_id", value: nil)
        .eq("youth", value: minor).order("created_at", ascending: false).limit(30))
    } catch { throw VenzeError.from(error) }
  }

  public func myCrewRequests(_ uid: UUID) async throws -> Set<UUID> {
    struct R: Decodable { let crew_id: UUID }
    do { return Set((try await decode(client.from("crew_requests").select("crew_id").eq("user_id", value: uid)) as [R]).map(\.crew_id)) }
    catch { throw VenzeError.from(error) }
  }

  /// Joins an open team straight away, or asks a closed one. Returns "joined" or "requested".
  public func requestCrew(_ crew: UUID) async throws -> String {
    do {
      let data = try await client.rpc("request_crew", params: ["p_crew": lower(crew)]).execute().data
      return String(decoding: data, as: UTF8.self).contains("joined") ? "joined" : "requested"
    } catch { throw VenzeError.from(error) }
  }

  public func answerCrewRequest(_ crew: UUID, user: UUID, accept: Bool) async throws {
    struct P: Encodable { let p_crew: String; let p_user: String; let p_accept: Bool }
    do { try await client.rpc("answer_crew_request", params: P(p_crew: lower(crew), p_user: lower(user), p_accept: accept)).execute() }
    catch { throw VenzeError.from(error) }
  }

  public func leaveCrew() async throws {
    do { try await client.rpc("leave_crew").execute() } catch { throw VenzeError.from(error) }
  }

  /// "captain", "member", or "remove" (take them off the team).
  public func setCrewRole(_ user: UUID, role: String) async throws {
    do { try await client.rpc("set_crew_role", params: ["p_user": lower(user), "p_role": role]).execute() } catch { throw VenzeError.from(error) }
  }

  public func joinCrew(code: String) async throws {
    let c = code.trimmingCharacters(in: .whitespaces).components(separatedBy: "/").last ?? code
    do { try await client.rpc("join_crew_by_code", params: ["p_code": c]).execute() } catch { throw VenzeError.from(error) }
  }

  /// Creating a team: the name and tag are read by the moderator on Venze's server.
  public func createCrew(name: String, tag: String, country: String, state: String, area: String, open: Bool) async throws {
    struct B: Encodable { let name: String; let tag: String; let country: String; let state: String; let area: String; let open: Bool }
    try await native("/api/native/crew", body: B(name: name, tag: tag.uppercased(), country: country, state: state, area: area, open: open))
  }

  public func teamChatUnread() async -> Int {
    guard let data = try? await client.rpc("team_chat_unread").execute().data else { return 0 }
    return Int(String(decoding: data, as: UTF8.self).trimmingCharacters(in: .whitespacesAndNewlines)) ?? 0
  }

  public func markTeamChatRead() async { _ = try? await client.rpc("mark_team_chat_read").execute() }

  // MARK: Friends

  /// People you follow.
  public func following(_ uid: UUID) async throws -> [Friend] {
    struct Row: Decodable { let followee: UUID; let profiles: P?; struct P: Decodable { let display_name: String; let handle: String; let area: String?; let avatar_cfg: SafeAvatar? } }
    do {
      let rows: [Row] = try await decode(client.from("follows").select("followee,profiles!follows_followee_fkey(display_name,handle,area,avatar_cfg)").eq("follower", value: uid).limit(200))
      return rows.compactMap { r in r.profiles.map { Friend(id: r.followee, name: $0.display_name, handle: $0.handle, area: $0.area, avatar: $0.avatar_cfg?.value) } }
    } catch { throw VenzeError.from(error) }
  }

  /// People you played with recently (checked in to the same games).
  public func playedWith(_ uid: UUID) async throws -> [Friend] {
    struct G: Decodable { let game_id: UUID }
    struct Row: Decodable { let user_id: UUID; let profiles: P?; struct P: Decodable { let display_name: String; let handle: String; let area: String?; let avatar_cfg: SafeAvatar? } }
    do {
      let games: [G] = try await decode(client.from("game_players").select("game_id").eq("user_id", value: uid)
        .not("checked_in_at", operator: .is, value: "null").order("joined_at", ascending: false).limit(10))
      guard !games.isEmpty else { return [] }
      let rows: [Row] = try await decode(client.from("game_players").select("user_id,profiles(display_name,handle,area,avatar_cfg)")
        .in("game_id", values: games.map { lower($0.game_id) }).not("checked_in_at", operator: .is, value: "null").neq("user_id", value: uid).limit(100))
      var seen = Set<UUID>()
      return rows.compactMap { r in
        guard seen.insert(r.user_id).inserted, let p = r.profiles else { return nil }
        return Friend(id: r.user_id, name: p.display_name, handle: p.handle, area: p.area, avatar: p.avatar_cfg?.value)
      }
    } catch { throw VenzeError.from(error) }
  }

  public func searchPlayers(handle: String, me: UUID) async throws -> [Friend] {
    struct Row: Decodable { let id: UUID; let display_name: String; let handle: String; let area: String?; let avatar_cfg: SafeAvatar? }
    let q = handle.trimmingCharacters(in: .whitespaces).replacingOccurrences(of: "@", with: "").lowercased()
    guard q.count >= 2 else { return [] }
    do {
      let rows: [Row] = try await decode(client.from("profiles").select("id,display_name,handle,area,avatar_cfg").ilike("handle", pattern: "\(q)%").neq("id", value: me).limit(10))
      return rows.map { Friend(id: $0.id, name: $0.display_name, handle: $0.handle, area: $0.area, avatar: $0.avatar_cfg?.value) }
    } catch { throw VenzeError.from(error) }
  }

  /// The player's own invite link (friends who sign up from it are counted as invited by them).
  public func myInviteLink(handle: String) -> URL { VenzeConfig.page("/i/\(handle)") }
}

/// A zone and the team that controls most of it.
public struct ZoneStanding: Sendable, Identifiable, Hashable {
  public let id: UUID
  public let name: String
  public let lat: Double
  public let lng: Double
  public let radiusM: Double
  public let crewName: String?
  public let crewTag: String?
  public let share: Double
  public let wins: Int
}

extension VenzeAPI {
  /// Every zone with its leading team (the website's Zonas page).
  public func zoneStandings() async throws -> [ZoneStanding] {
    struct C: Decodable { let crew_id: UUID?; let share: Double?; let wins: Int?; let zone_id: UUID? }
    struct Z: Decodable { let id: UUID; let name: String; let lat: Double; let lng: Double; let radius_m: Double? }
    struct K: Decodable { let id: UUID; let name: String; let tag: String }
    do {
      let control: [C] = try await decode(client.from("zone_control").select("*").order("share", ascending: false).limit(200))
      let zones: [Z] = try await decode(client.from("zones").select("id,name,lat,lng,radius_m").limit(500))
      let crewIds = Array(Set(control.compactMap(\.crew_id))).map { $0.uuidString.lowercased() }
      let crews: [K] = crewIds.isEmpty ? [] : try await decode(client.from("crews").select("id,name,tag").in("id", values: crewIds))
      let crewBy = Dictionary(crews.map { ($0.id, $0) }, uniquingKeysWith: { a, _ in a })
      var leader: [UUID: C] = [:]
      for c in control { if let z = c.zone_id, leader[z] == nil { leader[z] = c } }
      return zones.map { z in
        let l = leader[z.id]; let k = l?.crew_id.flatMap { crewBy[$0] }
        return ZoneStanding(id: z.id, name: z.name, lat: z.lat, lng: z.lng, radiusM: z.radius_m ?? 800, crewName: k?.name, crewTag: k?.tag,
                            share: l?.share ?? 0, wins: l?.wins ?? 0)
      }
      .sorted { ($0.crewName == nil ? 1 : 0, -$0.share) < ($1.crewName == nil ? 1 : 0, -$1.share) }
    } catch { throw VenzeError.from(error) }
  }
}

extension VenzeAPI {
  /// Teams a captain can challenge: not their own, not event teams, youth with youth (the website's create page).
  public func challengeableCrews(mine: MyCrew) async throws -> [Crew] {
    do {
      return try await decode(client.from("crews").select("id,name,tag,area,open,youth").is("event_id", value: nil)
        .neq("id", value: mine.crew.id).eq("youth", value: mine.crew.youth).order("name").limit(200))
    } catch { throw VenzeError.from(error) }
  }
}

/// Another team's page (the website's /crews/[id]).
public struct CrewPage: Sendable, Equatable {
  public let crew: Crew
  /// Set for teams made in an official event's draft; they have no player list and can't be challenged.
  public let eventId: UUID?
  public let titles: [Title]
  public let zones: [Zone]
  public struct Title: Sendable, Equatable, Identifiable { public let id: UUID; public let name: String; public let official: Bool }
  public struct Zone: Sendable, Equatable, Identifiable { public let id: UUID; public let name: String; public let share: Int }
}

extension VenzeAPI {
  public func crewPage(_ id: UUID) async throws -> CrewPage? {
    struct C: Decodable { let id: UUID; let name: String; let tag: String; let area: String?; let open: Bool; let youth: Bool; let event_id: UUID? }
    struct T: Decodable { let id: UUID; let name: String; let official: Bool? }
    struct Z: Decodable { let zone_id: UUID?; let share: Double? }
    struct N: Decodable { let id: UUID; let name: String }
    do {
      let rows: [C] = try await decode(client.from("crews").select("id,name,tag,area,open,youth,event_id").eq("id", value: id).limit(1))
      guard let c = rows.first else { return nil }
      async let tq: [T] = decode(client.from("tournaments").select("id,name,official").eq("winner_crew", value: id).eq("status", value: "finished")
        .order("official", ascending: false).limit(12))
      async let zq: [Z] = decode(client.from("zone_control").select("zone_id,share").eq("crew_id", value: id).order("share", ascending: false))
      let titles = (try? await tq) ?? [], zs = (try? await zq) ?? []
      let zoneIds = zs.compactMap(\.zone_id)
      let names: [N] = zoneIds.isEmpty ? [] : ((try? await decode(client.from("zones").select("id,name").in("id", values: zoneIds.map(lower)))) ?? [])
      return CrewPage(crew: Crew(id: c.id, name: c.name, tag: c.tag, area: c.area, open: c.open, youth: c.youth), eventId: c.event_id,
                      titles: titles.map { .init(id: $0.id, name: $0.name, official: $0.official ?? false) },
                      zones: zs.compactMap { z in z.zone_id.map { zid in .init(id: zid, name: names.first { $0.id == zid }?.name ?? tr("Zona"), share: Int((z.share ?? 0).rounded())) } })
    } catch { throw VenzeError.from(error) }
  }
}
