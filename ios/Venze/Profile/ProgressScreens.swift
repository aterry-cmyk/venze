import SwiftUI
import PhotosUI
import VenzeKit

/// Ranking, the website's: players, clubs and districts (cities outside Peru), this season or all time, a podium for the
/// top three, the rest as rows, and your own place at the bottom.
struct RankingScreen: View {
  @Environment(AppModel.self) private var app
  @State private var tab = 0
  @State private var season: Season?
  @State private var allTime = false
  @State private var players: [RankRow] = []
  @State private var others: [RankEntry] = []
  @State private var myRank: Int?
  @State private var myScore = 0
  @State private var myCrew: MyCrew?
  @State private var loading = true
  @State private var error: String?

  private struct Row: Identifiable { let id: String; let name: String; let sub: String; let score: Int; let avatar: AvatarConfig?; let handle: String?; let mine: Bool; var crew: UUID? = nil }

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 14) {
        Text(t("Ranking").uppercased()).font(Theme.display(44)).padding(.top, 4).accessibilityAddTraits(.isHeader)
        Segmented(options: [(0, t("Jugadores")), (1, t("Clubes")), (2, app.me?.profile.country == "PE" ? t("Distritos") : t("Ciudades"))], selection: $tab)
        if let s = season {
          HStack(spacing: 8) {
            Chip(text: tr(s.name), on: !allTime) { allTime = false }
            Chip(text: t("Histórico"), on: allTime) { allTime = true }
            Spacer()
            if !allTime, let e = s.endsOn, e.count >= 10 {
              Text(t("Termina el \(String(e.dropFirst(8).prefix(2)) + "/" + String(e.dropFirst(5).prefix(2)))")).font(.caption).foregroundStyle(Theme.muted)
            }
          }
        }
        if let e = error { Notice(text: e) }
        if loading { ProgressView().tint(Theme.lime).frame(maxWidth: .infinity).padding(.top, 30) }
        else if rows.isEmpty {
          Text(allTime ? t("Aún no hay nadie en el ranking. Juega un partido y suma tus primeros puntos.") : t("La temporada recién empieza. Juega un partido y sé el primero del ranking."))
            .font(.subheadline).foregroundStyle(Theme.muted)
        } else {
          podium
          if rows.count > 3 {
            Card(padding: 0) {
              VStack(spacing: 0) {
                ForEach(Array(rows.dropFirst(3).enumerated()), id: \.element.id) { i, r in
                  row(r, place: i + 4)
                  if i < rows.count - 4 { Divider().overlay(Theme.line) }
                }
              }
            }
          }
        }
        if let label = mineLabel {
          HStack(spacing: 12) {
            AvatarCircle(url: nil, name: label, size: 44, avatar: tab == 0 ? app.me?.profile.avatar : nil)
            VStack(alignment: .leading, spacing: 2) {
              Text(tab == 0 ? t("Tu puesto") : tab == 1 ? t("Tu equipo") : t("Tu distrito")).font(.caption).foregroundStyle(Theme.muted)
              Text(label).font(.system(size: 15, weight: .bold)).lineLimit(1)
            }
            Spacer()
            Text(myRank.map { "#\($0)" } ?? "—").font(.system(size: 22, weight: .heavy)).foregroundStyle(Theme.lime)
            Text("\(compact(myScore)) \(t("pts"))").font(.subheadline.weight(.bold)).foregroundStyle(Theme.muted)
          }
          .padding(14)
          .background(GlassFill(tier: true), in: RoundedRectangle(cornerRadius: 20, style: .continuous))
          .overlay(RoundedRectangle(cornerRadius: 20, style: .continuous).strokeBorder(Theme.lime.opacity(0.5)))
        }
      }
      .padding(.horizontal, 16).padding(.bottom, 24)
    }
    .venzeScreen()
    .navigationBarTitleDisplayMode(.inline)
    .task { season = try? await app.api.currentSeason(); if let me = app.me { myCrew = try? await app.api.myCrew(me.id) }; await load() }
    .onChange(of: allTime) { Task { await load() } }
    .onChange(of: tab) { Task { await load() } }
  }

  private var rows: [Row] {
    if tab == 0 {
      return players.map { Row(id: $0.id.uuidString, name: $0.name, sub: "@\($0.handle)", score: $0.points, avatar: $0.avatar, handle: $0.handle, mine: $0.userId == app.me?.id) }
    }
    return others.map { Row(id: $0.id, name: $0.name, sub: t("\($0.players) jugadores"), score: $0.score, avatar: nil, handle: nil, mine: $0.mine, crew: $0.crewId) }
  }

  private var mineLabel: String? {
    switch tab {
    case 0: return app.me?.profile.displayName
    case 1: return myCrew?.crew.name
    default: return app.me?.profile.area
    }
  }

  // second, first, third, the first raised with a crown
  private var podium: some View {
    HStack(alignment: .bottom, spacing: 10) {
      ForEach([1, 0, 2].filter { $0 < rows.count }, id: \.self) { i in
        let r = rows[i], first = i == 0
        who(r) {
          VStack(spacing: 6) {
            if i != 1 { Image(systemName: "crown.fill").font(.system(size: first ? 26 : 18)).foregroundStyle(first ? Color(hex: 0xF5C542) : Color(hex: 0xC9CED6)) }
            ZStack(alignment: .bottom) {
              AvatarCircle(url: nil, name: r.name, size: first ? 92 : 70, avatar: r.avatar)
                .overlay(Circle().strokeBorder(first ? Theme.lime : Theme.edge, lineWidth: first ? 3 : 1.5))
                .shadow(color: first ? Theme.lime.opacity(0.6) : .clear, radius: 14)
              Text("\(i + 1)").font(.system(size: 12, weight: .heavy)).foregroundStyle(Theme.onLime).frame(width: 22, height: 22).background(Theme.lime, in: Circle()).offset(y: 10)
            }
            Text(r.name).font(.system(size: 13.5, weight: .bold)).lineLimit(1).padding(.top, 6)
            Text(compact(r.score)).font(.system(size: 17, weight: .heavy)).foregroundStyle(Theme.lime)
          }
          .frame(maxWidth: .infinity)
          .padding(.vertical, 12)
          .background(GlassFill(tier: first), in: RoundedRectangle(cornerRadius: 20, style: .continuous))
          .overlay(RoundedRectangle(cornerRadius: 20, style: .continuous).strokeBorder(first ? Theme.lime.opacity(0.5) : Theme.edge))
          .offset(y: first ? -12 : 0)
        }
      }
    }
    .padding(.top, 16)
  }

  private func row(_ r: Row, place: Int) -> some View {
    who(r) {
      HStack(spacing: 12) {
        Text("\(place)").font(.system(size: 15, weight: .heavy)).foregroundStyle(Theme.muted).frame(width: 28)
        AvatarCircle(url: nil, name: r.name, size: 38, avatar: r.avatar)
        VStack(alignment: .leading, spacing: 2) { Text(r.name).font(.system(size: 15, weight: .bold)).lineLimit(1); Text(r.sub).font(.caption).foregroundStyle(Theme.muted).lineLimit(1) }
        Spacer()
        Text(compact(r.score)).font(.system(size: 15, weight: .heavy)).monospacedDigit()
      }
      .padding(.horizontal, 14).padding(.vertical, 10)
      .background(r.mine ? Theme.lime.opacity(0.1) : .clear)
    }
  }

  @ViewBuilder private func who<C: View>(_ r: Row, @ViewBuilder _ c: () -> C) -> some View {
    if let h = r.handle { NavigationLink { PlayerView(handle: h) } label: { c() }.buttonStyle(.plain) }
    else if let crew = r.crew { NavigationLink { CrewScreen(id: crew) } label: { c() }.buttonStyle(.plain) }
    else { c() }
  }

  private func load() async {
    guard let me = app.me else { return }
    loading = true
    let s = allTime ? nil : season
    do {
      switch tab {
      case 0: let r = try await app.api.ranking(for: me, season: s); players = r.rows; myRank = r.myRank; myScore = r.myPoints
      case 1: let r = try await app.api.rankingTeams(for: me, myCrew: myCrew?.crew.id, season: s); others = r.rows; myRank = r.myRank; myScore = r.myScore
      default: let r = try await app.api.rankingAreas(for: me, season: s); others = r.rows; myRank = r.myRank; myScore = r.myScore
      }
      error = nil
    } catch { self.error = VenzeError.from(error).message }
    loading = false
  }
}

/// Avisos: everything that happened, newest first; tapping one opens what it's about.
struct NotificationsScreen: View {
  @Environment(AppModel.self) private var app
  @State private var items: [VenzeNotification] = []
  @State private var loading = true

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 10) {
        Text(t("Avisos").uppercased()).font(Theme.display(44)).accessibilityAddTraits(.isHeader)
        if loading { ProgressView().tint(Theme.lime).frame(maxWidth: .infinity).padding(.top, 20) }
        else if items.isEmpty {
          Card {
            VStack(spacing: 10) {
              Image(systemName: "bell.slash").font(.system(size: 34)).foregroundStyle(Theme.muted)
              Text(t("No tienes avisos todavía.")).foregroundStyle(Theme.muted)
            }
            .frame(maxWidth: .infinity)
          }
        }
        ForEach(items) { n in
          Group {
            // team and profile notices open their tab; everything else opens its screen here
            if let tab = tabFor(n) {
              Button { app.tab = tab; Haptic.tap() } label: { row(n) }
            } else {
              NavigationLink { destination(n) } label: { row(n) }
            }
          }
          .buttonStyle(.plain)
        }
      }
      .padding(.horizontal, 16).padding(.bottom, 24)
    }
    .venzeScreen()
    .navigationBarTitleDisplayMode(.inline)
    .refreshable { await load() }
    .task { await load() }
  }

  private func row(_ n: VenzeNotification) -> some View {
    HStack(alignment: .top, spacing: 12) {
      Image(systemName: icon(n.kind)).font(.system(size: 15, weight: .bold)).foregroundStyle(n.readAt == nil ? Theme.onLime : Theme.lime)
        .frame(width: 36, height: 36).background(n.readAt == nil ? Theme.lime : Theme.lime.opacity(0.12), in: Circle())
      VStack(alignment: .leading, spacing: 3) {
        Text(trNote(n.title)).font(.system(size: 15, weight: .bold)).foregroundStyle(Theme.text)
        if let b = n.body, !b.isEmpty { Text(trNote(b)).font(.caption).foregroundStyle(Theme.muted) }
        Text(n.createdAt, style: .relative).font(.caption2).foregroundStyle(Theme.muted2)
      }
      Spacer(minLength: 0)
      Image(systemName: "chevron.right").font(.caption.weight(.bold)).foregroundStyle(Theme.muted2).padding(.top, 10)
    }
    .padding(14)
    .background(GlassFill(), in: RoundedRectangle(cornerRadius: 18, style: .continuous))
    .overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).strokeBorder(n.readAt == nil ? Theme.lime.opacity(0.4) : Theme.edge))
  }

  private func icon(_ kind: String) -> String {
    switch kind {
    case "level_up", "points": "arrow.up.circle.fill"
    case "game", "reminder", "confirm", "vote", "result", "dispute": "sportscourt.fill"
    case "mvp", "trophy", "platinum": "crown.fill"
    case "goal", "challenge", "post": "video.fill"
    case "crew": "person.3.fill"
    case "event": "trophy.fill"
    case "follow": "person.badge.plus"
    case "like", "comment": "heart.fill"
    case "fair_play": "hand.raised.fill"
    case "promo": "gift.fill"
    default: "bell.fill"
    }
  }

  /// Links the database sends that belong to a tab: /crew, /crew/chat, /crews/<id> (a join request) and /me.
  private func tabFor(_ n: VenzeNotification) -> AppModel.Tab? {
    switch PushLink(n.link) {
    case .team: .team
    case .profile: .profile
    default: nil
    }
  }

  /// The native screen a notification's link points to (the same links a tapped push opens).
  @ViewBuilder private func destination(_ n: VenzeNotification) -> some View {
    switch PushLink(n.link) {
    case .game(let id): GameView(id: id)
    case .player(let handle): PlayerView(handle: handle)
    case .ranking: RankingScreen()
    case .goals: ChallengesScreen()
    case .tournament(let id): TournamentScreen(id: id)
    case .event(let slug, let draft): EventLink(slug: slug, draft: draft)
    case .tournaments: ChampionshipsScreen()
    case .levelUp: LevelUpScreen()
    case .path: ProgressScreen()
    case .league: MajorLeagueScreen()
    case .nearby: NearbyScreen()
    case .notifications, .team, .profile: NotificationDetail(n: n)
    }
  }

  private func load() async {
    guard let me = app.me else { return }
    items = (try? await app.api.notifications(me.id)) ?? []
    loading = false
    await app.api.markNotificationsRead(me.id)
  }
}

/// Subiste, the website's /levelup: your level on your tier's shield.
struct LevelUpScreen: View {
  @Environment(AppModel.self) private var app
  @Environment(\.dismiss) private var dismiss
  var body: some View {
    if let st = app.me?.stats {
      let tier = Tier.forLevel(st.level, platinum: st.platinum)
      VStack(spacing: 12) {
        Spacer()
        Text(t("SUBISTE")).font(.system(size: 13, weight: .bold)).tracking(4).foregroundStyle(Theme.muted)
        ZStack {
          Image(LevelUpMoment.shield(for: tier).0).resizable().scaledToFit().frame(width: 280).hueRotation(.degrees(LevelUpMoment.shield(for: tier).1))
            .shadow(color: Color(hex: tier.hex).opacity(0.6), radius: 40)
          Text(st.platinum ? "∞" : "\(st.level)").font(.system(size: 96, weight: .black, design: .rounded))
            .foregroundStyle(LinearGradient(colors: [.white, Color(hex: tier.hex)], startPoint: .top, endPoint: .bottom)).offset(y: 30)
        }
        Text(t("Nivel \(tier.name)")).font(Theme.display(30))
        Text(t("Tu tarjeta toma los colores de tu nivel. Se abren formatos nuevos mientras subes.")).font(.subheadline).foregroundStyle(Theme.muted)
          .multilineTextAlignment(.center).frame(maxWidth: 300)
        Spacer()
        Button { app.tab = .feed; dismiss() } label: { Text(t("Seguir jugando")) }.buttonStyle(PrimaryButton(arrow: true))
        NavigationLink { ProgressScreen() } label: { Text(t("Ver tu camino")).font(.subheadline).foregroundStyle(Theme.muted) }.padding(.bottom, 12)
      }
      .padding(.horizontal, 24)
      .frame(maxWidth: .infinity)
      .venzeScreen()
    }
  }
}

private struct NotificationDetail: View {
  let n: VenzeNotification
  var body: some View {
    VStack(alignment: .leading, spacing: 10) {
      Text(trNote(n.title)).font(Theme.display(28))
      if let b = n.body { Text(trNote(b)).foregroundStyle(Theme.muted) }
      Spacer()
    }
    .padding(20).frame(maxWidth: .infinity, alignment: .leading).venzeScreen()
  }
}

/// Tu camino, the website's /path: your level, how you score points, and every tier with what it asks and unlocks.
struct ProgressScreen: View {
  @Environment(AppModel.self) private var app
  private static let scoring: [(String, String)] = [("+30", "Jugaste*"), ("+25–50", "Ganaste"), ("+30", "MVP"), ("+60", "Racha"),
                                                    ("+20", "Organizaste"), ("+50", "Reto"), ("+25/h", "Entreno"), ("+15", "Empate")]
  private static let perLevel: [Tier: (from: Int, per: Int)] = [.rookie: (0, 150), .street: (11, 250), .pro: (21, 350), .elite: (31, 350), .legend: (41, 500)]

  var body: some View {
    ScrollView {
      if let me = app.me {
        let st = me.stats
        let p = Tier.progress(points: st.points, platinum: st.platinum)
        let mine = Tier.forLevel(st.level, platinum: st.platinum)
        VStack(alignment: .leading, spacing: 16) {
          Text(t("TU CAMINO")).font(Theme.display(44)).accessibilityAddTraits(.isHeader)
          Card(tier: true) {
            VStack(alignment: .leading, spacing: 10) {
              HStack(alignment: .firstTextBaseline) {
                Text(t("NIVEL \(st.level)")).font(Theme.display(44, italic: false)).foregroundStyle(Color(hex: mine.hex))
                Spacer()
                Text(mine.name).font(.headline).foregroundStyle(Color(hex: mine.hex))
              }
              GlowBar(value: Double(max(p.into, 0)), total: Double(max(p.need, 1)), height: 8)
              Text(st.platinum ? t("Eres Major.") : st.level >= Tier.maxLevel ? t("\(p.into) de \(p.need) puntos para la invitación Major.") : t("\(p.into) de \(p.need) puntos para el nivel \(st.level + 1)."))
                .font(.caption).foregroundStyle(Theme.muted)
              Text(t("\(st.points) puntos en total")).font(.subheadline.weight(.semibold))
            }
          }
          Card {
            VStack(alignment: .leading, spacing: 12) {
              Text(t("Cómo sumas")).font(.system(size: 18, weight: .bold))
              LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 8), count: 4), spacing: 14) {
                ForEach(Self.scoring, id: \.1) { v, l in
                  VStack(spacing: 2) {
                    Text(v).font(.system(size: 20, weight: .heavy)).foregroundStyle(Theme.lime).lineLimit(1).minimumScaleFactor(0.7)
                    Text(tr(l)).font(.caption).foregroundStyle(Theme.muted).lineLimit(1).minimumScaleFactor(0.8)
                  }
                }
              }
              Text(t("*Por cada partido con check-in, ganes o pierdas. Victoria: +25 en 1v1, 3v3 y penales; +40 en 5v5; +50 en 7v7 y 11v11. Cuenta solo en partidos competitivos con el equipo completo en cancha, hasta 3 victorias al día y 2 por semana contra el mismo grupo. Racha: tu 3.er partido de la semana. Organizador: si llegan 6 o más y juegas. En eventos oficiales: +100 por victoria."))
                .font(.caption).foregroundStyle(Theme.muted)
            }
          }
          // highest first, like the website
          ForEach(Tier.allCases.reversed(), id: \.self) { tt in
            let here = tt == mine
            let reached = Tier.allCases.firstIndex(of: tt)! <= Tier.allCases.firstIndex(of: mine)!
            HStack(alignment: .top, spacing: 14) {
              TierBadge(tier: tt, size: 56)
              VStack(alignment: .leading, spacing: 4) {
                HStack(spacing: 8) {
                  Text(tt.name.uppercased()).font(Theme.display(24)).foregroundStyle(Color(hex: tt.hex))
                  Text(tt.range).font(.caption).foregroundStyle(Theme.muted)
                  if here { Pill(text: t("Tú"), accent: true) }
                }
                Text(tt == .major ? t("2.000 puntos después del nivel 50, o una invitación. Major League Venze: torneos locales, regionales e internacionales desde 2028.")
                     : Self.perLevel[tt].map { t("\($0.per) puntos por nivel · empieza en \(pointsFor(level: $0.from)) pts") } ?? "")
                  .font(.caption).foregroundStyle(Theme.muted)
                if !tt.unlocks.isEmpty { Text(t("Desbloquea \(tt.unlocks.joined(separator: ", "))")).font(.caption.weight(.semibold)).foregroundStyle(Color(hex: tt.hex)) }
              }
              Spacer(minLength: 0)
            }
            .padding(16)
            .background(GlassFill(), in: RoundedRectangle(cornerRadius: 22, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: 22, style: .continuous).strokeBorder(here ? Color(hex: tt.hex).opacity(0.7) : Theme.edge))
            .shadow(color: here ? Color(hex: tt.hex).opacity(0.35) : .clear, radius: 14)
            .opacity(here || reached ? 1 : 0.7)
          }
        }
        .padding(16)
      }
    }
    .venzeScreen()
    .navigationBarTitleDisplayMode(.inline)
  }

  /// The website's pointsForLevel (lib/tiers.ts).
  private func pointsFor(level l: Int) -> Int {
    if l <= 0 { return 0 }
    if l <= 10 { return 150 * l }
    if l <= 20 { return 1500 + 250 * (l - 10) }
    if l <= 30 { return 4000 + 350 * (l - 20) }
    if l <= 40 { return 7500 + 350 * (l - 30) }
    return 11000 + 500 * (min(l, 50) - 40)
  }
}

/// A tier's badge: a shield in its colour with the initial (the website's TierBadge).
struct TierBadge: View {
  let tier: Tier
  var size: CGFloat = 56
  var body: some View {
    ZStack {
      Image(systemName: "shield.fill").resizable().scaledToFit()
        .foregroundStyle(LinearGradient(colors: [Color(hex: tier.hex), Color(hex: tier.hex).opacity(0.55)], startPoint: .top, endPoint: .bottom))
        .shadow(color: Color(hex: tier.hex).opacity(0.5), radius: 8)
      Text(String(tier.name.prefix(1))).font(Theme.display(size * 0.42, italic: false)).foregroundStyle(Theme.bg).offset(y: -size * 0.03)
    }
    .frame(width: size, height: size)
    .accessibilityHidden(true)
  }
}

/// Retos: challenges to film and send; the Venze team reviews each video.
struct ChallengesScreen: View {
  @Environment(AppModel.self) private var app
  @State private var list: [Challenge] = []
  @State private var status: [String: String] = [:]
  @State private var sending: Challenge?

  var body: some View {
    List {
      ForEach(list) { c in
        let level = app.me?.stats.level ?? 0
        let locked = level < c.tierMin
        let st = status[c.id]
        Button { if !locked && st != "approved" && st != "pending" { sending = c } } label: {
          HStack(spacing: 12) {
            Image(systemName: locked ? "lock.fill" : st == "approved" ? "checkmark.circle.fill" : "video.fill")
              .foregroundStyle(st == "approved" ? Theme.good : Theme.lime).frame(width: 30)
            VStack(alignment: .leading, spacing: 3) {
              Text(tr(c.title)).font(.subheadline.weight(.semibold)).foregroundStyle(Theme.text)
              Text(locked ? t("Se desbloquea en el nivel \(c.tierMin)") : st == "pending" ? t("En revisión") : st == "approved" ? t("Hecho") : st == "rejected" ? t("No aprobado · inténtalo otra vez") : tr(c.details))
                .font(.caption).foregroundStyle(Theme.muted)
            }
            Spacer()
            Text(c.levelUp ? t("+1 NIVEL") : "+\(c.points)").font(Theme.display(16, italic: false)).foregroundStyle(Theme.lime)
          }
          .opacity(locked ? 0.5 : 1)
        }
        .listRowBackground(Theme.s1)
      }
    }
    .venzeScreen()
    .navigationTitle(t("Retos")).navigationBarTitleDisplayMode(.inline)
    .sheet(item: $sending) { c in ChallengeUpload(challenge: c) { Task { await load() } } }
    .task { await load() }
  }

  private func load() async {
    guard let me = app.me, let r = try? await app.api.challenges(me.id) else { return }
    list = r.list; status = r.status
  }
}

private struct ChallengeUpload: View {
  let challenge: Challenge
  var done: () -> Void
  @Environment(AppModel.self) private var app
  @Environment(\.dismiss) private var dismiss
  @State private var item: PhotosPickerItem?
  @State private var busy = false
  @State private var message: (text: String, ok: Bool)?

  var body: some View {
    NavigationStack {
      VStack(alignment: .leading, spacing: 16) {
        Text(tr(challenge.title).uppercased()).font(Theme.display(30))
        Text(tr(challenge.details)).foregroundStyle(Theme.muted)
        PhotosPicker(selection: $item, matching: .videos) { Label(t("Elegir el video"), systemImage: "video.badge.plus") }
          .buttonStyle(PrimaryButton(busy: busy)).disabled(busy)
        if let m = message { Notice(text: m.text, ok: m.ok) }
        Spacer()
      }
      .padding(20)
      .venzeScreen()
      .toolbar { ToolbarItem(placement: .cancellationAction) { Button(t("Cerrar")) { dismiss() } } }
      .onChange(of: item) { Task { await send() } }
    }
  }

  private func send() async {
    guard let item else { return }
    busy = true; message = nil
    defer { busy = false }
    guard let movie = try? await item.loadTransferable(type: Movie.self), let data = try? Data(contentsOf: movie.url) else { message = (t("No pudimos abrir ese video."), false); return }
    do {
      let ext = movie.url.pathExtension.lowercased() == "mp4" ? "mp4" : "mov"
      let path = try await app.api.upload(data, folder: "goals", ext: ext, contentType: ext == "mp4" ? "video/mp4" : "video/quicktime")
      try await app.api.submitChallenge(challenge.id, videoPath: path)
      message = (t("Enviado. El equipo de Venze lo revisa."), true); Haptic.success(); done()
    } catch { message = (VenzeError.from(error).message, false); Haptic.error() }
  }
}
