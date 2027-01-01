import XCTest
@testable import VenzeKit

final class FormatTests: XCTestCase {
  // these check the Spanish texts; I18nTests and LanguageTests check the other languages
  override func setUp() { Lang.force(.es) }
  override func tearDown() { Lang.force(nil) }

  func testDatesAndNamesInEnglish() {
    Lang.force(.en)
    let r = Region.of("PE")
    XCTAssertEqual(r.dayLabel(Date(), now: Date()), "Today")
    XCTAssertEqual(Mode.name("championship"), tr("Torneo"))
    XCTAssertFalse(r.when(Date(timeIntervalSince1970: 1_800_000_000)).contains("p. m."), "English times don't use the Spanish p. m.")
  }

  func testDatesFromTheDatabase() throws {
    let a = try XCTUnwrap(VenzeJSON.parseDate("2026-12-29T01:00:00+00:00"))
    XCTAssertEqual(VenzeJSON.parseDate("2026-12-29T01:00:00.123456+00:00")!.timeIntervalSince(a), 0.123, accuracy: 0.001)
    XCTAssertEqual(VenzeJSON.parseDate("2026-12-29 01:00:00+00"), a)
    XCTAssertEqual(VenzeJSON.parseDate("2026-12-28T20:00:00-05:00"), a)
    XCTAssertEqual(VenzeJSON.parseDate("2026-12-29T01:00:00.5Z")!.timeIntervalSince(a), 0.5, accuracy: 0.001)
    XCTAssertNil(VenzeJSON.parseDate("mañana"))
  }

  func testMoneyPerCountry() {
    XCTAssertEqual(Region.of("PE").money(120), "S/ 120")
    XCTAssertEqual(Region.of("US").money(15.5), "$15.50")
    XCTAssertEqual(Region.of("xx").code, "PE")
    XCTAssertNil(Region.of("PE").money(nil))
  }

  func testDaysInTheCountrysTimeZone() {
    let lima = Region.of("PE")
    let now = VenzeJSON.parseDate("2026-12-29T15:00:00Z")!               // 10:00 in Lima
    XCTAssertEqual(lima.dayLabel(VenzeJSON.parseDate("2026-12-30T02:00:00Z")!, now: now), "Hoy")      // 21:00 Lima
    XCTAssertEqual(lima.dayLabel(VenzeJSON.parseDate("2026-12-30T15:00:00Z")!, now: now), "Mañana")
    XCTAssertTrue(lima.when(VenzeJSON.parseDate("2026-12-30T01:00:00Z")!).contains("8:00"))         // 20:00 in Lima
  }

  func testDistances() {
    XCTAssertEqual(Distance.text(meters: 347), "350 m")
    XCTAssertEqual(Distance.text(meters: 1234), "1,2 km")
    XCTAssertEqual(Distance.text(meters: 15400), "15 km")
  }
}

final class GameTests: XCTestCase {
  func game(mode: String = "5v5", cost: Double? = 120, players: Int = 3, starts: String = "2026-12-30T01:00:00Z") throws -> Game {
    let ps = (0..<players).map { i in #"{"user_id":"00000000-0000-0000-0000-00000000000\#(i)","side":"a"}"# }.joined(separator: ",")
    let json = """
    {"id":"11111111-1111-4111-8111-111111111111","mode":"\(mode)","starts_at":"\(starts)","duration_min":60,"status":"scheduled",
     "cost_total":\(cost.map { String($0) } ?? "null"),"private":false,"ranked":true,"notes":null,"created_by":null,"carrier":null,
     "courts":{"id":"22222222-2222-4222-8222-222222222222","name":"Losa Canto Rey","lat":-12.0,"lng":-77.0,"district":"San Juan de Lurigancho",
       "state":"Lima","country":"PE","address":null,"surface":"futsal","lit":true,"kind":"free","price_hour":null},
     "game_players":[\(ps)]}
    """
    return try VenzeJSON.decoder.decode(Game.self, from: Data(json.utf8))
  }

  func testSharesAndCapacity() throws {
    let g = try game()
    XCTAssertEqual(g.capacity, 10)
    XCTAssertEqual(g.perPlayer, 12)
    XCTAssertEqual(try game(cost: 125).perPlayer, 12.5)       // rounded up to the half, like the website
    XCTAssertEqual(try game(cost: 121).perPlayer, 12.5)
    XCTAssertNil(try game(cost: nil).perPlayer)
    XCTAssertEqual(try game(mode: "training").capacity, 0)
    XCTAssertFalse(g.isFull)
    XCTAssertTrue(try game(mode: "1v1", players: 2).isFull)
    XCTAssertEqual(g.courts?.name, "Losa Canto Rey")
  }

  func testCheckInWindow() throws {
    let g = try game(starts: "2026-12-30T01:00:00Z")
    XCTAssertFalse(g.checkInOpen(now: VenzeJSON.parseDate("2026-12-30T00:29:00Z")!))
    XCTAssertTrue(g.checkInOpen(now: VenzeJSON.parseDate("2026-12-30T00:31:00Z")!))
    XCTAssertTrue(g.checkInOpen(now: VenzeJSON.parseDate("2026-12-30T01:59:00Z")!))
    XCTAssertFalse(g.checkInOpen(now: VenzeJSON.parseDate("2026-12-30T02:01:00Z")!))
  }

  func testNewGameChecks() {
    var g = VenzeAPI.NewGame(court: UUID(), startsAt: Date().addingTimeInterval(3600))
    XCTAssertNil(g.problem)
    g.paid = true
    XCTAssertEqual(g.problem, "Escribe cuánto cuesta la cancha.")
    g.cost = 80
    XCTAssertNil(g.problem)
    g.startsAt = Date().addingTimeInterval(-3600)
    XCTAssertEqual(g.problem, "Elige una hora que todavía no pasó.")
  }
}

final class WebSessionTests: XCTestCase {
  struct Golden: Decodable { let json: String; let cookies: [Cookie]; struct Cookie: Decodable { let name: String; let value: String } }

  func golden() throws -> [String: Golden] {
    let url = try XCTUnwrap(Bundle.module.url(forResource: "web-session-golden", withExtension: "json"))
    return try JSONDecoder().decode([String: Golden].self, from: Data(contentsOf: url))
  }

  /// The expected cookies were made by the website's own library (@supabase/ssr), so these prove the app writes and
  /// reads exactly what the site does.
  func testWritesTheSameCookiesAsTheWebsite() throws {
    for (label, g) in try golden() {
      let mine = WebSession.cookies(sessionJSON: Data(g.json.utf8), name: "sb-ref-auth-token")
      XCTAssertEqual(mine.map(\.name), g.cookies.map(\.name), label)
      XCTAssertEqual(mine.map(\.value), g.cookies.map(\.value), label)
    }
  }

  func testReadsTheWebsitesCookiesBack() throws {
    for (label, g) in try golden() {
      let jar = Dictionary(uniqueKeysWithValues: g.cookies.reversed().map { ($0.name, $0.value) })
      let back = try XCTUnwrap(WebSession.sessionJSON(from: jar, name: "sb-ref-auth-token"), label)
      XCTAssertEqual(String(decoding: back, as: UTF8.self), g.json, label)
    }
    XCTAssertNil(WebSession.sessionJSON(from: [:], name: "sb-ref-auth-token"))
    XCTAssertNil(WebSession.sessionJSON(from: ["sb-ref-auth-token.1": "x"], name: "sb-ref-auth-token"))   // a missing first piece
  }

  func testCookieNameIsTheWebsites() {
    XCTAssertEqual(VenzeConfig.authCookie, "sb-qlbfotjymkrdjjetefom-auth-token")
  }
}

final class SetupTests: XCTestCase {
  func testPasswordAndEmailRulesMatchTheWebsite() {
    XCTAssertEqual(SetupRules.passwordProblem("abc12"), "Usa al menos 8 caracteres.")
    XCTAssertEqual(SetupRules.passwordProblem("abcdefgh"), "Usa letras y al menos un número.")
    XCTAssertEqual(SetupRules.passwordProblem("12345678"), "Usa letras y al menos un número.")
    XCTAssertNil(SetupRules.passwordProblem("golazo2026"))
    XCTAssertEqual(SetupRules.emailProblem("diego"), "Ingresa tu correo.")
    XCTAssertNil(SetupRules.emailProblem("diego@venze.pe"))
  }

  func testAge() {
    let now = VenzeJSON.parseDate("2027-01-01T12:00:00Z")!
    XCTAssertEqual(SetupRules.age(VenzeJSON.parseDate("2014-01-02T00:00:00Z")!, now: now), 12)
    XCTAssertEqual(SetupRules.age(VenzeJSON.parseDate("2014-01-01T00:00:00Z")!, now: now), 13)
    XCTAssertNil(SetupRules.age(VenzeJSON.parseDate("2028-01-01T00:00:00Z")!, now: now))
  }

  func testEveryRequiredStepIsChecked() {
    var a = SetupAnswers()
    XCTAssertEqual(a.problem, "Escribe tu nombre o apodo.")
    a.name = "Diego Ramos"; XCTAssertEqual(a.problem, "Elige tu fecha de nacimiento.")
    a.birth = "2001-05-20"; XCTAssertEqual(a.problem, "Elige dónde vives.")
    a.state = "LMA"; a.area = "Miraflores"; XCTAssertEqual(a.problem, "Elige tu nivel.")
    a.category = "amateur"; XCTAssertEqual(a.problem, "Elige tu posición.")
    a.position = "MF"; XCTAssertEqual(a.problem, "Elige tu pierna buena.")
    a.foot = "right"; XCTAssertEqual(a.problem, "Toca al menos una zona donde juegas.")
    a.playAreas = ["Miraflores"]; XCTAssertNil(a.problem)
  }
}
