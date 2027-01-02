import SwiftUI
import VenzeKit

/// Partidos, the website's home: wordmark, bell and avatar; a photo hero that swipes between your next game, Venze's
/// official event and an open game (or "Organiza el primero"); upcoming games as photo cards; the first-steps checklist;
/// clips of the moment; and competitions.
struct PlayView: View {
  @Environment(AppModel.self) private var app
  @State private var mine: [Game] = []
  @State private var open: [Game] = []
  @State private var event: Tournament?
  @State private var clips: [FeedPost] = []
  @State private var unread = 0
  @State private var posts = 0
  @State private var hasCrew = false
  @State private var loading = true
  @State private var error: String?
  @State private var path: [Route] = []
  @AppStorage("venze.tourSeen") private var tourSeen = false

  var body: some View {
    NavigationStack(path: $path) {
      ScrollView {
        VStack(alignment: .leading, spacing: 14) {
          top
          HeroCarousel(slides: slides) { openTarget($0) }
          PushNudge()

          SectionTitle(text: t("Próximos partidos"), action: t("Ver todos")) { path.append(.nearby) }
          if loading && open.isEmpty {
            ForEach(0..<2, id: \.self) { _ in RoundedRectangle(cornerRadius: 18).fill(Theme.s1).frame(height: 124).redacted(reason: .placeholder) }
          } else if open.isEmpty {
            Card {
              HStack(spacing: 14) {
                Image("Cleat").resizable().scaledToFit().frame(width: 92).shadow(color: .black.opacity(0.6), radius: 10, y: 8)
                Text(error.map(tr) ?? t("No hay partidos abiertos por ahora. Organiza uno y compártelo en tu grupo.")).font(.subheadline).foregroundStyle(Theme.muted)
              }
            }
          } else {
            ForEach(open) { g in NavigationLink(value: Route.game(g.id)) { GameCard(game: g, region: region, inIt: app.me.map { g.has($0.id) } ?? false) }.buttonStyle(.plain) }
          }

          if !mine.isEmpty {
            SectionTitle(text: t("Tus partidos"))
            ForEach(mine) { g in NavigationLink(value: Route.game(g.id)) { GameCard(game: g, region: region, inIt: true) }.buttonStyle(.plain) }
          }

          FirstSteps(steps: steps) { s in go(s) }

          if !clips.isEmpty {
            SectionTitle(text: t("Clips del momento"), action: t("Ver todos")) { app.tab = .feed }
            ScrollView(.horizontal, showsIndicators: false) {
              HStack(spacing: 10) { ForEach(clips) { ClipTile(post: $0) } }.padding(.horizontal, 16)
            }
            .padding(.horizontal, -16)
          }

          SectionTitle(text: t("Competencias"))
          if let ev = event {
            NavigationLink { TournamentScreen(id: ev.id) } label: { CupCard(event: ev) }.buttonStyle(.plain)
          } else {
            NavigationLink { ChampionshipsScreen() } label: { Tile(title: t("Torneos"), sub: t("Oficiales de Venze · con premio"), prop: "Trophy", height: 130) }.buttonStyle(.plain)
          }
          NavigationLink { RankingScreen() } label: { Tile(title: t("Ranking"), sub: t("Los que más suman en Venze"), prop: "Trophy", height: 120) }.buttonStyle(.plain)
          HStack(spacing: 12) {
            NavigationLink { ChallengesScreen() } label: { Tile(title: t("Retos"), sub: t("Grábalo · sube de nivel"), prop: "Ball", height: 140) }.buttonStyle(.plain)
            NavigationLink { MajorLeagueScreen() } label: {
              Tile(title: t("Major League"), sub: app.me?.stats.platinum == true ? t("Tu temporada") : t("Solo Major · 2028"), prop: nil, height: 140, locked: app.me?.stats.platinum != true)
            }.buttonStyle(.plain)
          }
          NavigationLink { HowItWorksScreen() } label: {
            Label(t("Cómo funciona"), systemImage: "questionmark.circle").font(.subheadline.weight(.semibold)).foregroundStyle(Theme.muted)
              .frame(maxWidth: .infinity).padding(.vertical, 12)
          }
        }
        .padding(.horizontal, 16)
        .padding(.bottom, 24)
      }
      .refreshable { await load() }
      .venzeScreen()
      .toolbar(.hidden, for: .navigationBar)
      .venzeRoutes()
    }
    .task {
      #if DEBUG
      if app.debugOpen == "map", path.isEmpty { path = [.map] }
      #endif
      await load()
    }
  }

  private var region: Region { app.me?.region ?? .of("PE") }

  // the website's top bar: the wordmark, the bell with the unread count, your avatar
  private var top: some View {
    HStack(spacing: 12) {
      Text("VENZE").font(Theme.display(34)).foregroundStyle(LinearGradient(colors: [.white, Color(hex: 0xB9BDB4)], startPoint: .top, endPoint: .bottom))
        .accessibilityAddTraits(.isHeader)
      Spacer()
      NavigationLink { NotificationsScreen() } label: {
        Image(systemName: "bell")
          .overlay(alignment: .topTrailing) {
            if unread > 0 {
              Text("\(min(unread, 99))").font(.system(size: 10, weight: .heavy)).foregroundStyle(Theme.onLime)
                .padding(.horizontal, 5).frame(minWidth: 18, minHeight: 18).background(Theme.lime, in: Capsule())
                .overlay(Capsule().strokeBorder(Theme.bg, lineWidth: 2)).offset(x: 10, y: -10)
            }
          }
      }
      .buttonStyle(IconButton())
      .accessibilityLabel(t("Notificaciones"))
      Button { app.tab = .profile } label: {
        AvatarCircle(url: nil, name: app.me?.profile.displayName ?? "", size: 42, avatar: app.me?.profile.avatar)
          .overlay(Circle().strokeBorder(Theme.lime, lineWidth: 2)).shadow(color: Theme.lime.opacity(0.6), radius: 8)
      }
      .accessibilityLabel(t("Tu perfil"))
    }
    .padding(.top, 6)
  }

  private var slides: [HeroSlide] {
    var out: [HeroSlide] = []
    let now = Date()
    if let next = mine.first(where: { ["scheduled", "awaiting"].contains($0.status) }) {
      let started = now >= next.startsAt
      let soon = now >= next.startsAt.addingTimeInterval(-30 * 60)
      out.append(HeroSlide(id: "next", photo: "Live",
        kicker: next.status != "scheduled" ? t("Falta votar el resultado") : started ? t("En vivo") : t("Tu próximo partido"),
        title: next.courts?.name ?? t("Partido"), sub: Mode.name(next.mode), countdown: next.status == "scheduled" && !started ? next.startsAt : nil,
        cta: next.status == "scheduled" ? (soon ? t("Check-in") : t("Ver partido")) : t("Votar"), live: next.status == "scheduled" && started, target: .game(next.id)))
    }
    if let ev = event, let kick = ev.kickoffAt {
      out.append(HeroSlide(id: "event", photo: "Night",
        kicker: ev.status == "bracket" ? t("Evento oficial · en vivo") : t("Evento oficial de Venze"),
        title: ev.name, sub: "\(ev.prize ?? t("Entrada libre")) · " + (ev.isDraft ? t("inscríbete solo, te eligen en el draft") : t("\(ev.entries)/\(ev.size) equipos")),
        countdown: ev.status == "registration" ? kick : nil,
        cta: ev.status == "registration" ? (ev.isDraft ? t("Inscribirme") : t("Inscribir equipo")) : t("Seguirlo"), live: ev.status == "bracket", target: .tournament(ev.id)))
    }
    if let o = open.first(where: { o in !(app.me.map { o.has($0.id) } ?? false) }) {
      let each = o.perPlayer.flatMap { region.money($0) }
      out.append(HeroSlide(id: "open", photo: "Live", kicker: t("Partido abierto · apúntate"), title: o.courts?.name ?? t("Cancha"),
        sub: Mode.name(o.mode) + (each.map { " · " + t("\($0) c/u") } ?? ""), countdown: o.startsAt, cta: t("Me apunto"), live: false, target: .game(o.id)))
    }
    if out.isEmpty || (mine.isEmpty && open.isEmpty) {
      let area = app.me?.profile.area
      out.append(HeroSlide(id: "create", photo: "Rooftop", kicker: area.map { t("No hay partidos en \($0) todavía") } ?? t("Aún no hay partidos"),
        title: t("Organiza el primero"), sub: t("Elige la cancha, pon la hora y compártelo por WhatsApp."), countdown: nil, cta: t("Organizar"), live: false, target: .organize))
    }
    return out
  }

  private var steps: [FirstSteps.Step] {
    let st = app.me?.stats
    let next = mine.contains { ["scheduled", "awaiting"].contains($0.status) }
    return [
      .init(id: "tour", label: t("Mira cómo funciona Venze"), why: t("Dos minutos: partidos, check-in, votos y puntos."), done: tourSeen),
      .init(id: "court", label: t("Encuentra tu cancha"), why: t("Pagadas y gratis, cerca de ti."), done: next || (st?.games ?? 0) > 0),
      .init(id: "game", label: t("Juega tu primer partido"), why: t("Haz check-in en la cancha y vota al final."), done: (st?.games ?? 0) > 0),
      .init(id: "crew", label: t("Arma o únete a un equipo"), why: t("Con un enlace de WhatsApp entran todos."), done: hasCrew),
      .init(id: "clip", label: t("Sube tu primer video"), why: t("Un gol en video cuenta en tu perfil."), done: posts > 0),
    ]
  }

  private func openTarget(_ target: HeroSlide.Target) {
    switch target {
    case .game(let id): path.append(.game(id))
    case .tournament(let id): app.open(.tournament(id))
    case .organize: app.tab = .organize
    }
  }

  private func go(_ step: FirstSteps.Step) {
    switch step.id {
    case "tour": app.opened = nil; path.append(.howItWorks)
    case "court": path.append(.map)
    case "game": if let o = open.first { path.append(.game(o.id)) } else { app.tab = .organize }
    case "crew": app.tab = .team
    default: app.tab = .feed
    }
  }

  private func load() async {
    guard let me = app.me else { return }
    loading = true
    do { open = try await app.api.openGames(for: me); error = nil }
    catch { self.error = VenzeError.from(error).message }
    async let m = app.api.myGames(me.id)
    async let evs = app.api.tournaments()
    async let feed = app.api.feed(me: me.id, limit: 10)
    async let u = app.api.unreadNotifications(me.id)
    async let pc = app.api.postCount(me.id)
    async let crew = app.api.myCrew(me.id)
    mine = (try? await m) ?? []
    event = ((try? await evs) ?? []).first { $0.official && ["registration", "bracket"].contains($0.status) && ($0.kickoffAt ?? .distantPast) > Date().addingTimeInterval(-6 * 3600) }
    clips = ((try? await feed) ?? []).filter { !$0.isEmbed }.prefix(8).map { $0 }
    unread = await u
    posts = await pc
    hasCrew = ((try? await crew) ?? nil) != nil
    loading = false
  }
}

// MARK: - Home parts

/// One card of the home hero.
struct HeroSlide: Identifiable {
  enum Target { case game(UUID), tournament(UUID), organize }
  let id: String
  let photo: String
  let kicker: String
  let title: String
  let sub: String
  let countdown: Date?
  let cta: String
  let live: Bool
  let target: Target
}

/// The website's hero: photo cards you swipe, a kicker pill, a big title, a countdown and the lime pill.
struct HeroCarousel: View {
  let slides: [HeroSlide]
  var open: (HeroSlide.Target) -> Void
  @State private var page = 0
  var body: some View {
    VStack(spacing: 10) {
      TabView(selection: $page) {
        ForEach(Array(slides.enumerated()), id: \.element.id) { i, s in
          PhotoCard(image: s.photo, height: 300) {
            VStack(alignment: .leading, spacing: 8) {
              HStack(spacing: 6) {
                if s.live { Circle().fill(Theme.bad).frame(width: 7, height: 7) }
                Kicker(text: s.kicker)
              }
              Text(s.title.uppercased()).font(Theme.display(40)).lineLimit(2).minimumScaleFactor(0.6)
                .shadow(color: .black.opacity(0.6), radius: 12, y: 4)
              Text(s.sub).font(.system(size: 13.5)).foregroundStyle(.white.opacity(0.8)).lineLimit(2)
              HStack(spacing: 12) {
                Button(s.cta) { open(s.target); Haptic.tap() }.buttonStyle(PrimaryButton(arrow: true, small: true))
                if let c = s.countdown { Countdown(to: c) }
              }
              .padding(.top, 4)
            }
          }
          .padding(.horizontal, 1)
          .tag(i)
        }
      }
      .tabViewStyle(.page(indexDisplayMode: .never))
      .frame(height: 304)
      if slides.count > 1 {
        HStack(spacing: 6) {
          ForEach(0..<slides.count, id: \.self) { i in
            Capsule().fill(i == page ? Theme.lime : Color.white.opacity(0.2)).frame(width: i == page ? 18 : 6, height: 6)
          }
        }
        .animation(.spring(response: 0.3), value: page)
      }
    }
  }
}

/// "en 2 h 15 min", ticking.
struct Countdown: View {
  let to: Date
  var body: some View {
    TimelineView(.periodic(from: .now, by: 30)) { ctx in
      let s = max(0, Int(to.timeIntervalSince(ctx.date)))
      let d = s / 86400, h = (s % 86400) / 3600, m = (s % 3600) / 60
      Text(d > 0 ? t("en \(d) d \(h) h") : h > 0 ? t("en \(h) h \(m) min") : t("en \(m) min"))
        .font(.system(size: 15, weight: .heavy)).monospacedDigit().foregroundStyle(.white)
    }
  }
}

/// An upcoming game: the court's photo, when, where, the type and share, players and a join pill (the website's .gcard).
struct GameCard: View {
  let game: Game
  let region: Region
  var inIt = false
  var body: some View {
    HStack(spacing: 0) {
      Image(courtPhoto(game.courts?.id.uuidString.lowercased())).resizable().scaledToFill()
        .frame(width: 120).frame(minHeight: 112).clipShape(RoundedRectangle(cornerRadius: 13, style: .continuous))
      VStack(alignment: .leading, spacing: 3) {
        Text(region.when(game.startsAt)).font(.system(size: 12.5)).foregroundStyle(Color(hex: 0xC9CCD3)).lineLimit(1)
        Text(game.courts?.name ?? t("Cancha")).font(.system(size: 16, weight: .bold)).lineLimit(1)
        Text(meta).font(.system(size: 12.5)).foregroundStyle(Color(hex: 0x9297A2)).lineLimit(1)
        Spacer(minLength: 4)
        HStack {
          Label("\(game.playerCount)\(game.capacity > 0 ? "/\(game.capacity)" : "")", systemImage: "person.2").font(.system(size: 14, weight: .semibold))
          Spacer()
          Text(inIt ? t("Dentro") : game.isFull ? t("Lleno") : t("Unirme"))
            .font(.system(size: 13, weight: .bold)).padding(.horizontal, 14).frame(height: 32)
            .foregroundStyle(inIt || game.isFull ? Theme.text : Theme.onLime)
            .background(inIt || game.isFull ? AnyShapeStyle(Color.white.opacity(0.06)) : AnyShapeStyle(Theme.lime), in: Capsule())
            .overlay(Capsule().strokeBorder(inIt || game.isFull ? Theme.edge : .clear))
        }
      }
      .padding(.leading, 14).padding(.trailing, 8).padding(.vertical, 6)
    }
    .padding(6)
    .frame(minHeight: 124)
    .background(GlassFill(), in: RoundedRectangle(cornerRadius: 18, style: .continuous))
    .overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).strokeBorder(Theme.edge))
  }

  private var meta: String {
    var parts = [game.courts?.district].compactMap { $0 }
    parts.append(game.isTraining ? t("Entreno") : game.mode)
    if let each = game.perPlayer.flatMap({ region.money($0) }) { parts.append(t("\(each) c/u")) }
    return parts.joined(separator: " · ")
  }
}

/// Stock court photos made for Venze, one per court, the same one the website shows (lib/photos.ts courtPhoto).
func courtPhoto(_ key: String?) -> String {
  let photos = ["Palms", "Urban", "Night", "Live"]
  var h: UInt32 = 0
  for ch in (key ?? "").utf16 { h = h &* 31 &+ UInt32(ch) }
  return photos[Int(h % UInt32(photos.count))]
}

/// The new-player checklist; every step comes from real data, and it disappears once all are done.
struct FirstSteps: View {
  struct Step: Identifiable { let id: String; let label: String; let why: String; let done: Bool }
  let steps: [Step]
  var go: (Step) -> Void
  var body: some View {
    let done = steps.filter(\.done).count
    if done < steps.count, let next = steps.first(where: { !$0.done }) {
      Card {
        VStack(alignment: .leading, spacing: 10) {
          HStack {
            Text(t("Tus primeros pasos").uppercased()).font(Theme.display(26))
            Spacer()
            Text("\(done)/\(steps.count)").font(.system(size: 13, weight: .bold)).foregroundStyle(Theme.lime)
          }
          GlowBar(value: Double(done), total: Double(steps.count))
          ForEach(steps) { s in
            Button { go(s); Haptic.tap() } label: {
              HStack(spacing: 12) {
                ZStack {
                  Circle().strokeBorder(s.done ? Theme.lime : s.id == next.id ? Theme.lime : Theme.line2, lineWidth: 1.5)
                  if s.done { Circle().fill(Theme.lime); Image(systemName: "checkmark").font(.system(size: 11, weight: .heavy)).foregroundStyle(Theme.onLime) }
                }
                .frame(width: 24, height: 24)
                VStack(alignment: .leading, spacing: 2) {
                  Text(s.label).font(.system(size: 15, weight: .semibold)).foregroundStyle(s.done ? Theme.muted : Theme.text).strikethrough(s.done)
                  if s.id == next.id { Text(s.why).font(.caption).foregroundStyle(Theme.muted) }
                }
                Spacer()
                if !s.done { Image(systemName: "chevron.right").font(.caption.weight(.bold)).foregroundStyle(Theme.muted2) }
              }
              .padding(10)
              .background(s.id == next.id ? Theme.lime.opacity(0.06) : .clear, in: RoundedRectangle(cornerRadius: 14))
              .overlay(RoundedRectangle(cornerRadius: 14).strokeBorder(s.id == next.id ? Theme.lime.opacity(0.35) : .clear))
            }
            .buttonStyle(.plain)
            .disabled(s.done)
          }
        }
      }
    }
  }
}

/// A clip in the rail: the picture, a play button, the likes.
struct ClipTile: View {
  let post: FeedPost
  var body: some View {
    ZStack(alignment: .bottomLeading) {
      PostThumb(post: post).frame(width: 132, height: 176).clipped()
      LinearGradient(colors: [.clear, .black.opacity(0.75)], startPoint: .center, endPoint: .bottom)
      Image(systemName: "play.fill").font(.system(size: 14)).frame(width: 40, height: 40)
        .background(.ultraThinMaterial, in: Circle()).overlay(Circle().strokeBorder(.white.opacity(0.3)))
        .frame(maxWidth: .infinity, maxHeight: .infinity)
      Label("\(post.likes)", systemImage: "heart.fill").font(.system(size: 12, weight: .bold)).padding(10)
    }
    .frame(width: 132, height: 176)
    .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
    .overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).strokeBorder(Theme.edge))
  }
}

/// Venze's official event: the trophy, the name, the prize (the website's cup card).
struct CupCard: View {
  let event: Tournament
  var body: some View {
    HStack(spacing: 14) {
      Image("Trophy").resizable().scaledToFit().frame(width: 72, height: 72).shadow(color: .black.opacity(0.6), radius: 9, y: 10)
      VStack(alignment: .leading, spacing: 3) {
        Text(event.name.uppercased()).font(Theme.display(22)).lineLimit(2)
        Text(event.prize ?? t("Entrada libre")).font(.system(size: 18, weight: .heavy)).foregroundStyle(Theme.lime)
        Text(event.status == "bracket" ? t("En juego") : t("Inscripciones abiertas")).font(.caption).foregroundStyle(Theme.muted)
      }
      Spacer()
      Image(systemName: "chevron.right").foregroundStyle(Theme.muted)
    }
    .padding(.horizontal, 16).padding(.vertical, 14).frame(minHeight: 96)
    .background(GlassFill(tier: true), in: RoundedRectangle(cornerRadius: 22, style: .continuous))
    .overlay(RoundedRectangle(cornerRadius: 22, style: .continuous).strokeBorder(Theme.lime.opacity(0.7)))
    .shadow(color: Theme.lime.opacity(0.4), radius: 14)
  }
}

/// A glass tile with a big italic title and a prop in the corner (the website's .tile).
struct Tile: View {
  let title: String
  let sub: String
  let prop: String?
  var height: CGFloat = 130
  var locked = false
  var body: some View {
    ZStack(alignment: .bottomLeading) {
      GlassFill()
      RadialGradient(colors: [Theme.lime.opacity(0.12), .clear], center: .bottomTrailing, startRadius: 0, endRadius: 220)
      if let prop { Image(prop).resizable().scaledToFit().frame(height: height * 0.78).frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .trailing).offset(x: 14).opacity(0.95) }
      VStack(alignment: .leading, spacing: 4) {
        if locked { Label(t("Major"), systemImage: "lock.fill").font(.caption2.weight(.bold)).foregroundStyle(Theme.muted) }
        Text(title.uppercased()).font(Theme.display(26)).lineLimit(2).minimumScaleFactor(0.7)
        Text(sub).font(.caption).foregroundStyle(Theme.muted).lineLimit(2)
      }
      .padding(16)
    }
    .frame(height: height)
    .clipShape(RoundedRectangle(cornerRadius: 22, style: .continuous))
    .overlay(RoundedRectangle(cornerRadius: 22, style: .continuous).strokeBorder(Theme.edge))
    .opacity(locked ? 0.8 : 1)
  }
}

/// The old row, still used in lists (court sheet).
typealias GameRow = GameRowCompact

enum Route: Hashable {
  case map
  case game(UUID)
  case howItWorks
  case nearby
}

/// A game in a list: when, where, how many are in, and the share of the court.
struct GameRowCompact: View {
  let game: Game
  let region: Region
  let mine: Bool

  var body: some View {
    Card(padding: 14) {
      HStack(spacing: 14) {
        VStack(spacing: 0) {
          Text(region.dayLabel(game.startsAt).uppercased()).font(.system(size: 10, weight: .bold)).tracking(1).foregroundStyle(Theme.muted).lineLimit(1)
          Text(time).font(Theme.display(26, italic: false)).foregroundStyle(mine ? Theme.lime : Theme.text)
        }
        .frame(width: 74)
        VStack(alignment: .leading, spacing: 6) {
          Text(game.courts?.name ?? t("Cancha")).font(.headline).lineLimit(1)
          HStack(spacing: 6) {
            Pill(text: Mode.name(game.mode))
            if let share = game.perPlayer.flatMap({ region.money($0) }) { Pill(text: t("\(share) c/u")) } else { Pill(text: t("Gratis")) }
            if !game.ranked { Pill(text: t("Amistoso")) }
          }
        }
        Spacer(minLength: 0)
        VStack(spacing: 2) {
          Text("\(game.playerCount)\(game.capacity > 0 ? "/\(game.capacity)" : "")").font(Theme.display(20, italic: false))
          Text(game.isFull ? "lleno" : "jugadores").font(.caption2).foregroundStyle(Theme.muted)
        }
      }
    }
  }

  private var time: String {
    let f = DateFormatter()
    f.locale = Locale(identifier: "es")
    f.timeZone = TimeZone(identifier: region.timeZone)
    f.dateFormat = "h:mm"
    return f.string(from: game.startsAt)
  }
}

/// Where a link can lead, available in every tab's navigation stack.
struct VenzeRoutes: ViewModifier {
  @Environment(AppModel.self) private var app
  func body(content: Content) -> some View {
    content.navigationDestination(for: Route.self) { r in
      switch r {
      case .map: CourtsMapView()
      case .game(let id): GameView(id: id)
      case .howItWorks: HowItWorksScreen()
      case .nearby: NearbyScreen(tab: .games)
      }
    }
  }
}
extension View {
  func venzeRoutes() -> some View { modifier(VenzeRoutes()) }
}
