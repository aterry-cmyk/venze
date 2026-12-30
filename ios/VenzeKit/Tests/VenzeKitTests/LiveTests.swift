import XCTest
@testable import VenzeKit
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

/// Against the real database, read-only, with a test account. Skipped unless VENZE_LIVE_EMAIL and
/// VENZE_LIVE_PASSWORD are set.
final class LiveTests: XCTestCase {
  func testEveryScreensDataWithARealAccount() async throws {
    let env = ProcessInfo.processInfo.environment
    guard let email = env["VENZE_LIVE_EMAIL"], let password = env["VENZE_LIVE_PASSWORD"] else { throw XCTSkip("no test account") }
    let api = VenzeAPI.live()
    do { try await api.signIn(email: email, password: "wrong-password-1"); XCTFail("a wrong password signed in") }
    catch let e as VenzeError { XCTAssertEqual(e.message, "Correo o contraseña incorrectos.") }
    try await api.signIn(email: email, password: password)

    let maybeMe = try await api.me()
    let me = try XCTUnwrap(maybeMe, "the test account has a profile")
    print("me:", me.profile.handle, me.profile.country, me.profile.state ?? "-", me.profile.area ?? "-", "level", me.stats.level)

    let open = try await api.openGames(for: me)
    print("open games:", open.count, open.first.map { "\($0.courts?.name ?? "?") \(Mode.name($0.mode)) \(me.region.when($0.startsAt)) \($0.playerCount)/\($0.capacity)" } ?? "-")
    let mine = try await api.myGames(me.id)
    print("my games:", mine.count)
    if let g = open.first ?? mine.first {
      let fetched = try await api.game(g.id)
      let again = try XCTUnwrap(fetched)
      XCTAssertEqual(again.id, g.id)
      print("game:", again.gamePlayers.compactMap { $0.profiles?.handle }.prefix(4))
    }

    let feed = try await api.feed(me: me.id, limit: 15)
    XCTAssertFalse(feed.isEmpty, "the feed has posts")
    print("feed:", feed.count, Dictionary(grouping: feed, by: \.kind.rawValue).mapValues(\.count))
    for p in feed where !p.isEmbed { XCTAssertNotNil(p.mediaURL, "uploaded posts get a signed link") }

    // the website accepts the app's session: its Home page opens instead of sending us to sign in
    let cookies = await api.webCookies()
    XCTAssertFalse(cookies.isEmpty)
    var req = URLRequest(url: VenzeConfig.page("/play"))
    req.setValue(cookies.map { "\($0.name)=\($0.value)" }.joined(separator: "; "), forHTTPHeaderField: "Cookie")
    let (_, res) = try await URLSession.shared.data(for: req, delegate: nil)
    let http = try XCTUnwrap(res as? HTTPURLResponse)
    print("website with the app's session:", http.statusCode, http.url?.path ?? "")
    XCTAssertEqual(http.url?.path, "/play", "the website kept us signed in")

    // and a fresh copy of the app picks the session up from those cookies
    let other = VenzeAPI.live()
    let jar = Dictionary(uniqueKeysWithValues: cookies.map { ($0.name, $0.value) })
    let adopted = await other.adoptWebSession(cookies: jar)
    XCTAssertTrue(adopted)
    XCTAssertEqual(other.currentUserId, me.id)
    // courts last: the lookup timed out on the live database before 0032
    let courts: [NearbyCourt]
    do { courts = try await api.nearbyCourts(lat: -12.0464, lng: -77.0428, km: 5) }   // central Lima
    catch let e as VenzeError { print("nearby failed:", e.detail ?? "-"); await api.signOut(); throw e }
    XCTAssertFalse(courts.isEmpty, "Lima has courts")
    print("courts near Lima centre:", courts.count, courts.first.map { "\($0.name) \(Distance.text(meters: $0.distanceM))" } ?? "")
    let fetchedCourt = try await api.court(courts[0].id)
    let court = try XCTUnwrap(fetchedCourt)
    XCTAssertEqual(court.name, courts[0].name)
    _ = try await api.games(at: court.id)

    await api.signOut()
  }
}
