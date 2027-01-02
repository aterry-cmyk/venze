import Foundation

public struct GameVote: Decodable, Sendable, Equatable {
  public let userId: UUID
  public let result: String
  public let mvp: UUID?
  enum CodingKeys: String, CodingKey { case result, mvp; case userId = "user_id" }
}

public struct ChatMessage: Decodable, Sendable, Identifiable, Equatable {
  public let id: Int
  public let userId: UUID
  public let body: String
  public let createdAt: Date
  enum CodingKeys: String, CodingKey { case id, body; case userId = "user_id", createdAt = "created_at" }
}

public struct ScoreReport: Decodable, Sendable, Equatable {
  public let reporter: UUID
  public let homeScore: Int
  public let awayScore: Int
  public let tiebreak: String?
  enum CodingKeys: String, CodingKey { case reporter, tiebreak; case homeScore = "home_score", awayScore = "away_score" }
}

/// What the game page needs beyond the game itself.
public struct GameExtras: Sendable {
  public var votes: [GameVote]
  public var payTo: String?
  public var messages: [ChatMessage]
  public var reports: [ScoreReport]
  /// Points this player earned in the game.
  public var earned: Int
  public func tally(_ result: String) -> Int { votes.filter { $0.result == result }.count }
}

extension VenzeAPI {
  private func gid(_ g: UUID) -> String { g.uuidString.lowercased() }

  public func gameExtras(_ game: UUID, me: UUID, tournament: Bool) async throws -> GameExtras {
    struct Pay: Decodable { let pay_to: String? }
    struct Points: Decodable { let amount: Int }
    do {
      async let votes: [GameVote] = decode(client.from("game_votes").select("user_id,result,mvp").eq("game_id", value: game))
      async let pay: [Pay] = decode(client.from("game_private").select("pay_to").eq("game_id", value: game).limit(1))
      async let msgs: [ChatMessage] = decode(client.from("messages").select("id,user_id,body,created_at").eq("game_id", value: game).order("id").limit(100))
      async let pts: [Points] = decode(client.from("points_ledger").select("amount").eq("game_id", value: game).eq("user_id", value: me))
      let reports: [ScoreReport] = tournament
        ? try await decode(client.from("score_reports").select("reporter,home_score,away_score,tiebreak").eq("game_id", value: game)) : []
      return GameExtras(votes: try await votes, payTo: (try? await pay)?.first?.pay_to, messages: (try? await msgs) ?? [],
                        reports: reports, earned: ((try? await pts) ?? []).reduce(0) { $0 + $1.amount })
    } catch { throw VenzeError.from(error) }
  }

  /// Votes who won (and optionally the MVP). Returns true when the majority now agrees and the result is decided.
  @discardableResult
  public func vote(_ game: UUID, result: String, mvp: UUID?) async throws -> Bool {
    struct P: Encodable { let p_game: String; let p_result: String; let p_mvp: String? }
    do {
      let data = try await client.rpc("vote_result", params: P(p_game: gid(game), p_result: result, p_mvp: mvp?.uuidString.lowercased())).execute().data
      return String(decoding: data, as: UTF8.self).contains("decided")
    } catch { throw VenzeError.from(error) }
  }

  /// Splits the players into two even teams by level (whoever runs the game).
  public func makeTeams(_ game: UUID) async throws {
    do { try await client.rpc("make_teams", params: ["p_game": gid(game)]).execute() } catch { throw VenzeError.from(error) }
  }

  public func setPaid(_ game: UUID, user: UUID, paid: Bool) async throws {
    struct P: Encodable { let p_game: String; let p_user: String; let p_paid: Bool }
    do { try await client.rpc("set_paid", params: P(p_game: gid(game), p_user: user.uuidString.lowercased(), p_paid: paid)).execute() }
    catch { throw VenzeError.from(error) }
  }

  /// Where players send their share (only players in the game see it).
  public func setPayTo(_ game: UUID, payTo: String) async throws {
    do { try await client.rpc("set_pay_to", params: ["p_game": gid(game), "p_pay_to": String(payTo.prefix(60))]).execute() }
    catch { throw VenzeError.from(error) }
  }

  /// Hands the game to another player in it, or back to whoever organized it (nil).
  public func setCarrier(_ game: UUID, user: UUID?) async throws {
    struct P: Encodable { let p_game: String; let p_user: String? }
    do { try await client.rpc("set_game_carrier", params: P(p_game: gid(game), p_user: user?.uuidString.lowercased())).execute() }
    catch { throw VenzeError.from(error) }
  }

  public func cancelGame(_ game: UUID) async throws {
    do { try await client.rpc("cancel_game", params: ["p_game": gid(game)]).execute() } catch { throw VenzeError.from(error) }
  }

  /// Tournament games: a captain reports the final score. Returns "confirmed", "disputed" or "waiting".
  public func reportScore(_ game: UUID, home: Int, away: Int, tiebreak: String?) async throws -> String {
    struct P: Encodable { let p_game: String; let p_home: Int; let p_away: Int; let p_tiebreak: String? }
    do {
      let data = try await client.rpc("report_score", params: P(p_game: gid(game), p_home: home, p_away: away, p_tiebreak: tiebreak)).execute().data
      let s = String(decoding: data, as: UTF8.self)
      return s.contains("confirmed") ? "confirmed" : s.contains("disputed") ? "disputed" : "waiting"
    } catch { throw VenzeError.from(error) }
  }

  public func dispute(_ game: UUID, reason: String) async throws {
    do { try await client.rpc("dispute_game", params: ["p_game": gid(game), "p_reason": reason]).execute() } catch { throw VenzeError.from(error) }
  }

  // MARK: Chat (games and teams)

  /// The team chat's newest message, for the "Chat del equipo" row.
  public func lastMessage(crew: UUID) async -> ChatMessage? {
    ((try? await decode(client.from("messages").select("id,user_id,body,created_at").eq("crew_id", value: crew).order("id", ascending: false).limit(1))) as [ChatMessage]?)?.first
  }

  public func messages(crew: UUID) async throws -> [ChatMessage] {
    do {
      let newest: [ChatMessage] = try await decode(client.from("messages").select("id,user_id,body,created_at").eq("crew_id", value: crew).order("id", ascending: false).limit(100))
      return newest.reversed()
    }
    catch { throw VenzeError.from(error) }
  }

  /// Sends a chat message (read by the moderator on Venze's server first) and returns it as saved.
  public func sendMessage(game: UUID? = nil, crew: UUID? = nil, body: String) async throws -> ChatMessage {
    struct B: Encodable { let gameId: String?; let crewId: String?; let body: String }
    struct R: Decodable { let ok: Bool; let msg: ChatMessage?; let error: String? }
    let text = body.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !text.isEmpty else { throw VenzeError("Escribe un mensaje.") }
    let r: R = try await nativeJSON("/api/native/chat", body: B(gameId: game?.uuidString.lowercased(), crewId: crew?.uuidString.lowercased(), body: String(text.prefix(500))))
    guard r.ok, let m = r.msg else { throw VenzeError(r.error ?? "No se envió el mensaje.") }
    return m
  }

  /// New messages as they arrive (live), for a game or a team chat.
  public func liveMessages(game: UUID? = nil, crew: UUID? = nil) -> AsyncStream<ChatMessage> {
    let column = game != nil ? "game_id" : "crew_id"
    let value = (game ?? crew)?.uuidString.lowercased() ?? ""
    let channel = client.channel("chat-\(value)")
    return AsyncStream { continuation in
      let task = Task {
        let inserts = await channel.postgresChange(InsertAction.self, schema: "public", table: "messages", filter: .eq(column, value: value))
        try? await channel.subscribeWithError()
        for await insert in inserts {
          if let m = try? insert.decodeRecord(as: ChatMessage.self, decoder: VenzeJSON.decoder) { continuation.yield(m) }
        }
        continuation.finish()
      }
      continuation.onTermination = { _ in
        task.cancel()
        Task { await channel.unsubscribe() }
      }
    }
  }
}
