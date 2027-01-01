import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

/// Creating an account and first setup: the same rules and steps as the website (lib/password.ts, lib/setup.ts,
/// components/OnboardingFlow.tsx).
public enum SetupRules {
  /// Same rule as the website's sign-up.
  public static func passwordProblem(_ p: String) -> String? {
    if p.count < 8 { return "Usa al menos 8 caracteres." }
    if p.rangeOfCharacter(from: .letters) == nil || p.rangeOfCharacter(from: .decimalDigits) == nil { return "Usa letras y al menos un número." }
    return nil
  }

  public static func emailProblem(_ e: String) -> String? {
    e.range(of: #"^\S+@\S+\.\S+$"#, options: .regularExpression) == nil ? "Ingresa tu correo." : nil
  }

  /// Whole years on `now`, or nil for a birth date in the future.
  public static func age(_ birth: Date, now: Date = Date()) -> Int? {
    guard birth <= now else { return nil }
    return Calendar(identifier: .gregorian).dateComponents([.year], from: birth, to: now).year
  }

  public struct Choice: Sendable, Hashable, Identifiable {
    public let id: String
    let esName: String, esSub: String
    /// In the player's language.
    public var name: String { tr(esName) }
    public var sub: String { tr(esSub) }
    init(id: String, name: String, sub: String) { self.id = id; esName = name; esSub = sub }
  }
  public static let categories: [Choice] = [
    Choice(id: "beginner", name: "Principiante", sub: "Recién empiezo o juego de vez en cuando."),
    Choice(id: "amateur", name: "Amateur", sub: "Juego seguido con amigos o en liga de barrio."),
    Choice(id: "semipro", name: "Semi pro", sub: "Compito en ligas organizadas y entreno."),
    Choice(id: "pro", name: "Profesional", sub: "Juego en un club profesional o en divisiones menores."),
  ]
  public static let positions: [Choice] = [
    Choice(id: "GK", name: "Arquero", sub: ""), Choice(id: "DF", name: "Defensa", sub: ""),
    Choice(id: "MF", name: "Medio", sub: ""), Choice(id: "FW", name: "Delantero", sub: ""),
  ]
  public static let feet: [Choice] = [
    Choice(id: "right", name: "Derecho", sub: ""), Choice(id: "left", name: "Zurdo", sub: ""), Choice(id: "both", name: "Ambas", sub: ""),
  ]
}

/// Everything first setup asks (sent to the website's /api/native/setup, which checks the name with the moderator and
/// saves it with the same database functions as the website).
public struct SetupAnswers: Encodable, Sendable, Equatable {
  public var name = ""
  public var birth = ""          // "yyyy-MM-dd"
  public var country = "PE"
  public var state = ""
  public var area = ""
  public var position = ""
  public var foot = ""
  public var category = ""
  public var schoolTeam = ""
  public var favClub = ""
  public var favNational = ""
  public var favPlayers: [String] = []
  public var playAreas: [String] = []
  public var avatarPath: String?
  public init() {}

  /// What's missing before it can be saved (same order as the steps), or nil.
  public var problem: String? {
    if name.trimmingCharacters(in: .whitespaces).count < 2 { return "Escribe tu nombre o apodo." }
    if birth.isEmpty { return "Elige tu fecha de nacimiento." }
    if state.isEmpty || area.isEmpty { return "Elige dónde vives." }
    if category.isEmpty { return "Elige tu nivel." }
    if position.isEmpty { return "Elige tu posición." }
    if foot.isEmpty { return "Elige tu pierna buena." }
    if playAreas.isEmpty { return "Toca al menos una zona donde juegas." }
    return nil
  }
}

public struct AreaState: Decodable, Sendable, Hashable, Identifiable {
  public let code: String
  public let name: String
  public var id: String { code }
}

public struct TeamOption: Decodable, Sendable, Hashable, Identifiable {
  public let id: String
  public let name: String
  public let kind: String
  public let country: String
  public let league: String?
}

extension VenzeAPI {
  // MARK: Creating an account

  /// Creates the account. Returns true when the player has to confirm their email first (the link lands on the
  /// website's "go back to the app" page), false when they're signed in straight away.
  public func signUp(email: String, password: String) async throws -> Bool {
    if let p = SetupRules.emailProblem(email) ?? SetupRules.passwordProblem(password) { throw VenzeError(p) }
    do {
      let r = try await client.auth.signUp(email: email.trimmingCharacters(in: .whitespaces).lowercased(), password: password,
                                           redirectTo: VenzeConfig.page("/auth/callback?next=/confirmed"))
      return r.session == nil
    } catch let e as AuthError where e.message.lowercased().contains("rate") {
      throw VenzeError("Demasiados registros ahora. Intenta en unos minutos.")
    } catch let e as AuthError where e.message.lowercased().contains("already") {
      throw VenzeError("Ese correo ya tiene cuenta. Entra con tu contraseña.")
    } catch { throw VenzeError.from(error, fallback: "No pudimos crear tu cuenta. Inténtalo de nuevo.") }
  }

  /// Sends the confirmation email again.
  public func resendConfirmation(email: String) async throws {
    do { try await client.auth.resend(email: email.trimmingCharacters(in: .whitespaces).lowercased(), type: .signup,
                                      emailRedirectTo: VenzeConfig.page("/auth/callback?next=/confirmed")) }
    catch { throw VenzeError.from(error) }
  }

  // MARK: Where the player lives (the website's area lists)

  public func states(country: String) async throws -> [AreaState] {
    struct R: Decodable { let states: [AreaState] }
    return try await siteJSON(R.self, "/api/areas", ["c": country]).states
  }

  public func cities(country: String, state: String) async throws -> [String] {
    struct R: Decodable { let cities: [String] }
    return try await siteJSON(R.self, "/api/areas", ["c": country, "s": state]).cities
  }

  /// Areas near the one the player lives in, nearest first (for "where you play").
  public func nearbyCities(country: String, state: String, near: String) async throws -> [String] {
    struct R: Decodable { let cities: [String] }
    return try await siteJSON(R.self, "/api/areas", ["c": country, "s": state, "near": near]).cities
  }

  public struct Place: Decodable, Sendable, Equatable { public let country: String; public let state: String; public let area: String }

  /// The area the phone is in (never stored).
  public func nearestPlace(lat: Double, lng: Double) async throws -> Place? {
    struct R: Decodable { let place: Place? }
    return try await siteJSON(R.self, "/api/areas", ["lat": String(lat), "lng": String(lng)]).place
  }

  /// Clubs and national teams a player can pick, in the app's order.
  public func teams() async throws -> [TeamOption] {
    do {
      return try VenzeJSON.decoder.decode([TeamOption].self, from: try await client.from("teams").select("id,name,kind,country,league")
        .eq("active", value: true).order("sort").order("name").execute().data)
    } catch { throw VenzeError.from(error) }
  }

  // MARK: Photos and clips

  /// Uploads a photo or clip to the player's own folder ("<id>/<folder>/<uuid>.<ext>"), like the website. Returns its path.
  public func upload(_ data: Data, folder: String, ext: String, contentType: String) async throws -> String {
    guard let uid = currentUserId else { throw VenzeError("Tu sesión venció. Vuelve a entrar.") }
    if data.count > 50 * 1024 * 1024 { throw VenzeError("Ese archivo pesa más de 50 MB. Recorta el video e intenta de nuevo.") }
    let path = "\(uid.uuidString.lowercased())/\(folder)/\(UUID().uuidString.lowercased()).\(ext)"
    do {
      _ = try await client.storage.from(VenzeConfig.mediaBucket).upload(path, data: data, options: FileOptions(contentType: contentType, upsert: false))
      return path
    } catch { throw VenzeError("No se pudo subir. Revisa tu conexión e intenta de nuevo.", detail: String(describing: error)) }
  }

  // MARK: First setup

  /// Saves first setup through the website's server (the name is checked by the moderator there).
  public func finishSetup(_ a: SetupAnswers) async throws {
    if let p = a.problem { throw VenzeError(p) }
    try await native("/api/native/setup", body: a)
  }

  // MARK: Calling the website's server

  struct NativeResult: Decodable { let ok: Bool; let error: String? }

  /// POSTs JSON to /api/native/* as the signed-in player. Throws the server's own message when it says no.
  func native<B: Encodable>(_ path: String, body: B) async throws {
    guard let token = try? await client.auth.session.accessToken else { throw VenzeError("Tu sesión venció. Vuelve a entrar.") }
    var req = URLRequest(url: VenzeConfig.page(path))
    req.httpMethod = "POST"
    req.setValue("application/json", forHTTPHeaderField: "Content-Type")
    req.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
    req.httpBody = try JSONEncoder().encode(body)
    let (data, res): (Data, URLResponse)
    do { (data, res) = try await URLSession.shared.data(for: req) }
    catch { throw VenzeError("Sin conexión. Revisa tu internet e intenta de nuevo.", detail: String(describing: error)) }
    let r = try? JSONDecoder().decode(NativeResult.self, from: data)
    if r?.ok == true { return }
    let code = (res as? HTTPURLResponse)?.statusCode ?? 0
    throw VenzeError(r?.error ?? "No se pudo. Inténtalo de nuevo.", detail: "HTTP \(code) \(String(decoding: data.prefix(300), as: UTF8.self))")
  }

  /// GETs a public JSON list from the website.
  func siteJSON<T: Decodable>(_ type: T.Type, _ path: String, _ query: [String: String]) async throws -> T {
    var c = URLComponents(url: VenzeConfig.page(path), resolvingAgainstBaseURL: false)!
    c.queryItems = query.sorted { $0.key < $1.key }.map { URLQueryItem(name: $0.key, value: $0.value) }
    do {
      let (data, res) = try await URLSession.shared.data(from: c.url!)
      guard (res as? HTTPURLResponse)?.statusCode == 200 else { throw VenzeError("No se pudo cargar la lista. Inténtalo de nuevo.") }
      return try JSONDecoder().decode(T.self, from: data)
    } catch let e as VenzeError { throw e }
    catch { throw VenzeError("Sin conexión. Revisa tu internet e intenta de nuevo.", detail: String(describing: error)) }
  }
}
