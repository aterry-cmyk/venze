import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

public struct Comment: Decodable, Sendable, Identifiable, Equatable {
  public let id: String
  public let body: String
  public let createdAt: Date
  public let userId: UUID
  public let profiles: PlayerRef?
  enum CodingKeys: String, CodingKey { case id, body, profiles; case createdAt = "created_at", userId = "user_id" }
}

/// A game the player checked in to: a goal clip must come from one of these.
public struct PlayedGame: Sendable, Identifiable, Hashable {
  public let id: UUID
  public let courtId: UUID
  public let label: String
}

/// What the player fills in to publish a clip or photo (the same fields as the website's upload).
public struct NewPost: Encodable, Sendable {
  public var mediaPath: String
  public var kind: String          // "video" | "image"
  public var caption = ""
  public var courtId: String?
  public var crewOnly = false
  public var gameId: String?
  public var isGoal = false
  public var frames: [String] = [] // a few JPEG data URLs from the video, for the moderator
  public init(mediaPath: String, kind: String) { self.mediaPath = mediaPath; self.kind = kind }
}

public enum PublishResult: Sendable, Equatable { case published, held(String) }

/// Editing your profile (the website's edit page fields).
public struct ProfileEdit: Encodable, Sendable, Equatable {
  public var name: String
  public var bio: String
  public var position: String
  public var foot: String
  public var country: String
  public var state: String
  public var area: String
  public var favClub: String
  public var favNational: String
  public init(name: String, bio: String, position: String, foot: String, country: String, state: String, area: String, favClub: String, favNational: String) {
    self.name = name; self.bio = bio; self.position = position; self.foot = foot; self.country = country
    self.state = state; self.area = area; self.favClub = favClub; self.favNational = favNational
  }
}

/// A player's public page: who they are, their numbers, their clips, whether you follow them.
public struct PlayerPage: Sendable {
  public let profile: Profile
  public let stats: PlayerStats
  public let posts: [FeedPost]
  public let followers: Int
  public let following: Int
  public var iFollow: Bool
  public let favClub: String?
}

extension VenzeAPI {
  // MARK: Comments

  public func comments(on post: UUID) async throws -> [Comment] {
    do {
      return try await decode(client.from("comments").select("id,body,created_at,user_id,profiles(display_name,handle,avatar_cfg)")
        .eq("post_id", value: post).order("created_at").limit(200))
    } catch { throw VenzeError.from(error) }
  }

  /// Read by the moderator on Venze's server first.
  public func addComment(on post: UUID, body: String) async throws {
    struct B: Encodable { let postId: String; let body: String }
    let text = body.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !text.isEmpty else { throw VenzeError("Escribe un comentario.") }
    try await native("/api/native/comment", body: B(postId: post.uuidString.lowercased(), body: String(text.prefix(300))))
  }

  public func deleteComment(_ id: String) async throws {
    do { try await client.from("comments").delete().eq("id", value: id).execute() }
    catch { throw VenzeError.from(error) }
  }

  // MARK: Posts

  /// Games the player checked in to, newest first (a goal has to come from one).
  public func playedGames(_ uid: UUID, region: Region) async throws -> [PlayedGame] {
    struct Row: Decodable {
      struct G: Decodable {
        let id: UUID; let mode: String; let startsAt: Date; let courtId: UUID; let courts: CourtName?
        struct CourtName: Decodable { let name: String }
        enum CodingKeys: String, CodingKey { case id, mode, courts; case startsAt = "starts_at", courtId = "court_id" }
      }
      let games: G?
    }
    do {
      let rows: [Row] = try await decode(client.from("game_players").select("game_id,games!inner(id,mode,starts_at,court_id,courts(name))")
        .eq("user_id", value: uid).not("checked_in_at", operator: .is, value: "null").order("joined_at", ascending: false).limit(15))
      return rows.compactMap(\.games).map { g in
        PlayedGame(id: g.id, courtId: g.courtId, label: "\(Mode.name(g.mode)) · \(g.courts?.name ?? "cancha") · \(region.when(g.startsAt))")
      }
    } catch { throw VenzeError.from(error) }
  }

  /// Publishes an uploaded clip or photo. The caption and picture are checked on Venze's server; a flagged post is
  /// held for the team to review (with the message that explains it).
  public func publish(_ p: NewPost) async throws -> PublishResult {
    struct R: Decodable { let ok: Bool; let held: Bool?; let message: String?; let error: String? }
    let r: R = try await nativeJSON("/api/native/post", body: p)
    if !r.ok { throw VenzeError(r.error ?? "No se pudo publicar. Inténtalo de nuevo.") }
    return r.held == true ? .held(r.message ?? "Tu publicación está en revisión.") : .published
  }

  public func deletePost(_ id: UUID, mediaPath: String?) async throws {
    do {
      try await client.from("posts").delete().eq("id", value: id).execute()
      if let mediaPath { _ = try? await client.storage.from(VenzeConfig.mediaBucket).remove(paths: [mediaPath]) }
    } catch { throw VenzeError.from(error) }
  }

  /// Sends a post or a player to the Venze team for review.
  public func report(post: UUID? = nil, user: UUID? = nil, reason: String) async throws {
    struct R: Encodable { let reporter: String; let post_id: String?; let user_id: String?; let reason: String }
    guard let me = currentUserId else { throw VenzeError("Tu sesión venció. Vuelve a entrar.") }
    do {
      try await client.from("reports").insert(R(reporter: me.uuidString.lowercased(), post_id: post?.uuidString.lowercased(),
                                                user_id: user?.uuidString.lowercased(), reason: reason.isEmpty ? "Reportado desde la app" : reason)).execute()
    } catch { throw VenzeError.from(error) }
  }

  // MARK: Players

  public func player(handle: String) async throws -> PlayerPage? {
    do {
      let rows: [Profile] = try await decode(client.from("profiles")
        .select("id,display_name,handle,country,state,area,position,foot,bio,avatar_path,avatar_cfg,is_minor,onboarded_at")
        .eq("handle", value: handle.lowercased()).limit(1))
      guard let p = rows.first, let me = currentUserId else { return nil }
      async let statsQ: [PlayerStats] = decode(client.from("player_stats")
        .select("level,points,games,wins,draws,losses,mvps,goals_done,fair_play,platinum,verified,no_shows").eq("user_id", value: p.id).limit(1))
      async let followersQ = client.from("follows").select("follower", head: true, count: .exact).eq("followee", value: p.id).execute().count
      async let followingQ = client.from("follows").select("followee", head: true, count: .exact).eq("follower", value: p.id).execute().count
      async let mineQ = client.from("follows").select("followee", head: true, count: .exact).eq("follower", value: me).eq("followee", value: p.id).execute().count
      struct Fav: Decodable { let fav_club: String? }
      struct TeamName: Decodable { let name: String }
      let favId = ((try? await decode(client.from("profiles").select("fav_club").eq("id", value: p.id).limit(1))) as [Fav]?)?.first?.fav_club
      var favName: String?
      if let favId { favName = ((try? await decode(client.from("teams").select("name").eq("id", value: favId).limit(1))) as [TeamName]?)?.first?.name }
      let posts = try await feed(me: me, limit: 30, author: p.id)
      return PlayerPage(profile: p, stats: (try await statsQ).first ?? .empty, posts: posts,
                        followers: (try? await followersQ) ?? 0, following: (try? await followingQ) ?? 0,
                        iFollow: ((try? await mineQ) ?? 0) > 0, favClub: favName)
    } catch { throw VenzeError.from(error) }
  }

  public func setFollow(_ user: UUID, on: Bool) async throws {
    struct F: Encodable { let follower: String; let followee: String }
    guard let me = currentUserId else { throw VenzeError("Tu sesión venció. Vuelve a entrar.") }
    do {
      if on { try await client.from("follows").insert(F(follower: me.uuidString.lowercased(), followee: user.uuidString.lowercased())).execute() }
      else { try await client.from("follows").delete().eq("follower", value: me).eq("followee", value: user).execute() }
    } catch let p as PostgrestError where p.code == "23505" { return }
    catch { throw VenzeError.from(error) }
  }

  /// Blocking hides their clips and games from you, and stops following them.
  public func block(_ user: UUID) async throws {
    struct B: Encodable { let blocker: String; let blocked: String }
    guard let me = currentUserId else { throw VenzeError("Tu sesión venció. Vuelve a entrar.") }
    do {
      try await client.from("blocks").insert(B(blocker: me.uuidString.lowercased(), blocked: user.uuidString.lowercased())).execute()
      try await client.from("follows").delete().eq("follower", value: me).eq("followee", value: user).execute()
    } catch let p as PostgrestError where p.code == "23505" { return }
    catch { throw VenzeError.from(error) }
  }

  // MARK: Profile

  public func profileDetails(_ uid: UUID) async throws -> (favClub: String?, favNational: String?) {
    struct R: Decodable { let fav_club: String?; let fav_national: String? }
    do {
      let r: [R] = try await decode(client.from("profiles").select("fav_club,fav_national").eq("id", value: uid).limit(1))
      return (r.first?.fav_club, r.first?.fav_national)
    } catch { throw VenzeError.from(error) }
  }

  /// The name and bio are read by the moderator on Venze's server.
  public func editProfile(_ e: ProfileEdit) async throws {
    try await native("/api/native/profile", body: e)
  }

  /// A photo for your profile card: uploaded, then saved on your profile.
  public func setAvatar(path: String) async throws {
    guard let me = currentUserId else { throw VenzeError("Tu sesión venció. Vuelve a entrar.") }
    struct U: Encodable { let avatar_path: String }
    do { try await client.from("profiles").update(U(avatar_path: path)).eq("id", value: me).execute() }
    catch { throw VenzeError.from(error) }
  }

  /// A signed link to a photo in storage (an hour).
  public func signedURL(_ path: String) async -> URL? {
    try? await client.storage.from(VenzeConfig.mediaBucket).createSignedURL(path: path, expiresIn: 3600)
  }

  // MARK: Server calls that return data

  func nativeJSON<B: Encodable, R: Decodable>(_ path: String, body: B) async throws -> R {
    guard let token = try? await client.auth.session.accessToken else { throw VenzeError("Tu sesión venció. Vuelve a entrar.") }
    var req = URLRequest(url: VenzeConfig.page(path))
    req.httpMethod = "POST"
    req.setValue("application/json", forHTTPHeaderField: "Content-Type")
    req.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
    req.httpBody = try JSONEncoder().encode(body)
    let data: Data
    do { (data, _) = try await URLSession.shared.data(for: req) }
    catch { throw VenzeError("Sin conexión. Revisa tu internet e intenta de nuevo.", detail: String(describing: error)) }
    do { return try JSONDecoder().decode(R.self, from: data) }
    catch { throw VenzeError("No se pudo. Inténtalo de nuevo.", detail: String(decoding: data.prefix(300), as: UTF8.self)) }
  }
}

extension VenzeAPI {
  /// How many clips and photos a player has posted (the first-steps checklist).
  public func postCount(_ uid: UUID) async -> Int {
    (try? await client.from("posts").select("id", head: true, count: .exact).eq("user_id", value: uid).execute().count) ?? 0
  }
}
