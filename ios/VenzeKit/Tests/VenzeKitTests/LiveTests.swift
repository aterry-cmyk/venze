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

    // comments, a player's page, games you checked in to (read-only)
    if let first = feed.first(where: { !$0.isEmbed }) {
      let cs = try await api.comments(on: first.id)
      print("comments on first post:", cs.count)
      let page = try await api.player(handle: first.author.handle)
      XCTAssertEqual(page?.profile.handle, first.author.handle)
      print("player page:", page?.profile.handle ?? "-", "posts", page?.posts.count ?? 0, "followers", page?.followers ?? 0, "club", page?.favClub ?? "-")
    }
    _ = try await api.playedGames(me.id, region: me.region)
    let details = try await api.profileDetails(me.id)
    print("my favourite teams:", details.favClub ?? "-", details.favNational ?? "-")

    // team, zones, friends (read-only)
    let crew = try await api.myCrew(me.id)
    if let c = crew {
      let members = try await api.crewMembers(c.crew.id)
      let rec = try await api.crewRecord(c.crew.id)
      print("my team:", c.crew.name, c.role, "members", members.count, "record", rec.won, rec.drawn, rec.lost, "zones", rec.zones)
    } else { print("no team; open teams:", try await api.openCrews(minor: me.profile.isMinor).count) }
    let zones = try await api.zoneStandings()
    print("zones:", zones.count, "following:", try await api.following(me.id).count, "played with:", try await api.playedWith(me.id).count)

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

    // progress, championships and the avatar (read-only)
    let season = try await api.currentSeason()
    let rank = try await api.ranking(for: me, season: season)
    print("ranking:", season?.name ?? "all time", rank.rows.count, "players; with a block avatar:", rank.rows.filter { $0.avatar != nil }.count, "; my rank", rank.myRank.map(String.init) ?? "-")
    let ever = try await api.ranking(for: me, season: nil)
    print("all-time ranking:", ever.rows.count, "players; with a block avatar:", ever.rows.filter { $0.avatar != nil }.count)
    let clubs = try await api.rankingTeams(for: me, myCrew: nil, season: nil)
    let areas = try await api.rankingAreas(for: me, season: nil)
    print("ranking clubs:", clubs.rows.prefix(3).map { "\($0.name) \($0.score)" }, "areas:", areas.rows.prefix(3).map { "\($0.name) \($0.score)" }, "my area", areas.myRank.map(String.init) ?? "-")
    let notes = try await api.notifications(me.id)
    print("notifications:", notes.count, notes.prefix(3).map { $0.link ?? "-" })
    let challenges = try await api.challenges(me.id)
    print("challenges:", challenges.list.count, "sent:", challenges.status.count)
    let cups = try await api.tournaments()
    print("tournaments:", cups.count, cups.prefix(3).map { "\($0.name) \($0.entries)/\($0.size) \($0.status)\($0.official ? " official" : "")" })
    if let t = cups.first {
      let detail = try await api.tournament(t.id)
      let d = try XCTUnwrap(detail)
      XCTAssertEqual(d.t.id, t.id)
      print("tournament:", d.t.name, "teams", d.teams.count, "games", d.games.count)
      if d.t.official, let slug = d.t.slug {
        let ev = try await api.officialEvent(slug: slug)
        XCTAssertEqual(ev?.id, t.id)
        _ = try await api.myRoster(t.id, me: me.id)
        if d.t.isDraft { _ = try await api.draftBoard(slug: slug) }
      }
    }
    let noEvent = try await api.officialEvent(slug: "no-such-event-\(Int.random(in: 1000...9999))")
    XCTAssertNil(noEvent, "an unknown event reads as none")
    let extras = try await api.profileExtras(me.id)
    print("profile:", extras.views, "views,", extras.followers, "followers, weeks", extras.perWeek, "form", extras.form, "goals", extras.goals, "invites", extras.invites, "duel", extras.duelPlayed, "reward", String(describing: extras.rewardPaid), "scout", String(describing: extras.scoutHandled))
    let areaCourts = try await api.courts(country: me.profile.country, state: me.profile.state, district: me.profile.area, kind: nil)
    let areaGames = try await api.games(country: me.profile.country, state: me.profile.state, district: me.profile.area)
    print("cerca:", areaCourts.count, "courts,", areaGames.count, "games in", me.profile.area ?? "-")
    print("major: invited", await api.majorInvited(me.id), "seasons", try await api.leagueSeasons().count)
    if let c0 = areaCourts.first, let full = try await api.court(c0.id) {
      print("court:", full.name, "verified", full.verified ?? false, "whatsapp", full.whatsApp != nil, "zone leaders", full.zoneId == nil ? -1 : await api.zoneLeaders(full.zoneId!).count)
    }
    if let top = try await api.rankingTeams(for: me, myCrew: nil, season: nil).rows.first, let cid = top.crewId, let cp = try await api.crewPage(cid) {
      print("crew page:", cp.crew.name, "titles", cp.titles.count, "zones", cp.zones.map { "\($0.name) \($0.share)%" })
    }
    let queue = try await api.reviewQueue()
    print("review queue:", queue.count)
    let fans = await api.fanTeams(["alianza-lima", "sel-peru"])
    XCTAssertEqual(fans.count, 2)
    if let c = try await api.myCrew(me.id) { _ = try await api.challengeableCrews(mine: c) }
    let cab = try await api.cabinet(me.id)
    print("trophies:", cab.cups.count, "cups,", cab.medals.count, "medals,", cab.earned.count, "achievements; organized", cab.organized)
    let av = try await api.avatar(me.id)
    print("my avatar:", av.cfg == nil ? "none saved" : "saved", "club:", av.club?.name ?? "-")
    for tab in FeedTab.allCases {
      let page = try await api.feed(tab: tab, me: me)
      print("feed \(tab):", page.count, "posts,", page.filter(\.isTeam).count, "team videos")
    }
    let feedAgain = try await api.feed(me: me.id, limit: 5)
    XCTAssertFalse(feedAgain.isEmpty, "the feed still loads with avatars requested")

    // first setup through the website's server: refusals come back in words, and nothing is saved for a bad answer
    if ProcessInfo.processInfo.environment["VENZE_SITE"] != nil {
      let states = try await api.states(country: "PE")
      XCTAssertTrue(states.contains { $0.code == "LMA" }, "Peru's regions include Lima")
      let cities = try await api.cities(country: "PE", state: "LMA")
      XCTAssertTrue(cities.contains("Miraflores"))
      let near = try await api.nearbyCities(country: "PE", state: "LMA", near: "Miraflores")
      XCTAssertFalse(near.isEmpty)
      let here = try await api.nearestPlace(lat: -12.1219, lng: -77.0297)
      XCTAssertEqual(here?.area, "Miraflores")
      let teams = try await api.teams()
      XCTAssertTrue(teams.contains { $0.id == "alianza-lima" })
      var young = SetupAnswers()
      young.name = "Prueba"; young.birth = "2020-01-01"; young.state = "LMA"; young.area = "Miraflores"
      young.category = "amateur"; young.position = "MF"; young.foot = "right"; young.playAreas = ["Miraflores"]
      do { try await api.finishSetup(young); XCTFail("a 7-year-old was accepted") }
      catch let e as VenzeError { XCTAssertEqual(e.message, "Necesitas tener 13 años o más para usar Venze.", e.detail ?? "") }
      print("setup endpoint: refuses under-13 with the website's words; lists:", states.count, "regions,", cities.count, "Lima areas,", teams.count, "teams")
    }
    await api.signOut()
    // without a session the endpoint says so
    if ProcessInfo.processInfo.environment["VENZE_SITE"] != nil {
      do { try await api.finishSetup({ var a = SetupAnswers(); a.name = "x"; return a }()); XCTFail("signed out was accepted") }
      catch let e as VenzeError { XCTAssertFalse(e.message.isEmpty) }
    }
  }
}
