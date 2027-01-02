import XCTest
@testable import VenzeKit

/// The app's avatar must follow the website's rules exactly (lib/avatar.ts): expected values come from running that code.
final class AvatarTests: XCTestCase {
  func decode(_ json: String) throws -> AvatarConfig { try JSONDecoder().decode(AvatarConfig.self, from: Data(json.utf8)) }

  func testStartingAvatarMatchesWebsite() throws {
    XCTAssertEqual(AvatarConfig.starting(seed: "qa_alpha"), try decode(##"{"skin":"#EAC0A0","hair":"short","hairColor":"#3B2416","shirt":"#111111","shirt2":"#B6FF3B","pattern":"plain","shorts":"#111111","socks":"#111111","boots":"#111111","number":10,"face":"smile","beard":"none","eyes":"#5A3A22","collar":"crew","longSleeves":false,"headband":null,"wrist":null,"armband":false,"gloves":false}"##))
    XCTAssertEqual(AvatarConfig.starting(club: ("#C8102E", "#FFFFFF"), seed: "bruno.s"), try decode(##"{"skin":"#B07A4F","hair":"long","hairColor":"#121212","shirt":"#C8102E","shirt2":"#FFFFFF","pattern":"plain","shorts":"#111111","socks":"#C8102E","boots":"#111111","number":10,"face":"smile","beard":"none","eyes":"#5A3A22","collar":"crew","longSleeves":false,"headband":null,"wrist":null,"armband":false,"gloves":false}"##))
  }

  func testOlderAvatarsGetDefaults() throws {
    let a = try decode(##"{"skin":"#F6D7C3","hair":"buzz","hairColor":"#121212","shirt":"#111111","shirt2":"#B6FF3B","pattern":"plain","shorts":"#111111","socks":"#111111","boots":"#111111","number":7}"##)
    XCTAssertEqual(a.face, "smile"); XCTAssertEqual(a.eyes, "#2B1B12"); XCTAssertEqual(a.collar, "crew"); XCTAssertNil(a.headband); XCTAssertFalse(a.gloves)
    XCTAssertTrue(a.isValid)
  }

  func testSavedShapeIsWhatTheWebsiteReads() throws {
    let a = AvatarConfig.starting(seed: "qa_alpha")
    let json = try JSONSerialization.jsonObject(with: JSONEncoder().encode(a)) as! [String: Any]
    XCTAssertEqual(Set(json.keys), ["skin", "hair", "hairColor", "shirt", "shirt2", "pattern", "shorts", "socks", "boots", "number", "face", "beard", "eyes", "collar", "longSleeves", "headband", "wrist", "armband", "gloves"])
    XCTAssertTrue(json["headband"] is NSNull)
  }

  func testInvalidAvatarIsIgnoredNotAnError() throws {
    var bad = AvatarConfig.starting(seed: "x"); bad.number = 120
    XCTAssertFalse(bad.isValid)
    bad = AvatarConfig.starting(seed: "x"); bad.hair = "spiky"
    XCTAssertFalse(bad.isValid)
    bad = AvatarConfig.starting(seed: "x"); bad.shirt = "red"
    XCTAssertFalse(bad.isValid)
    // a player whose saved avatar the website wouldn't accept still loads, just without it
    let p = try JSONDecoder().decode(PlayerRef.self, from: Data(##"{"display_name":"Ana","handle":"ana","avatar_cfg":{"skin":"nope"}}"##.utf8))
    XCTAssertEqual(p.handle, "ana"); XCTAssertNil(p.avatar)
    let q = try JSONDecoder().decode(PlayerRef.self, from: Data(##"{"display_name":"Ana","handle":"ana","avatar_cfg":null}"##.utf8))
    XCTAssertNil(q.avatar)
    let r = try JSONDecoder().decode(PlayerRef.self, from: Data(##"{"display_name":"Ana","handle":"ana"}"##.utf8))
    XCTAssertNil(r.avatar)
  }

  func testInkMatchesWebsite() {
    XCTAssertEqual(inkOn("#F2C200"), "#111111"); XCTAssertEqual(inkOn("#0B1F4B"), "#FFFFFF")
  }

  func testWaiverIsTheWebsitesText() {
    XCTAssertEqual(Waiver.version, "2026-12-v1"); XCTAssertEqual(Waiver.points.count, 6)
  }
}

/// The profile's numbers follow the website's arithmetic.
final class ProfileExtrasTests: XCTestCase {
  func testPointsPerWeekLikeTheWebsite() {
    let now = Date(timeIntervalSince1970: 1_800_000_000), day: TimeInterval = 86400
    let w = ProfileExtras.weekly([(30, now.addingTimeInterval(-1 * day)), (50, now.addingTimeInterval(-2 * day)), (30, now.addingTimeInterval(-40 * day)),
                                  (99, now.addingTimeInterval(-70 * day))], now: now)
    XCTAssertEqual(w.per, [0, 0, 30, 0, 0, 0, 0, 80])   // the 70-day-old row is outside the 8 weeks
    XCTAssertEqual(w.recent, 80)
    XCTAssertEqual(w.change, 167)                        // (80 − 30) / 30
    XCTAssertNil(ProfileExtras.weekly([(10, now)], now: now).change, "no change without points before")
  }
  func testStreak() {
    let e = ProfileExtras(views: 0, followers: 0, perWeek: [], recent: 0, change: nil, form: ["W", "W", "L", "W"], goals: 0, invites: 0, duelPlayed: false, rewardPaid: nil, scoutHandled: nil)
    XCTAssertEqual(e.streak?.n, 2); XCTAssertEqual(e.streak?.kind, "W")
  }
}
