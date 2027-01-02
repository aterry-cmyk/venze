import Foundation
@_exported import Supabase

/// What went wrong, in words a player can act on. The database's own rule messages are passed through.
public struct VenzeError: LocalizedError, Sendable, Equatable {
  public let message: String
  /// What actually happened, for the logs (never shown to the player).
  public let detail: String?
  public init(_ message: String, detail: String? = nil) { self.message = message; self.detail = detail }
  public var errorDescription: String? { message }
  public static func == (a: VenzeError, b: VenzeError) -> Bool { a.message == b.message }

  /// Same rules as lib/errors.ts: a rule the database enforces says why; anything else gets a plain retry message.
  public static func from(_ error: Error, fallback: String = "No se pudo. Inténtalo de nuevo.") -> VenzeError {
    if let v = error as? VenzeError { return v }
    if let p = error as? PostgrestError {
      if p.code == "P0001", !p.message.isEmpty { return VenzeError(dbToSpanish(p.message)) }
      if p.code == "23505" { return VenzeError("Eso ya existe.") }
      if p.code == "42501" { return VenzeError("No puedes hacer eso.") }
    }
    if let a = error as? AuthError {
      let m = a.message.lowercased()
      if m.contains("invalid login") || m.contains("invalid credentials") { return VenzeError("Correo o contraseña incorrectos.") }
      if m.contains("email not confirmed") { return VenzeError("Confirma tu correo primero: te enviamos un enlace.") }
      if m.contains("rate limit") || m.contains("too many") { return VenzeError("Demasiados intentos. Espera un minuto.") }
    }
    if (error as? URLError) != nil { return VenzeError("Sin conexión. Revisa tu internet e intenta de nuevo.", detail: String(describing: error)) }
    return VenzeError(fallback, detail: String(describing: error))
  }
}

/// Every call the app makes to the database. Reads go straight to the tables (the database's row rules decide what
/// each player sees); changes go through the same database functions the website uses.
public final class VenzeAPI: Sendable {
  public let client: SupabaseClient

  public init(client: SupabaseClient) { self.client = client }

  /// The app's client. On a phone the session is kept in the Keychain; elsewhere (tests) pass a storage.
  public static func live(storage: (any AuthLocalStorage)? = nil) -> VenzeAPI {
    #if os(Linux) || os(Android)
    let store: any AuthLocalStorage = storage ?? MemoryStorage()
    #else
    let store: any AuthLocalStorage = storage ?? KeychainLocalStorage()
    #endif
    let options = SupabaseClientOptions(auth: .init(storage: store, emitLocalSessionAsInitialSession: true))
    return VenzeAPI(client: SupabaseClient(supabaseURL: VenzeConfig.supabaseURL, supabaseKey: VenzeConfig.publishableKey, options: options))
  }

  // MARK: Signing in

  public func signIn(email: String, password: String) async throws {
    do { _ = try await client.auth.signIn(email: email.trimmingCharacters(in: .whitespaces).lowercased(), password: password) }
    catch { throw VenzeError.from(error, fallback: "No pudimos iniciar sesión. Inténtalo de nuevo.") }
  }

  public func sendPasswordReset(email: String) async throws {
    do { try await client.auth.resetPasswordForEmail(email.trimmingCharacters(in: .whitespaces).lowercased(), redirectTo: VenzeConfig.page("/auth/callback?next=/reset")) }
    catch { throw VenzeError.from(error) }
  }

  public func signOut() async { try? await client.auth.signOut() }

  public var currentUserId: UUID? { client.auth.currentUser?.id }

  /// The session as the website stores it (see ``WebSession``), or nil when signed out.
  public func webCookies() async -> [(name: String, value: String)] {
    guard let session = try? await client.auth.session,
          let json = try? AuthClient.Configuration.jsonEncoder.encode(session) else { return [] }
    return WebSession.cookies(sessionJSON: json)
  }

  /// Takes over a session the website created or refreshed (sign-up and first setup happen there for now).
  /// Returns true when the app is now signed in with it.
  @discardableResult
  public func adoptWebSession(cookies: [String: String]) async -> Bool {
    guard let json = WebSession.sessionJSON(from: cookies),
          let s = try? AuthClient.Configuration.jsonDecoder.decode(Session.self, from: json) else { return false }
    if let mine = try? await client.auth.session, mine.refreshToken == s.refreshToken { return true }
    return (try? await client.auth.setSession(accessToken: s.accessToken, refreshToken: s.refreshToken)) != nil
  }

  // MARK: The player

  /// The signed-in player, or nil when they haven't finished setting up their profile.
  public func me() async throws -> Me? {
    guard let uid = currentUserId else { return nil }
    do {
      let rows: [Profile] = try await decode(client.from("profiles")
        .select("id,display_name,handle,country,state,area,position,foot,bio,avatar_path,avatar_cfg,is_minor,onboarded_at")
        .eq("id", value: uid).limit(1))
      guard let profile = rows.first else { return nil }
      let stats: [PlayerStats] = try await decode(client.from("player_stats")
        .select("level,points,games,wins,draws,losses,mvps,goals_done,fair_play,platinum,verified,no_shows,suspended_until").eq("user_id", value: uid).limit(1))
      return Me(profile: profile, stats: stats.first ?? .empty)
    } catch { throw VenzeError.from(error) }
  }

  /// Apple requires that an account can be deleted from inside the app.
  public func deleteAccount() async throws {
    do { try await client.rpc("delete_my_account").execute() }
    catch { throw VenzeError.from(error) }
    await signOut()
  }

  // MARK: Games

  static let gameSelect = "id,mode,starts_at,duration_min,status,cost_total,private,ranked,notes,created_by,carrier,"
    + "tournament_id,home_score,away_score,winner,tiebreak,settled_at,teams_at,"
    + "home:crews!games_home_crew_fkey(id,name,tag),away:crews!games_away_crew_fkey(id,name,tag),"
    + "courts(id,name,lat,lng,district,state,country,address,surface,lit,kind,price_hour),"
    + "game_players(user_id,side,captain,checked_in_at,paid,profiles(display_name,handle,avatar_cfg))"

  /// Open pickup games in the player's country: their area first, then their state, then anywhere (like Home on the web).
  public func openGames(for me: Me, limit: Int = 20, now: Date = Date()) async throws -> [Game] {
    let since = VenzeJSON.isoString(now.addingTimeInterval(-45 * 60))
    func listed() -> PostgrestFilterBuilder {
      client.from("games").select(Self.gameSelect.replacingOccurrences(of: "courts(", with: "courts!inner("))
        .eq("status", value: "scheduled").eq("private", value: false).is("tournament_id", value: nil).is("home_crew", value: nil)
        .eq("courts.country", value: me.profile.country).gte("starts_at", value: since)
    }
    do {
      if let st = me.profile.state, let area = me.profile.area {
        let near: [Game] = try await decode(listed().eq("courts.state", value: st).eq("courts.district", value: area).order("starts_at").limit(limit))
        if !near.isEmpty { return near }
      }
      if let st = me.profile.state {
        let state: [Game] = try await decode(listed().eq("courts.state", value: st).order("starts_at").limit(limit))
        if !state.isEmpty { return state }
      }
      return try await decode(listed().order("starts_at").limit(limit))
    } catch { throw VenzeError.from(error) }
  }

  /// Games the player is in that haven't finished, soonest first.
  public func myGames(_ uid: UUID, now: Date = Date()) async throws -> [Game] {
    struct Row: Decodable { let games: Game? }
    do {
      let rows: [Row] = try await decode(client.from("game_players").select("games(\(Self.gameSelect))").eq("user_id", value: uid))
      let cutoff = now.addingTimeInterval(-6 * 3600)
      return rows.compactMap(\.games)
        .filter { ["scheduled", "awaiting"].contains($0.status) && $0.startsAt > cutoff }
        .sorted { $0.startsAt < $1.startsAt }
    } catch { throw VenzeError.from(error) }
  }

  public func game(_ id: UUID) async throws -> Game? {
    do {
      let rows: [Game] = try await decode(client.from("games").select(Self.gameSelect).eq("id", value: id).limit(1))
      return rows.first
    } catch { throw VenzeError.from(error) }
  }

  public func join(_ game: UUID) async throws {
    do { try await client.rpc("join_game", params: ["p_game": game.uuidString.lowercased(), "p_side": "any"]).execute() }
    catch { throw VenzeError.from(error) }
  }

  public func leave(_ game: UUID) async throws {
    do { try await client.rpc("leave_game", params: ["p_game": game.uuidString.lowercased()]).execute() }
    catch { throw VenzeError.from(error) }
  }

  /// Checks in at the court; the database checks the player is close enough and returns how far they are, in meters.
  public func checkIn(_ game: UUID, lat: Double, lng: Double) async throws -> Int {
    struct P: Encodable { let p_game: String; let p_lat: Double; let p_lng: Double }
    do {
      let data = try await client.rpc("check_in", params: P(p_game: game.uuidString.lowercased(), p_lat: lat, p_lng: lng)).execute().data
      return Int(String(decoding: data, as: UTF8.self).trimmingCharacters(in: .whitespacesAndNewlines)) ?? 0
    } catch { throw VenzeError.from(error) }
  }

  /// What a player fills in to organize a game.
  public struct NewGame: Sendable {
    public var court: UUID
    public var startsAt: Date
    public var mode = "5v5"
    public var duration = 60
    public var ranked = true
    public var inviteOnly = false
    public var paid = false
    public var cost: Double?
    public var payTo = ""
    public var notes = ""
    /// A game of the captain's team (p_home_crew), optionally challenging one team (p_away_crew).
    public var homeCrew: UUID?
    public var awayCrew: UUID?
    public init(court: UUID, startsAt: Date) { self.court = court; self.startsAt = startsAt }

    /// The same checks the website makes before asking the database.
    public var problem: String? {
      if paid, !((cost ?? 0) > 0) { return "Escribe cuánto cuesta la cancha." }
      if startsAt < Date().addingTimeInterval(-60) { return "Elige una hora que todavía no pasó." }
      return nil
    }
  }

  /// Organizes a game and returns its id.
  public func createGame(_ g: NewGame) async throws -> UUID {
    if let p = g.problem { throw VenzeError(p) }
    struct P: Encodable {
      let p_mode: String; let p_ranked: Bool; let p_private: Bool; let p_court: String; let p_starts_at: String
      let p_duration: Int; let p_level_min: Int; let p_level_max: Int; let p_notes: String?; let p_cost: Double?; let p_pay_to: String?
      let p_home_crew: String?; let p_away_crew: String?
    }
    let notes = g.notes.trimmingCharacters(in: .whitespacesAndNewlines), payTo = g.payTo.trimmingCharacters(in: .whitespacesAndNewlines)
    let params = P(p_mode: g.mode, p_ranked: g.ranked, p_private: g.inviteOnly, p_court: g.court.uuidString.lowercased(),
                   p_starts_at: VenzeJSON.isoString(g.startsAt), p_duration: g.duration, p_level_min: 0, p_level_max: 100,
                   p_notes: notes.isEmpty ? nil : notes, p_cost: g.paid ? g.cost : nil, p_pay_to: g.paid && !payTo.isEmpty ? payTo : nil,
                   p_home_crew: g.homeCrew?.uuidString.lowercased(), p_away_crew: g.homeCrew == nil ? nil : g.awayCrew?.uuidString.lowercased())
    do {
      let data = try await client.rpc("create_game", params: params).execute().data
      let id = try VenzeJSON.decoder.decode(String.self, from: data)
      guard let uuid = UUID(uuidString: id) else { throw VenzeError("No se pudo organizar el partido.") }
      return uuid
    } catch { throw VenzeError.from(error) }
  }

  // MARK: Courts

  /// Courts around a point, nearest first.
  public func nearbyCourts(lat: Double, lng: Double, km: Double = 10) async throws -> [NearbyCourt] {
    struct P: Encodable { let p_lat: Double; let p_lng: Double; let p_km: Double }
    do {
      let data = try await client.rpc("nearby_courts", params: P(p_lat: lat, p_lng: lng, p_km: km)).execute().data
      return try VenzeJSON.decoder.decode([NearbyCourt].self, from: data)
    } catch { throw VenzeError.from(error) }
  }

  public func court(_ id: UUID) async throws -> Court? {
    do {
      let rows: [Court] = try await decode(client.from("courts").select("id,name,lat,lng,district,state,country,address,surface,lit,kind,price_hour,verified,contact,sizes,zone_id").eq("id", value: id).limit(1))
      return rows.first
    } catch { throw VenzeError.from(error) }
  }

  /// The three teams with the biggest share of a zone.
  public func zoneLeaders(_ zone: UUID) async -> [ZoneLeader] {
    struct Z: Decodable { let share: Double?; let crew_id: UUID? }
    struct C: Decodable { let id: UUID; let name: String; let tag: String? }
    let z: [Z] = (try? await decode(client.from("zone_control").select("share,crew_id").eq("zone_id", value: zone).order("share", ascending: false).limit(3))) ?? []
    let ids = z.compactMap(\.crew_id)
    guard !ids.isEmpty else { return [] }
    let crews: [C] = (try? await decode(client.from("crews").select("id,name,tag").in("id", values: ids.map { $0.uuidString.lowercased() }))) ?? []
    return z.compactMap { row in
      guard let id = row.crew_id, let c = crews.first(where: { $0.id == id }) else { return nil }
      return ZoneLeader(id: id, name: c.name, tag: c.tag, share: Int((row.share ?? 0).rounded()))
    }
  }

  /// Upcoming open games at one court.
  public func games(at court: UUID, now: Date = Date()) async throws -> [Game] {
    do {
      return try await decode(client.from("games").select(Self.gameSelect).eq("court_id", value: court).eq("status", value: "scheduled")
        .eq("private", value: false).gte("starts_at", value: VenzeJSON.isoString(now.addingTimeInterval(-45 * 60))).order("starts_at").limit(10))
    } catch { throw VenzeError.from(error) }
  }

  // MARK: Feed

  static let postSelect = "id,user_id,views,media_path,media_kind,embed_kind,embed_id,embed_author,is_goal,caption,created_at,"
    + "courts(name),profiles!posts_user_id_fkey!inner(display_name,handle,avatar_cfg,player_stats(level,platinum)),likes(count),comments(count)"

  /// The newest posts, with uploaded clips and photos signed for an hour and whether the player liked each one.
  public func feed(me uid: UUID, limit: Int = 20, before: Date? = nil, author: UUID? = nil,
                   authors: [UUID]? = nil, place: (state: String, area: String)? = nil) async throws -> [FeedPost] {
    do {
      var q = client.from("posts").select(Self.postSelect)
      if let before { q = q.lt("created_at", value: VenzeJSON.isoString(before)) }
      if let author { q = q.eq("user_id", value: author) }
      if let authors { q = q.in("user_id", values: authors.isEmpty ? ["00000000-0000-0000-0000-000000000000"] : authors.map { $0.uuidString.lowercased() }) }
      var rows: [PostRow] = try await decode(q.order("created_at", ascending: false).limit(limit))
      // "Para ti": the player's own area first (the website's loadFeed place), only on the first page
      if let place, before == nil, author == nil, authors == nil {
        let near: [PostRow] = (try? await decode(client.from("posts").select(Self.postSelect).eq("profiles.state", value: place.state)
          .eq("profiles.area", value: place.area).is("embed_kind", value: nil).order("created_at", ascending: false).limit(12))) ?? []
        var seen = Set<UUID>()
        rows = (near + rows).filter { seen.insert($0.id).inserted }
      }
      let paths = Array(Set(rows.compactMap(\.mediaPath)))
      var urls: [String: URL] = [:]
      if !paths.isEmpty {
        let signed: [SignedURLResult] = try await client.storage.from(VenzeConfig.mediaBucket).createSignedURLs(paths: paths, expiresIn: 3600)
        for case let .success(path, url) in signed { urls[path] = url }
      }
      let ids = rows.map { $0.id.uuidString.lowercased() }
      struct Like: Decodable { let post_id: UUID }
      let liked: Set<UUID> = ids.isEmpty ? [] : Set((try await decode(client.from("likes").select("post_id").eq("user_id", value: uid).in("post_id", values: ids)) as [Like]).map(\.post_id))
      return rows.compactMap { r in
        guard let kind = r.kind else { return nil }
        if !Self.isEmbed(kind), r.mediaPath.flatMap({ urls[$0] }) == nil { return nil }
        return FeedPost(id: r.id, userId: r.userId, kind: kind, mediaURL: r.mediaPath.flatMap { urls[$0] }, embedId: r.embedId,
                        embedAuthor: r.embedAuthor, caption: r.caption, isGoal: r.isGoal ?? false, createdAt: r.createdAt,
                        courtName: r.courts?.name, author: PlayerRef(displayName: r.profiles.displayName, handle: r.profiles.handle, avatar: r.profiles.avatar),
                        level: r.profiles.playerStats?.level ?? 0, likes: r.likes.first?.count ?? 0, liked: liked.contains(r.id),
                        comments: r.comments.first?.count ?? 0, views: r.views ?? 0)
      }
    } catch { throw VenzeError.from(error) }
  }

  static func isEmbed(_ k: FeedPost.Kind) -> Bool { [.tiktok, .youtube, .instagram, .facebook].contains(k) }

  public func setLike(_ post: UUID, me uid: UUID, on: Bool) async throws {
    struct Like: Encodable { let post_id: String; let user_id: String }
    do {
      if on { try await client.from("likes").insert(Like(post_id: post.uuidString.lowercased(), user_id: uid.uuidString.lowercased())).execute() }
      else { try await client.from("likes").delete().eq("post_id", value: post).eq("user_id", value: uid).execute() }
    } catch let p as PostgrestError where p.code == "23505" {
      return  // already liked on another device
    } catch { throw VenzeError.from(error) }
  }

  /// Counts a view (once per player per post; the database ignores repeats).
  public func view(_ post: UUID) async {
    _ = try? await client.rpc("view_post", params: ["p_post": post.uuidString.lowercased()]).execute()
  }

  // MARK: Helpers

  func decode<T: Decodable>(_ query: PostgrestTransformBuilder) async throws -> T {
    try VenzeJSON.decoder.decode(T.self, from: try await query.execute().data)
  }
  func decode<T: Decodable>(_ query: PostgrestFilterBuilder) async throws -> T {
    try VenzeJSON.decoder.decode(T.self, from: try await query.execute().data)
  }
}

/// A session kept only in memory (tests, and platforms without a Keychain).
public final class MemoryStorage: AuthLocalStorage, @unchecked Sendable {
  private var items: [String: Data] = [:]
  private let lock = NSLock()
  public init() {}
  public func store(key: String, value: Data) throws { lock.lock(); items[key] = value; lock.unlock() }
  public func retrieve(key: String) throws -> Data? { lock.lock(); defer { lock.unlock() }; return items[key] }
  public func remove(key: String) throws { lock.lock(); items[key] = nil; lock.unlock() }
}
