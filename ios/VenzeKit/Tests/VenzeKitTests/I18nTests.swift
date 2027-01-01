import XCTest
@testable import VenzeKit

/// The app looks texts up the website's way, in the website's dictionaries.
final class I18nTests: XCTestCase {
  override func tearDown() { Lang.force(nil) }

  func testExactTextsInEachLanguage() {
    Lang.force(.en); XCTAssertEqual(t("Canchas"), "Courts")
    Lang.force(.pt); XCTAssertNotEqual(t("Canchas"), "Canchas")
    Lang.force(.es); XCTAssertEqual(t("Canchas"), "Canchas")
  }

  func testValuesGoWhereTheLanguageWantsThem() {
    Lang.force(.en)
    let n = 5
    XCTAssertEqual(t("\(n)/8 equipos"), "5/8 teams")
    Lang.force(.es)
    XCTAssertEqual(t("\(n)/8 equipos"), "5/8 equipos")
  }

  /// Answers recorded from the website's own translator (lib/i18n translator()): the app must give the same.
  func testSameAnswersAsTheWebsite() throws {
    let url = try XCTUnwrap(Bundle.module.url(forResource: "i18n-golden", withExtension: "json"))
    let all = try XCTUnwrap(JSONSerialization.jsonObject(with: Data(contentsOf: url)) as? [String: Any])
    let texts = all.filter { !$0.key.hasPrefix("__") }.compactMapValues { $0 as? [String: String] }
    XCTAssertGreaterThan(texts.count, 10)
    for (es, want) in texts {
      for lang in [Lang.en, .pt] { Lang.force(lang); XCTAssertEqual(tr(es), want[lang.rawValue], "\(lang) for \(es)") }
    }
    // notices: older English ones go to Spanish first, then to the player's language
    let notes = try XCTUnwrap(all["__notes"] as? [String: [String: String]])
    XCTAssertGreaterThan(notes.count, 5)
    for (raw, want) in notes {
      for lang in Lang.allCases { Lang.force(lang); XCTAssertEqual(trNote(raw), want[lang.rawValue], "\(lang) for notice \(raw)") }
    }
    // database errors in Spanish, as the website's toSpanish gives them
    for (raw, want) in try XCTUnwrap(all["__db"] as? [String: String]) { XCTAssertEqual(dbToSpanish(raw), want, raw) }
  }

  func testUnknownTextStaysSpanishNeverBlank() {
    Lang.force(.en)
    XCTAssertEqual(t("Texto que no existe en ningún diccionario"), "Texto que no existe en ningún diccionario")
    let name = "Ana"
    XCTAssertEqual(t("Hola rara \(name) frase"), "Hola rara Ana frase")
    XCTAssertEqual(tr(""), "")
  }
}

/// Links the database writes, opened as native screens.
final class PushLinkTests: XCTestCase {
  func testLinksOpenTheRightScreen() {
    let id = UUID()
    XCTAssertEqual(PushLink("/games/\(id.uuidString.lowercased())"), .game(id))
    XCTAssertEqual(PushLink("/u/bruno.s"), .player("bruno.s"))
    XCTAssertEqual(PushLink("/crew/chat"), .team)
    XCTAssertEqual(PushLink("/crews/\(id.uuidString.lowercased())"), .team)
    XCTAssertEqual(PushLink("/me"), .profile)
    XCTAssertEqual(PushLink("/e/copa-lima/draft"), .event(slug: "copa-lima", draft: true))
    XCTAssertEqual(PushLink("/championships/\(id.uuidString.lowercased())"), .tournament(id))
    XCTAssertEqual(PushLink("/games/not-an-id"), .notifications)
    XCTAssertEqual(PushLink(nil), .notifications)
    XCTAssertEqual(PushLink("/ranking?season=1"), .ranking)
  }

  func testDeviceTokenAsText() {
    XCTAssertEqual(VenzeAPI.tokenText(Data([0x00, 0xab, 0x10, 0xff])), "00ab10ff")
  }
}
