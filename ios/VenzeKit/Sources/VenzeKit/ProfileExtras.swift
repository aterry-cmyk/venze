import Foundation

/// What the website's profile shows beyond the basics (app/(app)/me/page.tsx): views, followers, points per week,
/// recent results, goals on video, the first-game reward and scouting.
public struct ProfileExtras: Sendable, Equatable {
  public let views: Int
  public let followers: Int
  /// Points per week, oldest first (8 weeks), the last 4 weeks' total, and the change against the 4 before (lib/performance.ts).
  public let perWeek: [Int]
  public let recent: Int
  public let change: Int?
  /// Newest first: "W", "D" or "L" (lib/progress.ts recentForm).
  public let form: [String]
  public let goals: Int
  /// Friends who joined with your link and verified their number; whether you organized and played your first 1v1.
  public let invites: Int
  public let duelPlayed: Bool
  /// nil: not asked. false: asked, not paid yet. true: paid.
  public let rewardPaid: Bool?
  /// nil: not asked. false: asked, waiting. true: the Venze team looked at it.
  public let scoutHandled: Bool?

  public static let promoAmount = "$10"
  public static let promoInvites = 10

  /// "3 ganados seguidos": the streak at the top of the form.
  public var streak: (n: Int, kind: String)? {
    guard let first = form.first else { return nil }
    return (form.prefix { $0 == first }.count, first)
  }

  /// The same arithmetic as the website's weeklyPoints, from ledger rows.
  public static func weekly(_ rows: [(amount: Int, at: Date)], now: Date = Date(), weeks: Int = 8) -> (per: [Int], recent: Int, change: Int?) {
    let week: TimeInterval = 7 * 24 * 3600
    var per = Array(repeating: 0, count: weeks)
    for r in rows {
      let ago = Int(floor(now.timeIntervalSince(r.at) / week))
      if ago >= 0 && ago < weeks { per[weeks - 1 - ago] += r.amount }
    }
    let half = weeks / 2
    let recent = per[half...].reduce(0, +), before = per[..<half].reduce(0, +)
    return (per, recent, before > 0 ? Int((Double(recent - before) / Double(before) * 100).rounded()) : nil)
  }
}

public struct FanTeam: Decodable, Sendable, Identifiable, Equatable {
  public let id: String
  public let name: String
  public let kind: String
  public let color1: String?
  public let color2: String?
}

extension VenzeAPI {
  public func profileExtras(_ uid: UUID) async throws -> ProfileExtras {
    struct V: Decodable { let views: Int? }
    struct L: Decodable { let amount: Int; let created_at: Date }
    struct G: Decodable { let winner: String?; let starts_at: Date }
    struct P: Decodable { let side: String?; let games: G? }
    struct R: Decodable { let paid_at: Date? }
    struct S: Decodable { let handled_at: Date? }
    let since = VenzeJSON.isoString(Date().addingTimeInterval(-8 * 7 * 24 * 3600))
    do {
      async let views: [V] = decode(client.from("posts").select("views").eq("user_id", value: uid).limit(2000))
      async let followers = client.from("follows").select("follower", head: true, count: .exact).eq("followee", value: uid).execute().count
      async let ledger: [L] = decode(client.from("points_ledger").select("amount,created_at").eq("user_id", value: uid).gte("created_at", value: since).limit(2000))
      async let played: [P] = decode(client.from("game_players").select("side,games!inner(winner,status,starts_at,tournament_id)").eq("user_id", value: uid)
        .not("checked_in_at", operator: .is, value: "null").not("games.winner", operator: .is, value: "null").order("joined_at", ascending: false).limit(10))
      async let goals = client.from("posts").select("id", head: true, count: .exact).eq("user_id", value: uid).eq("is_goal", value: true).execute().count
      async let invites = client.rpc("my_invites").execute().data
      async let duel = client.rpc("my_first_duel").execute().data
      async let reward: [R] = decode(client.from("promo_rewards").select("paid_at").eq("user_id", value: uid).limit(1))
      async let scout: [S] = decode(client.from("scouting_requests").select("handled_at").eq("user_id", value: uid).limit(1))

      let w = ProfileExtras.weekly(try await ledger.map { ($0.amount, $0.created_at) })
      let form = try await played.filter { $0.games != nil && $0.side != "scorekeeper" }
        .sorted { $0.games!.starts_at > $1.games!.starts_at }
        .map { $0.games!.winner == "draw" ? "D" : $0.games!.winner == $0.side ? "W" : "L" }
      let inviteCount = (try? VenzeJSON.decoder.decode(Int.self, from: try await invites)) ?? 0
      let duelId = try? VenzeJSON.decoder.decode(String?.self, from: try await duel)
      let rw = try await reward.first, sc = try await scout.first
      return ProfileExtras(views: try await views.reduce(0) { $0 + ($1.views ?? 0) }, followers: (try await followers) ?? 0,
                           perWeek: w.per, recent: w.recent, change: w.change, form: form, goals: (try await goals) ?? 0,
                           invites: inviteCount, duelPlayed: (duelId ?? nil) != nil,
                           rewardPaid: rw.map { $0.paid_at != nil }, scoutHandled: sc.map { $0.handled_at != nil })
    } catch { throw VenzeError.from(error) }
  }

  /// The first-game reward: a 1v1 you organized and played, plus 10 friends who verified their number.
  public func claimReward() async throws {
    do { try await client.rpc("claim_first_game_reward").execute() } catch { throw VenzeError.from(error) }
  }

  /// After 50 games: ask Venze to show your profile to scouts and clubs.
  public func requestScouting() async throws {
    do { try await client.rpc("request_scouting").execute() } catch { throw VenzeError.from(error) }
  }

  public func fanTeams(_ ids: [String]) async -> [FanTeam] {
    guard !ids.isEmpty else { return [] }
    let rows: [FanTeam] = (try? await decode(client.from("teams").select("id,name,kind,color1,color2").in("id", values: ids))) ?? []
    return ids.compactMap { id in rows.first { $0.id == id } }
  }

  /// The friend-invite link (the website's /i/<handle>).
  public func inviteLink(handle: String) -> URL { VenzeConfig.page("/i/\(handle.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) ?? handle)") }
}

/// A goal video waiting for reviewers (the website's /review). The database only returns ones this player may review.
public struct GoalSubmission: Identifiable, Sendable, Equatable {
  public let id: UUID
  public let video: URL?
  public let title: String
  public let details: String?
}

extension VenzeAPI {
  public func reviewQueue() async throws -> [GoalSubmission] {
    struct G: Decodable { let title: String; let details: String? }
    struct S: Decodable { let id: UUID; let video_path: String; let goals: G? }
    struct D: Decodable { let submission_id: UUID }
    do {
      let subs: [S] = try await decode(client.from("goal_submissions").select("id,video_path,created_at,goals(title,details)").eq("status", value: "pending").order("created_at").limit(10))
      let done: [D] = try await decode(client.from("goal_reviews").select("submission_id"))
      let mine = Set(done.map(\.submission_id))
      let todo = subs.filter { !mine.contains($0.id) }
      var urls: [String: URL] = [:]
      if !todo.isEmpty {
        let signed: [SignedURLResult] = try await client.storage.from(VenzeConfig.mediaBucket).createSignedURLs(paths: todo.map(\.video_path), expiresIn: 3600)
        for case let .success(path, url) in signed { urls[path] = url }
      }
      return todo.map { GoalSubmission(id: $0.id, video: urls[$0.video_path], title: $0.goals?.title ?? "", details: $0.goals?.details) }
    } catch { throw VenzeError.from(error) }
  }

  /// Approve or reject a goal video; with three approvals it's awarded. Returns the database's message.
  public func reviewGoal(_ id: UUID, approve: Bool) async throws -> String? {
    struct P: Encodable { let p_sub: String; let p_approve: Bool }
    do {
      let data = try await client.rpc("review_goal", params: P(p_sub: id.uuidString.lowercased(), p_approve: approve)).execute().data
      return try? VenzeJSON.decoder.decode(String.self, from: data)
    } catch { throw VenzeError.from(error) }
  }
}

extension VenzeAPI {
  /// Whether Venze has invited this player to Major (platinum_invites).
  public func majorInvited(_ uid: UUID) async -> Bool {
    struct R: Decodable { let user_id: UUID }
    let rows: [R] = (try? await decode(client.from("platinum_invites").select("user_id").eq("user_id", value: uid).limit(1))) ?? []
    return !rows.isEmpty
  }
  /// Accepts the Major invitation (rpc accept_platinum).
  public func acceptMajor() async throws {
    do { _ = try await client.rpc("accept_platinum").execute() } catch { throw VenzeError.from(error) }
  }
  /// Major League seasons (tournaments with mode "league"), newest first.
  public func leagueSeasons() async throws -> [Tournament] {
    do { return try await decode(client.from("tournaments").select(Self.tournamentSelect).eq("mode", value: "league").order("starts_on", ascending: false).limit(20)) }
    catch { throw VenzeError.from(error) }
  }
}
