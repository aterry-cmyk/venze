import SwiftUI
import SafariServices
import AVKit
import VenzeKit

/// Perfil, the website's /me: your avatar with the tier crown, views / followers / games, fair play, the XP bar, four tabs
/// (Resumen with your performance, Destacados, Vitrina, Estadísticas), the "Gana $10" reward, and your account.
struct ProfileView: View {
  @Environment(AppModel.self) private var app
  @State private var extras: ProfileExtras?
  @State private var merch: URL?
  @State private var store: URL?
  @State private var posts: [FeedPost] = []
  @State private var fans: [FanTeam] = []
  @State private var crew: MyCrew?
  @State private var tab = Tab.overview
  @State private var photo: URL?
  @State private var posting: Bool?
  @State private var confirmDelete = false
  @State private var confirmSignOut = false
  @State private var deleting = false
  @State private var message: (text: String, ok: Bool)?

  enum Tab: Hashable { case overview, clips, trophies, stats }
  private static let positions = ["GK": "Arquero", "DF": "Defensa", "MF": "Medio", "FW": "Delantero"]

  var body: some View {
    NavigationStack {
      ScrollView {
        if let me = app.me {
          VStack(alignment: .leading, spacing: 16) {
            header(me)
            counts(me)
            fairPlay(me.stats)
            if !me.stats.platinum { levelBar(me.stats) }
            tabs
            switch tab {
            case .overview: overview(me)
            case .clips: clipGrid(media)
            case .trophies: TrophyCabinet(uid: me.id, stats: me.stats)
            case .stats: PlayerCardView(me: me, extras: extras, crew: crew?.crew.name, photo: photo)
            }
            reward(me)
            account(me)
            if let m = message { Notice(text: m.text, ok: m.ok) }
          }
          .padding(.horizontal, 16)
          .padding(.bottom, 24)
        }
      }
      .refreshable { await app.reload(); await load() }
      .venzeScreen()
      .toolbar(.hidden, for: .navigationBar)
      .venzeRoutes()
      .task(id: app.me?.profile.avatarPath) {
        if let p = app.me?.profile.avatarPath { photo = await app.api.signedURL(p) } else { photo = nil }
      }
      .task { await load() }
      .sheet(item: Binding(get: { store.map(StoreLink.init) }, set: { store = $0?.url })) { StoreView(url: $0.url).ignoresSafeArea() }
      .sheet(item: Binding(get: { posting.map { PostingKind(goal: $0) } }, set: { posting = $0?.goal })) { k in
        NewPostView(done: { Task { await load() } }, startAsGoal: k.goal)
      }
      .confirmationDialog(t("¿Cerrar sesión?"), isPresented: $confirmSignOut, titleVisibility: .visible) {
        Button(t("Cerrar sesión"), role: .destructive) { Task { await app.signOut() } }
      }
      .alert(t("¿Eliminar tu cuenta?"), isPresented: $confirmDelete) {
        Button(t("Eliminar para siempre"), role: .destructive, action: deleteAccount)
        Button(t("Cancelar"), role: .cancel) {}
      } message: { Text(t("Se borran tu perfil, tus videos y tus puntos. No se puede deshacer.")) }
    }
  }

  private struct PostingKind: Identifiable { let goal: Bool; var id: Bool { goal } }
  private var media: [FeedPost] { posts.filter { !$0.isEmbed } }

  // MARK: parts

  private func header(_ me: Me) -> some View {
    VStack(alignment: .leading, spacing: 12) {
      HStack {
        Spacer()
        NavigationLink { EditProfileView() } label: { Image(systemName: "gearshape") }.buttonStyle(IconButton()).accessibilityLabel(t("Ajustes"))
      }
      HStack(spacing: 16) {
        NavigationLink { AvatarEditorScreen() } label: {
          AvatarCircle(url: photo, name: me.profile.displayName, size: 84, avatar: me.profile.avatar)
            .overlay(Circle().strokeBorder(Theme.lime, lineWidth: 2))
            .padding(3).overlay(Circle().strokeBorder(Theme.bg, lineWidth: 3))
            .shadow(color: Theme.lime.opacity(0.6), radius: 12)
            .overlay(alignment: .bottomTrailing) {
              Image(systemName: "plus").font(.system(size: 13, weight: .heavy)).foregroundStyle(Theme.onLime)
                .frame(width: 26, height: 26).background(Theme.lime, in: Circle()).overlay(Circle().strokeBorder(Theme.bg, lineWidth: 2))
            }
        }
        .accessibilityLabel(t("Tu avatar"))
        VStack(alignment: .leading, spacing: 3) {
          HStack(spacing: 6) {
            Text(me.profile.displayName).font(.system(size: 24, weight: .heavy)).lineLimit(1)
            if me.stats.verified { Image(systemName: "checkmark.seal.fill").foregroundStyle(Theme.lime).accessibilityLabel(t("Verificado")) }
          }
          HStack(spacing: 5) {
            Text([me.profile.position.map { tr(Self.positions[$0] ?? $0) }, Tier.forLevel(me.stats.level, platinum: me.stats.platinum).name].compactMap { $0 }.joined(separator: " · "))
            Image(systemName: "crown.fill").font(.caption).foregroundStyle(Color(hex: 0xF5C542))
          }
          .font(.subheadline.weight(.medium)).foregroundStyle(Color(hex: 0xC9CCD3))
          Text("@\(me.profile.handle)" + (me.profile.area.map { " · \($0)" } ?? "")).font(.caption).foregroundStyle(Theme.muted2).lineLimit(1)
        }
      }
    }
  }

  private func counts(_ me: Me) -> some View {
    HStack(spacing: 0) {
      count(extras?.views ?? 0, t("Vistas"))
      Divider().frame(height: 32).overlay(Theme.line)
      count(extras?.followers ?? 0, t("Seguidores"))
      Divider().frame(height: 32).overlay(Theme.line)
      count(me.stats.games, t("Partidos"))
    }
  }

  private func count(_ n: Int, _ label: String) -> some View {
    VStack(spacing: 2) {
      Text(compact(n)).font(.system(size: 22, weight: .heavy)).monospacedDigit()
      Text(label).font(.caption).foregroundStyle(Theme.muted)
    }
    .frame(maxWidth: .infinity)
  }

  @ViewBuilder private func fairPlay(_ st: PlayerStats) -> some View {
    if let until = st.suspendedUntil, until > Date() {
      Card {
        Label {
          VStack(alignment: .leading, spacing: 3) {
            Text(t("Suspendido hasta el \(until.formatted(.dateTime.day().month(.twoDigits).locale(Lang.current.locale)))")).font(.headline)
            Text(t("Faltaste a demasiados partidos. Vuelves con 60% de confiabilidad.")).font(.caption).foregroundStyle(Theme.muted)
          }
        } icon: { Image(systemName: "timer").foregroundStyle(Theme.bad) }
      }
    } else if st.fairPlay < 60 {
      Card {
        Label {
          VStack(alignment: .leading, spacing: 3) {
            Text(t("Confiabilidad \(st.fairPlay)%")).font(.headline)
            Text(t("Por ahora solo puedes jugar partidos amistosos. Cada partido con check-in suma 1%.")).font(.caption).foregroundStyle(Theme.muted)
          }
        } icon: { Image(systemName: "shield").foregroundStyle(Theme.bad) }
      }
    }
  }

  private func levelBar(_ st: PlayerStats) -> some View {
    let p = Tier.progress(points: st.points, platinum: st.platinum)
    return NavigationLink { ProgressScreen() } label: {
      VStack(alignment: .leading, spacing: 8) {
        GlowBar(value: Double(max(p.into, 0)), total: Double(max(p.need, 1)), height: 8)
        HStack {
          Text(t("Nivel \(st.level)")).font(.system(size: 15, weight: .bold))
          Spacer()
          Text(t("\(compact(max(0, p.need - p.into))) XP para el siguiente nivel")).font(.subheadline).foregroundStyle(Theme.muted)
        }
      }
    }
    .buttonStyle(.plain)
  }

  // the website's underlined tabs
  private var tabs: some View {
    HStack(spacing: 18) {
      ForEach([(Tab.overview, t("Resumen")), (.clips, t("Destacados")), (.trophies, t("Vitrina")), (.stats, t("Estadísticas"))], id: \.0) { item in
        let on = tab == item.0
        Button { withAnimation(.snappy) { tab = item.0 }; Haptic.tap() } label: {
          VStack(spacing: 6) {
            Text(item.1).font(.system(size: 14.5, weight: on ? .bold : .semibold)).foregroundStyle(on ? Theme.text : Theme.muted).lineLimit(1).minimumScaleFactor(0.8)
            Capsule().fill(on ? Theme.lime : .clear).frame(height: 3).shadow(color: on ? Theme.lime.opacity(0.6) : .clear, radius: 4)
          }
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(on ? .isSelected : [])
      }
    }
    .overlay(alignment: .bottom) { Rectangle().fill(Theme.line).frame(height: 1) }
  }

  @ViewBuilder private func overview(_ me: Me) -> some View {
    Performance(per: extras?.perWeek ?? [], recent: extras?.recent ?? 0, change: extras?.change)
    SectionTitle(text: t("Mejores videos"), action: t("Ver todos")) { tab = .clips }
    clipGrid(Array(media.sorted { $0.likes > $1.likes }.prefix(3)))
    if !fans.isEmpty {
      FlowRow(spacing: 8) { ForEach(fans) { FanBadge(team: $0) } }
    }
    if let c = crew {
      Button { app.tab = .team } label: {
        Card(padding: 12) {
          HStack(spacing: 12) {
            Text(c.crew.tag).font(.system(size: 14, weight: .heavy)).foregroundStyle(Theme.onLime).frame(width: 42, height: 42)
              .background(Theme.lime, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
            VStack(alignment: .leading, spacing: 2) { Text(c.crew.name).font(.system(size: 15, weight: .bold)); Text(t("Tu equipo")).font(.caption).foregroundStyle(Theme.muted) }
            Spacer()
            Image(systemName: "chevron.right").foregroundStyle(Theme.muted)
          }
        }
      }
      .buttonStyle(.plain)
    }
    LazyVGrid(columns: [GridItem(.flexible(), spacing: 12), GridItem(.flexible(), spacing: 12)], spacing: 12) {
      Button { posting = true } label: { QuickTile(icon: "soccerball", title: t("Subir un gol"), sub: t("Un gol en video cuenta en tu perfil."), hot: true) }.buttonStyle(.plain)
      Button { posting = false } label: { QuickTile(icon: "video", title: t("Subir video"), sub: t("Jugadas, entrenos, lo que quieras.")) }.buttonStyle(.plain)
      NavigationLink { ChallengesScreen() } label: { QuickTile(icon: "flag", title: t("Retos"), sub: t("Grábalo · sube de nivel")) }.buttonStyle(.plain)
      NavigationLink { RankingScreen() } label: { QuickTile(icon: "trophy", title: t("Ranking"), sub: t("Los que más suman en Venze")) }.buttonStyle(.plain)
    }
    Card(padding: 0) {
      VStack(spacing: 0) {
        if me.stats.verified || me.stats.level >= 21 || me.stats.platinum {
          NavigationLink { ReviewScreen() } label: { ListRow(icon: "checkmark", title: t("Revisar retos")) }.buttonStyle(.plain)
          Divider().overlay(Theme.line)
        }
        NavigationLink { ChampionshipsScreen() } label: { ListRow(icon: "trophy", title: t("Torneos")) }.buttonStyle(.plain)
        Divider().overlay(Theme.line)
        NavigationLink { HowItWorksScreen() } label: { ListRow(icon: "play", title: t("Cómo funciona Venze")) }.buttonStyle(.plain)
        Divider().overlay(Theme.line)
        NavigationLink { NotificationsScreen() } label: { ListRow(icon: "bell", title: t("Avisos")) }.buttonStyle(.plain)
        // the Venze store, only when the team has set its address (the website's /merch)
        if let m = merch {
          Divider().overlay(Theme.line)
          Button { store = m } label: { ListRow(icon: "flame", title: t("Merch"), sub: t("La tienda de Venze")) }.buttonStyle(.plain)
        }
      }
    }
  }

  @ViewBuilder private func clipGrid(_ list: [FeedPost]) -> some View {
    if list.isEmpty {
      Text(t("Aún no hay videos.")).font(.subheadline).foregroundStyle(Theme.muted)
    } else {
      LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 8), count: 3), spacing: 8) {
        ForEach(list) { p in
          NavigationLink { SinglePost(post: p) } label: {
            ZStack(alignment: .bottomLeading) {
              PostThumb(post: p).frame(height: 160).clipped()
              LinearGradient(colors: [.clear, .black.opacity(0.7)], startPoint: .center, endPoint: .bottom)
              Label(compact(p.likes), systemImage: "heart.fill").font(.system(size: 11, weight: .bold)).padding(8)
            }
            .frame(height: 160)
            .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: 14, style: .continuous).strokeBorder(Theme.edge))
          }
          .buttonStyle(.plain)
        }
      }
    }
  }

  // "Gana $10": organize and play your first 1v1, and 10 friends who verify their number
  @ViewBuilder private func reward(_ me: Me) -> some View {
    if let e = extras {
      SectionTitle(text: t("Gana \(ProfileExtras.promoAmount)"))
      Card(tier: true) {
        VStack(alignment: .leading, spacing: 12) {
          if let paid = e.rewardPaid {
            Text(paid ? t("Tu premio está pagado. ¡Gracias por traer a tu gente!") : t("Premio pedido. El equipo de Venze te contactará para pagarte.")).font(.system(size: 15, weight: .bold))
          } else {
            HStack(spacing: 10) {
              Image(systemName: e.duelPlayed ? "checkmark" : "soccerball").foregroundStyle(e.duelPlayed ? Theme.lime : Theme.text)
              Text(t("Organiza y juega tu primer 1v1")).font(.subheadline)
              Spacer()
              if !e.duelPlayed { Button(t("Crear")) { app.tab = .organize }.buttonStyle(PrimaryButton(small: true)) }
            }
            HStack(spacing: 10) {
              Image(systemName: e.invites >= ProfileExtras.promoInvites ? "checkmark" : "person.2").foregroundStyle(e.invites >= ProfileExtras.promoInvites ? Theme.lime : Theme.text)
              Text(t("Invita a \(ProfileExtras.promoInvites) amigos que verifiquen su número")).font(.subheadline)
              Spacer()
              Text("\(min(e.invites, ProfileExtras.promoInvites))/\(ProfileExtras.promoInvites)").font(.subheadline.weight(.bold)).monospacedDigit()
            }
            GlowBar(value: Double(min(e.invites, ProfileExtras.promoInvites)), total: Double(ProfileExtras.promoInvites))
            let link = app.api.inviteLink(handle: me.profile.handle)
            ShareLink(item: link, message: Text(t("Juega conmigo en Venze: canchas, partidos y tus goles. Entra con mi enlace: \(link.absoluteString)"))) {
              Text(t("Invitar por WhatsApp"))
            }
            .buttonStyle(SecondaryButton())
            Text(link.absoluteString).font(.caption).foregroundStyle(Theme.muted2).lineLimit(1)
            if e.duelPlayed && e.invites >= ProfileExtras.promoInvites {
              Button(t("Pedir mi premio")) { act { try await app.api.claimReward(); return t("¡Listo! El equipo de Venze te contactará para pagarte.") } }.buttonStyle(PrimaryButton())
            }
            Text(t("El equipo de Venze revisa cada premio y te contacta para pagarte.")).font(.caption).foregroundStyle(Theme.muted2)
          }
        }
      }
    }
  }

  private func account(_ me: Me) -> some View {
    VStack(alignment: .leading, spacing: 0) {
      SectionTitle(text: t("Cuenta")).padding(.bottom, 12)
      Card(padding: 0) {
        VStack(alignment: .leading, spacing: 0) {
          PushSetting().padding(.horizontal, 16).padding(.vertical, 10)
          Divider().overlay(Theme.line)
          scouting(me).padding(.horizontal, 16).padding(.vertical, 12)
          Divider().overlay(Theme.line)
          NavigationLink { EditProfileView() } label: { ListRow(icon: "pencil", title: t("Editar perfil")) }.buttonStyle(.plain)
          Divider().overlay(Theme.line)
          NavigationLink { AvatarEditorScreen() } label: { ListRow(icon: "figure.soccer", title: t("Mi avatar 3D")) }.buttonStyle(.plain)
          Divider().overlay(Theme.line)
          Link(destination: VenzeConfig.page("/terms")) { ListRow(icon: "doc.text", title: t("Términos")) }.buttonStyle(.plain)
          Divider().overlay(Theme.line)
          Link(destination: VenzeConfig.page("/privacy")) { ListRow(icon: "hand.raised", title: t("Privacidad")) }.buttonStyle(.plain)
          Divider().overlay(Theme.line)
          Button { confirmSignOut = true } label: { ListRow(icon: "rectangle.portrait.and.arrow.right", title: t("Cerrar sesión")) }.buttonStyle(.plain)
          Divider().overlay(Theme.line)
          Button { confirmDelete = true } label: {
            ListRow(icon: "xmark", title: deleting ? t("Eliminando…") : t("Eliminar cuenta"), sub: t("Borra tu perfil y tus videos."), danger: true)
          }
          .buttonStyle(.plain).disabled(deleting)
        }
      }
    }
  }

  @ViewBuilder private func scouting(_ me: Me) -> some View {
    HStack(spacing: 14) {
      Image(systemName: extras?.scoutHandled != nil || me.stats.games >= 50 ? "star" : "lock").frame(width: 24).foregroundStyle(Theme.muted)
      VStack(alignment: .leading, spacing: 2) {
        Text(t("Scouting")).font(.system(size: 15, weight: .bold))
        Text(extras?.scoutHandled == true ? t("El equipo de Venze ya revisó tu pedido.")
             : extras?.scoutHandled == false ? t("Pedido enviado. El equipo de Venze te contactará.")
             : me.stats.games >= 50 ? t("Muestra tu perfil a scouts y clubes.") : t("Se abre a los 50 partidos. Llevas \(me.stats.games)."))
          .font(.caption).foregroundStyle(Theme.muted)
      }
      Spacer()
      if extras?.scoutHandled == nil && me.stats.games >= 50 {
        Button(t("Pedir")) { act { try await app.api.requestScouting(); return t("Pedido enviado. El equipo de Venze te contactará.") } }.buttonStyle(PrimaryButton(small: true))
      }
    }
    .opacity(extras?.scoutHandled == nil && me.stats.games < 50 ? 0.7 : 1)
  }

  // MARK: doing

  private func act(_ f: @escaping () async throws -> String) {
    message = nil
    Task {
      do { message = (text: try await f(), ok: true); Haptic.success(); await load() } catch { message = (text: VenzeError.from(error).message, ok: false); Haptic.error() }
    }
  }

  private func load() async {
    guard let me = app.me else { return }
    async let e = app.api.profileExtras(me.id)
    async let p = app.api.feed(me: me.id, limit: 30, author: me.id)
    async let d = app.api.profileDetails(me.id)
    async let c = app.api.myCrew(me.id)
    extras = try? await e
    merch = await app.api.merchURL()
    posts = (try? await p) ?? []
    let ids = ((try? await d).map { [$0.favClub, $0.favNational] } ?? []).compactMap { $0 }
    fans = await app.api.fanTeams(ids)
    crew = (try? await c) ?? nil
  }

  private func deleteAccount() {
    deleting = true
    Task {
      do { try await app.api.deleteAccount(); await app.signOut() }
      catch { message = (text: VenzeError.from(error).message, ok: false) }
      deleting = false
    }
  }
}

/// "1,2k" like the website's compact numbers.
func compact(_ n: Int) -> String {
  if n >= 1_000_000 { return String(format: "%.1fM", Double(n) / 1_000_000) }
  if n >= 10_000 { return String(n / 1000) + "k" }
  if n >= 1000 { return String(format: "%.1fk", Double(n) / 1000) }
  return String(n)
}

/// "Tu rendimiento": points per week as a glowing line, with the change against the weeks before.
struct Performance: View {
  let per: [Int]
  let recent: Int
  let change: Int?
  var body: some View {
    Card {
      VStack(alignment: .leading, spacing: 10) {
        header
        Canvas { ctx, size in Self.draw(per, in: &ctx, size: size) }
          .frame(height: 96)
          .accessibilityLabel(t("Puntos por semana, últimas 8 semanas"))
        Text(recent > 0 ? t("Puntos por semana, últimas 8 semanas") : t("Juega y sube videos para ver tu rendimiento aquí.")).font(.caption).foregroundStyle(Theme.muted)
      }
    }
  }

  private var header: some View {
    HStack {
      Text(t("Tu rendimiento")).font(.system(size: 16, weight: .bold))
      Spacer()
      if let c = change {
        let up = c >= 0
        let label: String = (c > 0 ? "+" : "") + String(c) + "%"
        Label(label, systemImage: up ? "arrow.up" : "arrow.down").font(.system(size: 22, weight: .heavy)).foregroundStyle(up ? Theme.lime : Theme.bad)
      } else if recent > 0 {
        let label: String = "+" + String(recent) + " " + t("pts")
        Label(label, systemImage: "arrow.up").font(.system(size: 22, weight: .heavy)).foregroundStyle(Theme.lime)
      }
    }
  }

  /// The points as a glowing line with a soft fill under it and a dot per week (the last one bigger).
  private static func draw(_ per: [Int], in ctx: inout GraphicsContext, size: CGSize) {
    guard per.count > 1 else { return }
    let top: Int = max(per.max() ?? 1, 1)
    let mx = CGFloat(top)
    let pad: CGFloat = 8
    let stepX: CGFloat = (size.width - pad * 2) / CGFloat(per.count - 1)
    let spanY: CGFloat = size.height - pad * 2
    var pts: [CGPoint] = []
    for (i, v) in per.enumerated() {
      let x: CGFloat = pad + CGFloat(i) * stepX
      let y: CGFloat = size.height - pad - CGFloat(v) / mx * spanY
      pts.append(CGPoint(x: x, y: y))
    }
    var line = Path()
    line.addLines(pts)
    var area = line
    area.addLine(to: CGPoint(x: pts[pts.count - 1].x, y: size.height))
    area.addLine(to: CGPoint(x: pts[0].x, y: size.height))
    area.closeSubpath()
    let fade = Gradient(colors: [Theme.lime.opacity(0.28), Theme.lime.opacity(0)])
    ctx.fill(area, with: .linearGradient(fade, startPoint: .zero, endPoint: CGPoint(x: 0, y: size.height)))
    var glow = ctx
    glow.addFilter(.shadow(color: Theme.lime.opacity(0.8), radius: 6))
    glow.stroke(line, with: .color(Theme.lime), style: StrokeStyle(lineWidth: 2.4, lineCap: .round, lineJoin: .round))
    for (i, p) in pts.enumerated() {
      let r: CGFloat = i == pts.count - 1 ? 4.5 : 2.5
      ctx.fill(Path(ellipseIn: CGRect(x: p.x - r, y: p.y - r, width: r * 2, height: r * 2)), with: .color(Theme.lime))
    }
  }
}

/// A fan badge: the club's colours and its name ("Hincha de Alianza Lima", "Selección Perú").
struct FanBadge: View {
  let team: FanTeam
  var body: some View {
    HStack(spacing: 8) {
      let c1 = Color(web: team.color1 ?? "#B3171C"), c2 = Color(web: team.color2 ?? team.color1 ?? "#B3171C")
      HStack(spacing: 0) { c1; c2 }.frame(width: 16, height: 16).clipShape(Circle()).overlay(Circle().strokeBorder(.white.opacity(0.4)))
      Text(team.kind == "national" ? t("Selección") + " " + tr(team.name) : t("Hincha de") + " " + team.name).font(.system(size: 13, weight: .semibold))
    }
    .padding(.horizontal, 12).frame(height: 34)
    .background(GlassFill(), in: Capsule())
    .overlay(Capsule().strokeBorder(Theme.edge))
  }
}

/// Wraps its children onto new lines.
struct FlowRow: Layout {
  var spacing: CGFloat = 8
  func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
    let w = proposal.width ?? .infinity
    var x: CGFloat = 0, y: CGFloat = 0, row: CGFloat = 0
    for s in subviews { let d = s.sizeThatFits(.unspecified); if x + d.width > w, x > 0 { x = 0; y += row + spacing; row = 0 }; x += d.width + spacing; row = max(row, d.height) }
    return CGSize(width: w == .infinity ? x : w, height: y + row)
  }
  func placeSubviews(in b: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
    var x = b.minX, y = b.minY, row: CGFloat = 0
    for s in subviews { let d = s.sizeThatFits(.unspecified); if x + d.width > b.maxX, x > b.minX { x = b.minX; y += row + spacing; row = 0 }
      s.place(at: CGPoint(x: x, y: y), proposal: .unspecified); x += d.width + spacing; row = max(row, d.height) }
  }
}

/// The profile's quick actions (the website's .qa-tile); `hot` has the accent edge.
struct QuickTile: View {
  let icon: String
  let title: String
  let sub: String
  var hot = false
  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      Image(systemName: icon).font(.system(size: 20)).foregroundStyle(Theme.lime)
      Text(title).font(.system(size: 15, weight: .bold)).foregroundStyle(Theme.text)
      Text(sub).font(.caption).foregroundStyle(Theme.muted).lineLimit(2).multilineTextAlignment(.leading)
    }
    .frame(maxWidth: .infinity, minHeight: 96, alignment: .topLeading)
    .padding(14)
    .background(GlassFill(tier: hot), in: RoundedRectangle(cornerRadius: 20, style: .continuous))
    .overlay(RoundedRectangle(cornerRadius: 20, style: .continuous).strokeBorder(hot ? Theme.lime.opacity(0.7) : Theme.edge))
    .shadow(color: hot ? Theme.lime.opacity(0.35) : .clear, radius: 12)
  }
}

/// A row in a glass list: icon, title, optional line under it, chevron.
struct ListRow: View {
  let icon: String
  let title: String
  var sub: String? = nil
  var danger = false
  var body: some View {
    HStack(spacing: 14) {
      Image(systemName: icon).frame(width: 24).foregroundStyle(danger ? Theme.bad : Theme.muted)
      VStack(alignment: .leading, spacing: 2) {
        Text(title).font(.system(size: 15, weight: .bold)).foregroundStyle(danger ? Theme.bad : Theme.text)
        if let sub { Text(sub).font(.caption).foregroundStyle(Theme.muted) }
      }
      Spacer()
      Image(systemName: "chevron.right").font(.caption.weight(.bold)).foregroundStyle(Theme.muted2)
    }
    .padding(.horizontal, 16).padding(.vertical, 14)
    .contentShape(Rectangle())
  }
}

/// Estadísticas: the player card, level ruler, progress numbers, reliability and streak (the website's PlayerCard).
struct PlayerCardView: View {
  let me: Me
  let extras: ProfileExtras?
  let crew: String?
  let photo: URL?
  var body: some View {
    let st = me.stats, tier = Tier.forLevel(st.level, platinum: st.platinum)
    VStack(alignment: .leading, spacing: 14) {
      // the foil card
      ZStack(alignment: .topLeading) {
        LinearGradient(colors: [Color(hex: tier.hex).opacity(0.55), Theme.s1, Color(hex: tier.hex).opacity(0.25)], startPoint: .topLeading, endPoint: .bottomTrailing)
        LinearGradient(stops: [.init(color: .clear, location: 0.35), .init(color: .white.opacity(0.18), location: 0.5), .init(color: .clear, location: 0.65)], startPoint: .topLeading, endPoint: .bottomTrailing)
        VStack(alignment: .leading, spacing: 10) {
          HStack {
            VStack(alignment: .leading, spacing: 0) {
              Text("\(st.level)").font(Theme.display(54, italic: false)).foregroundStyle(Color(hex: tier.hex))
              Text(tier.name.uppercased()).font(.system(size: 11, weight: .heavy)).tracking(1.5)
              if let p = me.profile.position { Text(p).font(.system(size: 13, weight: .heavy)).foregroundStyle(Theme.muted) }
            }
            Spacer()
            AvatarCircle(url: photo, name: me.profile.displayName, size: 96, avatar: me.profile.avatar)
          }
          Text(me.profile.displayName.uppercased()).font(Theme.display(30)).lineLimit(1).minimumScaleFactor(0.6)
          Text(["@\(me.profile.handle)", crew].compactMap { $0 }.joined(separator: " · ")).font(.caption).foregroundStyle(Theme.muted)
          HStack {
            stat(t("Partidos"), st.games); stat(t("Ganados"), st.wins); stat(t("Puntos"), st.points)
          }
        }
        .padding(18)
      }
      .frame(height: 280)
      .clipShape(RoundedRectangle(cornerRadius: 24, style: .continuous))
      .overlay(RoundedRectangle(cornerRadius: 24, style: .continuous).strokeBorder(Color(hex: tier.hex).opacity(0.6), lineWidth: 1.5))
      .shadow(color: Color(hex: tier.hex).opacity(0.35), radius: 18)

      SectionTitle(text: t("Progreso"))
      LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 8), count: 4), spacing: 8) {
        box(st.games, t("Partidos")); box(st.wins, t("Ganados")); box(st.mvps, t("MVP")); box(extras?.goals ?? 0, t("Goles en video"))
      }
      HStack(spacing: 12) {
        Card {
          VStack(alignment: .leading, spacing: 6) {
            Text(t("Confiabilidad")).font(.caption.weight(.semibold)).foregroundStyle(Theme.muted)
            Text(st.games == 0 ? "—" : "\(st.fairPlay)%").font(.system(size: 30, weight: .heavy))
            Text(st.games == 0 ? t("Juega tu primer partido") : (st.noShows ?? 0) > 0 ? t("Faltó a \(st.noShows ?? 0)") : t("Nunca faltó")).font(.caption).foregroundStyle(Theme.muted)
          }
        }
        Card {
          VStack(alignment: .leading, spacing: 6) {
            Text(t("Racha")).font(.caption.weight(.semibold)).foregroundStyle(Theme.muted)
            Text(extras?.streak.map { "\($0.n)" } ?? "—").font(.system(size: 30, weight: .heavy))
            Text(extras?.streak.map { $0.kind == "W" ? t("ganados seguidos") : $0.kind == "D" ? t("empates seguidos") : t("perdidos seguidos") } ?? t("Sin resultados aún"))
              .font(.caption).foregroundStyle(Theme.muted)
            if let f = extras?.form, !f.isEmpty {
              HStack(spacing: 4) { ForEach(Array(f.prefix(8).enumerated()), id: \.offset) { _, r in Circle().fill(r == "W" ? Theme.good : r == "L" ? Theme.bad : Theme.muted2).frame(width: 8, height: 8) } }
            }
          }
        }
      }
    }
  }
  private func stat(_ l: String, _ v: Int) -> some View {
    VStack(alignment: .leading, spacing: 0) { Text(compact(v)).font(.system(size: 20, weight: .heavy)); Text(l).font(.caption2).foregroundStyle(Theme.muted) }.frame(maxWidth: .infinity, alignment: .leading)
  }
  private func box(_ v: Int, _ l: String) -> some View {
    VStack(spacing: 4) { Text("\(v)").font(.system(size: 22, weight: .heavy)); Text(l).font(.system(size: 10.5, weight: .semibold)).foregroundStyle(Theme.muted).multilineTextAlignment(.center).lineLimit(2) }
      .frame(maxWidth: .infinity, minHeight: 76).background(GlassFill(), in: RoundedRectangle(cornerRadius: 16)).overlay(RoundedRectangle(cornerRadius: 16).strokeBorder(Theme.edge))
  }
}

/// Revisar retos: goal videos waiting for verified players; with three approvals it's awarded.
struct ReviewScreen: View {
  @Environment(AppModel.self) private var app
  @State private var queue: [GoalSubmission] = []
  @State private var loading = true
  @State private var message: (text: String, ok: Bool)?
  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 14) {
        Text(t("Aprueba solo si es una sola toma, con el cuerpo entero en cuadro, y el reto está bien hecho. Con tres aprobaciones se otorga.")).font(.subheadline).foregroundStyle(Theme.muted)
        if let m = message { Notice(text: m.text, ok: m.ok) }
        if loading { ProgressView().tint(Theme.lime).frame(maxWidth: .infinity) }
        else if queue.isEmpty { Card { Text(t("Nada que revisar por ahora.")).foregroundStyle(Theme.muted) } }
        ForEach(queue) { s in
          Card(padding: 0) {
            VStack(alignment: .leading, spacing: 0) {
              if let u = s.video { VideoPlayer(player: AVPlayer(url: u)).frame(height: 420) }
              VStack(alignment: .leading, spacing: 8) {
                Text(tr(s.title)).font(.system(size: 16, weight: .bold))
                if let d = s.details { Text(tr(d)).font(.caption).foregroundStyle(Theme.muted) }
                HStack(spacing: 12) {
                  Button(t("Aprobar")) { review(s, true) }.buttonStyle(PrimaryButton())
                  Button(t("Rechazar")) { review(s, false) }.buttonStyle(SecondaryButton())
                }
              }
              .padding(16)
            }
          }
          .clipShape(RoundedRectangle(cornerRadius: 22, style: .continuous))
        }
      }
      .padding(16)
    }
    .venzeScreen()
    .navigationTitle(t("REVISAR")).navigationBarTitleDisplayMode(.inline)
    .task { await load() }
  }
  private func review(_ s: GoalSubmission, _ approve: Bool) {
    Task {
      do { let m = try await app.api.reviewGoal(s.id, approve: approve); message = (text: m ?? t("Listo."), ok: true); Haptic.success(); queue.removeAll { $0.id == s.id } }
      catch { message = (text: VenzeError.from(error).message, ok: false); Haptic.error() }
    }
  }
  private func load() async { queue = (try? await app.api.reviewQueue()) ?? []; loading = false }
}

/// The Venze store opens in Safari's in-app browser, like the website shows it inside the app.
struct StoreLink: Identifiable { let url: URL; var id: String { url.absoluteString } }
struct StoreView: UIViewControllerRepresentable {
  let url: URL
  func makeUIViewController(context: Context) -> SFSafariViewController {
    let c = SFSafariViewController(url: url)
    c.preferredControlTintColor = UIColor(Theme.lime)
    c.preferredBarTintColor = UIColor(Theme.bg)
    return c
  }
  func updateUIViewController(_ c: SFSafariViewController, context: Context) {}
}
