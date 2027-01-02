import Foundation

/// A court in the Cerca list (the website's /nearby): what it costs, its sizes, whether it's confirmed, games coming up.
public struct CourtListing: Decodable, Sendable, Identifiable, Equatable {
  public let id: UUID
  public let name: String
  public let lat: Double
  public let lng: Double
  public let kind: String?
  public let surface: String?
  public let priceHour: Double?
  public let district: String?
  public let state: String?
  public let verified: Bool?
  public let sizes: [String]?
  public let games: [Count]?
  public struct Count: Decodable, Sendable, Equatable { public let count: Int }
  public var upcoming: Int { games?.first?.count ?? 0 }
  enum CodingKeys: String, CodingKey { case id, name, lat, lng, kind, surface, district, state, verified, sizes, games; case priceHour = "price_hour" }
}

extension VenzeAPI {
  /// Courts in an area: a whole district, or (for a region) up to 800 in it. `kind` is "paid", "free" or nil for both.
  public func courts(country: String, state: String?, district: String?, kind: String?) async throws -> [CourtListing] {
    do {
      var q = client.from("courts").select("id,name,lat,lng,kind,surface,price_hour,district,state,country,verified,sizes,games(count)")
        .eq("games.status", value: "scheduled").eq("country", value: country)
      if let state, !state.isEmpty { q = q.eq("state", value: state) }
      if let district, !district.isEmpty { q = q.eq("district", value: district) }
      if let kind { q = q.eq("kind", value: kind) }
      let rows: [CourtListing] = try await decode(q.limit(800))
      return rows.sorted { $0.upcoming != $1.upcoming ? $0.upcoming > $1.upcoming : $0.name < $1.name }
    } catch { throw VenzeError.from(error) }
  }

  /// Open games being organized in an area (not private, not tournament or team games), soonest first.
  public func games(country: String, state: String?, district: String?, now: Date = Date()) async throws -> [Game] {
    do {
      let sel = Self.gameSelect.replacingOccurrences(of: "courts(", with: "courts!inner(")
      var q = client.from("games").select(sel).eq("status", value: "scheduled").eq("private", value: false)
        .is("tournament_id", value: nil).is("home_crew", value: nil).gte("starts_at", value: VenzeJSON.isoString(now.addingTimeInterval(-45 * 60)))
        .eq("courts.country", value: country)
      if let state, !state.isEmpty { q = q.eq("courts.state", value: state) }
      if let district, !district.isEmpty { q = q.eq("courts.district", value: district) }
      return try await decode(q.order("starts_at").limit(40))
    } catch { throw VenzeError.from(error) }
  }
}
