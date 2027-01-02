import Foundation

/// The waiver every player accepts before an official event (lib/events.ts, version 2026-12-v1). Shown word for word.
public enum Waiver {
  public static let version = "2026-12-v1"
  public static let points = [
    "El fútbol es un deporte de contacto. Entiendo que puedo lesionarme, incluso de gravedad, y participo de forma voluntaria y bajo mi propio riesgo.",
    "Confirmo que tengo la edad mínima del evento y que estoy en condiciones de jugar. Avisaré a la organización de cualquier condición que me ponga en riesgo a mí o a otros.",
    "Libero a Venze y a la organización del evento de reclamos por lesiones, pérdidas o daños derivados de mi participación, salvo los causados por su culpa grave o dolo, en la medida que la ley lo permita.",
    "Acepto seguir las reglas, al árbitro y las indicaciones del lugar. La organización puede retirar a un jugador o equipo por conducta violenta, abusiva o peligrosa, y el equipo puede perder su cupo y cualquier premio.",
    "Acepto que se tomen fotos y videos del evento y que Venze los use para mostrar el evento.",
    "El premio se entrega al capitán del equipo ganador en nombre del equipo, solo cuando el resultado final esté confirmado. Los premios pueden estar sujetos a impuestos.",
  ]
}

public struct TeamTag: Decodable, Sendable, Equatable, Hashable { public let name: String; public let tag: String }

public struct Tournament: Decodable, Sendable, Identifiable, Equatable {
  public let id: UUID
  public let name: String
  public let mode: String
  public let format: String
  public let size: Int
  public let status: String
  public let startsOn: String?
  public let official: Bool
  public let prize: String?
  public let kickoffAt: Date?
  public let slug: String?
  public let entry: String?
  public let createdBy: UUID?
  public let rosterMin: Int?
  public let rosterMax: Int?
  public let minAge: Int?
  public let courts: CourtName?
  public let winner: TeamTag?
  public let tournamentEntries: [Count]?
  public struct CourtName: Decodable, Sendable, Equatable { public let name: String }
  public struct Count: Decodable, Sendable, Equatable { public let count: Int }
  public var entries: Int { tournamentEntries?.first?.count ?? 0 }
  public var isDraft: Bool { entry == "draft" }

  enum CodingKeys: String, CodingKey {
    case id, name, mode, format, size, status, official, prize, slug, entry, courts, winner
    case startsOn = "starts_on", kickoffAt = "kickoff_at", createdBy = "created_by", rosterMin = "roster_min", rosterMax = "roster_max"
    case minAge = "min_age", tournamentEntries = "tournament_entries"
  }
}

public struct BracketGame: Decodable, Sendable, Identifiable, Equatable {
  public let id: UUID
  public let round: Int?
  public let stage: String?
  public let group: String?
  public let status: String
  public let startsAt: Date?
  public let homeScore: Int?
  public let awayScore: Int?
  public let tiebreak: String?
  public let home: TeamTag?
  public let away: TeamTag?
  enum CodingKeys: String, CodingKey {
    case id, round, stage, group, status, tiebreak, home, away
    case startsAt = "starts_at", homeScore = "home_score", awayScore = "away_score"
  }
  public init(from d: Decoder) throws {
    let c = try d.container(keyedBy: CodingKeys.self)
    id = try c.decode(UUID.self, forKey: .id); round = try c.decodeIfPresent(Int.self, forKey: .round)
    stage = try c.decodeIfPresent(String.self, forKey: .stage); group = try c.decodeIfPresent(String.self, forKey: .group)
    status = try c.decode(String.self, forKey: .status); startsAt = try c.decodeIfPresent(Date.self, forKey: .startsAt)
    homeScore = try c.decodeIfPresent(Int.self, forKey: .homeScore); awayScore = try c.decodeIfPresent(Int.self, forKey: .awayScore)
    tiebreak = try c.decodeIfPresent(String.self, forKey: .tiebreak)
    home = try c.decodeIfPresent(TeamTag.self, forKey: .home); away = try c.decodeIfPresent(TeamTag.self, forKey: .away)
  }
  public var score: String? {
    guard status == "confirmed", let h = homeScore, let a = awayScore else { return nil }
    return "\(h)–\(a)\(tiebreak != nil ? " (p)" : "")"
  }
}

public struct Standing: Decodable, Sendable, Identifiable, Equatable {
  public let crewId: UUID
  public let name: String
  public let tag: String
  public let groupName: String?
  public let played: Int, won: Int, drawn: Int, lost: Int, gf: Int, ga: Int, gd: Int, pts: Int
  public var id: UUID { crewId }
  enum CodingKeys: String, CodingKey { case name, tag, played, won, drawn, lost, gf, ga, gd, pts; case crewId = "crew_id", groupName = "group_name" }
}

/// An official Venze event (the public page's data).
public struct OfficialEvent: Decodable, Sendable, Equatable {
  public let id: UUID
  public let name: String
  public let slug: String
  public let prize: String?
  public let description: String?
  public let format: String
  public let size: Int
  public let status: String
  public let kickoffAt: Date?
  public let closesAt: Date?
  public let minAge: Int?
  public let entry: String?
  public let draftAt: Date?
  public let draftState: String?
  public let pool: Int?
  public let venue: Venue?
  public let winner: TeamTag?
  public let crews: [Entry]
  public let games: [BracketGame]
  public let standings: [Standing]
  public struct Venue: Decodable, Sendable, Equatable { public let name: String?; public let note: String?; public let lat: Double?; public let lng: Double? }
  public struct Entry: Decodable, Sendable, Equatable, Hashable { public let name: String; public let tag: String; public let group: String?; public let players: Int }
  enum CodingKeys: String, CodingKey {
    case id, name, slug, prize, description, format, size, status, entry, pool, venue, winner, crews, games, standings
    case kickoffAt = "kickoff_at", closesAt = "closes_at", minAge = "min_age", draftAt = "draft_at", draftState = "draft_state"
  }
}

public struct RosterEntry: Decodable, Sendable, Equatable {
  public let crewId: UUID?
  public let userId: UUID?
  public let waiverAcceptedAt: Date?
  public let checkedInAt: Date?
  public let profiles: PlayerRef?
  enum CodingKeys: String, CodingKey { case profiles; case crewId = "crew_id", userId = "user_id", waiverAcceptedAt = "waiver_accepted_at", checkedInAt = "checked_in_at" }
}

/// The live draft room.
public struct DraftBoard: Decodable, Sendable, Equatable {
  public let state: String
  public let rounds: Int
  public let size: Int
  public let pickSeconds: Int
  public let pickNo: Int
  public let deadline: Date?
  public let now: Date?
  public let onClock: UUID?
  public let myTeam: UUID?
  public let inPool: Bool
  public let teams: [Team]
  public let picks: [Pick]
  public let pool: [Player]
  public struct Team: Decodable, Sendable, Equatable, Identifiable { public let id: UUID; public let name: String; public let tag: String; public let captain: PlayerRef? }
  public struct Pick: Decodable, Sendable, Equatable {
    public let pick: Int; public let round: Int; public let team: UUID; public let auto: Bool?; public let player: P
    public struct P: Decodable, Sendable, Equatable { public let name: String; public let handle: String; public let position: String?; public let level: Int? }
  }
  public struct Player: Decodable, Sendable, Equatable, Identifiable {
    public let id: UUID; public let name: String; public let handle: String; public let position: String?; public let pitch: String?
    public let level: Int?; public let games: Int?; public let wins: Int?
  }
  enum CodingKeys: String, CodingKey {
    case state, rounds, size, deadline, now, teams, picks, pool
    case pickSeconds = "pick_seconds", pickNo = "pick_no", onClock = "on_clock", myTeam = "my_team", inPool = "in_pool"
  }
  public var myTurn: Bool { state == "live" && myTeam != nil && onClock == myTeam }
}

public struct DraftPosition: Sendable, Identifiable, Hashable {
  public let id: String
  let es: String
  public var name: String { tr(es) }
  init(id: String, name: String) { self.id = id; es = name }
  public static let all = [DraftPosition(id: "GK", name: "Arquero"), DraftPosition(id: "DF", name: "Defensa"),
                           DraftPosition(id: "MF", name: "Medio"), DraftPosition(id: "FW", name: "Delantero")]
}

extension VenzeAPI {
  private func tid(_ t: UUID) -> String { t.uuidString.lowercased() }

  static let tournamentSelect = "id,name,mode,format,size,status,starts_on,official,prize,kickoff_at,slug,entry,created_by,roster_min,roster_max,min_age,tournament_entries(count),courts(name)"

  public func tournaments() async throws -> [Tournament] {
    do {
      return try await decode(client.from("tournaments")
        .select(Self.tournamentSelect)
        .neq("mode", value: "league").order("official", ascending: false).order("created_at", ascending: false).limit(40))
    } catch { throw VenzeError.from(error) }
  }

  public func tournament(_ id: UUID) async throws -> (t: Tournament, teams: [TeamTag], games: [BracketGame])? {
    struct E: Decodable { let crews: TeamTag? }
    do {
      let rows: [Tournament] = try await decode(client.from("tournaments")
        .select("id,name,mode,format,size,status,starts_on,official,prize,kickoff_at,slug,entry,created_by,roster_min,roster_max,min_age,courts(name),winner:crews!tournaments_winner_crew_fkey(name,tag)")
        .eq("id", value: id).limit(1))
      guard let t = rows.first else { return nil }
      let entries: [E] = try await decode(client.from("tournament_entries").select("crews(name,tag)").eq("tournament_id", value: id))
      let games: [BracketGame] = try await decode(client.from("games")
        .select("id,round,stage,status,starts_at,home_score,away_score,tiebreak,home:crews!games_home_crew_fkey(name,tag),away:crews!games_away_crew_fkey(name,tag)")
        .eq("tournament_id", value: id).order("round").order("slot"))
      return (t, entries.compactMap(\.crews), games)
    } catch { throw VenzeError.from(error) }
  }

  /// A captain signs their team up for a community tournament.
  public func enterTournament(_ t: UUID) async throws {
    do { try await client.rpc("enter_tournament", params: ["p_t": tid(t)]).execute() } catch { throw VenzeError.from(error) }
  }

  /// The organizer draws the bracket; games go every hour from the first kick-off.
  public func startTournament(_ t: UUID, firstKickoff: Date) async throws {
    do { try await client.rpc("start_tournament", params: ["p_t": tid(t), "p_first_kickoff": VenzeJSON.isoString(firstKickoff)]).execute() }
    catch { throw VenzeError.from(error) }
  }

  public func createTournament(name: String, court: UUID, format: String, mode: String, size: Int, startsOn: String) async throws -> UUID {
    struct P: Encodable { let p_name: String; let p_court: String; let p_format: String; let p_mode: String; let p_size: Int; let p_starts_on: String }
    do {
      let data = try await client.rpc("create_tournament", params: P(p_name: name, p_court: court.uuidString.lowercased(), p_format: format, p_mode: mode, p_size: size, p_starts_on: startsOn)).execute().data
      guard let id = UUID(uuidString: (try? VenzeJSON.decoder.decode(String.self, from: data)) ?? "") else { throw VenzeError("No se pudo crear el torneo.") }
      return id
    } catch { throw VenzeError.from(error) }
  }

  // MARK: Official events

  public func officialEvent(slug: String) async throws -> OfficialEvent? {
    do {
      let data = try await client.rpc("public_event", params: ["p_slug": String(slug.prefix(40))]).execute().data
      if String(decoding: data, as: UTF8.self).trimmingCharacters(in: .whitespaces) == "null" { return nil }
      return try VenzeJSON.decoder.decode(OfficialEvent.self, from: data)
    } catch { throw VenzeError.from(error) }
  }

  public func myRoster(_ t: UUID, me: UUID) async throws -> RosterEntry? {
    do {
      let rows: [RosterEntry] = try await decode(client.from("tournament_roster").select("crew_id,user_id,waiver_accepted_at,checked_in_at")
        .eq("tournament_id", value: t).eq("user_id", value: me).limit(1))
      return rows.first
    } catch { throw VenzeError.from(error) }
  }

  public func teamRoster(_ t: UUID, crew: UUID) async throws -> [RosterEntry] {
    do {
      return try await decode(client.from("tournament_roster").select("crew_id,user_id,waiver_accepted_at,checked_in_at,profiles(display_name,handle,avatar_cfg)")
        .eq("tournament_id", value: t).eq("crew_id", value: crew))
    } catch { throw VenzeError.from(error) }
  }

  /// A captain signs their team up for an official event with the players who'll play.
  public func registerCrew(_ t: UUID, players: [UUID]) async throws {
    struct P: Encodable { let p_t: String; let p_users: [String] }
    do { try await client.rpc("register_crew", params: P(p_t: tid(t), p_users: players.map { $0.uuidString.lowercased() })).execute() }
    catch { throw VenzeError.from(error) }
  }

  public func withdrawCrew(_ t: UUID) async throws {
    do { try await client.rpc("withdraw_crew", params: ["p_t": tid(t)]).execute() } catch { throw VenzeError.from(error) }
  }

  public func acceptWaiver(_ t: UUID) async throws {
    do { try await client.rpc("accept_waiver", params: ["p_t": tid(t)]).execute() } catch { throw VenzeError.from(error) }
  }

  /// Checks in at the event with the code on the venue's QR. Returns the database's message.
  public func eventCheckIn(slug: String, code: String) async throws -> String {
    let clean = String(code.uppercased().filter { $0.isLetter || $0.isNumber }.prefix(12))
    do {
      let data = try await client.rpc("event_check_in", params: ["p_code": clean, "p_slug": slug]).execute().data
      return (try? VenzeJSON.decoder.decode(String.self, from: data)) ?? "Check-in listo."
    } catch { throw VenzeError.from(error) }
  }

  // MARK: Draft

  public func enterDraft(_ t: UUID, position: String, pitch: String) async throws {
    struct P: Encodable { let p_t: String; let p_position: String; let p_pitch: String; let p_waiver: Bool }
    do { try await client.rpc("enter_draft", params: P(p_t: tid(t), p_position: position, p_pitch: String(pitch.prefix(140)), p_waiver: true)).execute() }
    catch { throw VenzeError.from(error) }
  }

  public func leaveDraft(_ t: UUID) async throws {
    do { try await client.rpc("leave_draft", params: ["p_t": tid(t)]).execute() } catch { throw VenzeError.from(error) }
  }

  public func draftBoard(slug: String) async throws -> DraftBoard? {
    do {
      let data = try await client.rpc("draft_board", params: ["p_slug": slug]).execute().data
      if String(decoding: data, as: UTF8.self).trimmingCharacters(in: .whitespaces) == "null" { return nil }
      return try VenzeJSON.decoder.decode(DraftBoard.self, from: data)
    } catch { throw VenzeError.from(error) }
  }

  public func draftPick(_ t: UUID, player: UUID) async throws {
    do { try await client.rpc("draft_pick", params: ["p_t": tid(t), "p_user": player.uuidString.lowercased()]).execute() }
    catch { throw VenzeError.from(error) }
  }
}
