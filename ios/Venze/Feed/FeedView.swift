import SwiftUI
import AVKit
import VenzeKit

/// The feed: one post per screen, swipe up for the next. The post on screen plays by itself (muted until you tap the
/// sound button); the others stay paused.
struct FeedView: View {
  @Environment(AppModel.self) private var app
  @State private var posts: [FeedPost] = []
  @State private var active: UUID?
  @State private var sound = false
  @State private var loading = true
  @State private var error: String?
  @State private var comments: FeedPost?
  @State private var newPost = false
  @State private var player: PlayerLink?
  @State private var tab = FeedTab.forYou
  @State private var firstGame = false
  @State private var invites = 0
  @State private var searching = false
  @State private var hasCrew = false
  /// "Ahora no" on the first-1v1 invitation lasts until the app is closed, like the website's session.
  @SceneStorage("venze.firstGameLater") private var later = false
  struct PlayerLink: Identifiable { let handle: String; var id: String { handle } }

  var body: some View {
    GeometryReader { geo in
      ZStack {
        Color.black.ignoresSafeArea()
        if loading && posts.isEmpty {
          ProgressView().tint(Theme.lime)
        } else if posts.isEmpty {
          empty
        } else {
          ScrollView(.vertical) {
            LazyVStack(spacing: 0) {
              ForEach($posts) { $post in
                PostView(post: $post, active: active == post.id, sound: $sound,
                         onComments: { comments = post }, onAuthor: { player = PlayerLink(handle: $0) })
                  .frame(width: geo.size.width, height: geo.size.height)
                  .id(post.id)
                  .onAppear { if post.id == posts.last?.id { Task { await more() } } }
              }
            }
            .scrollTargetLayout()
          }
          .scrollTargetBehavior(.paging)
          .scrollPosition(id: $active)
          .scrollIndicators(.hidden)
          .ignoresSafeArea(edges: .top)
          .refreshable { await load() }
        }
        VStack {
          // the website's feed tabs
          HStack(spacing: 10) {
            // the tabs keep their full names and slide sideways when a language makes them longer
            ScrollView(.horizontal, showsIndicators: false) {
              HStack(spacing: 14) {
                ForEach([(FeedTab.forYou, t("Para ti")), (.following, t("Siguiendo")), (.trending, t("Tendencias")), (.team, t("Equipo"))], id: \.0) { item in
                  let on = tab == item.0
                  Button { tab = item.0; Haptic.tap() } label: {
                    VStack(spacing: 4) {
                      Text(item.1).font(.system(size: 15, weight: on ? .heavy : .semibold)).foregroundStyle(on ? .white : .white.opacity(0.65))
                        .lineLimit(1).fixedSize()
                      Capsule().fill(on ? Theme.lime : .clear).frame(width: 22, height: 3)
                    }
                  }
                  .buttonStyle(.plain)
                  .accessibilityAddTraits(on ? .isSelected : [])
                }
              }
              .padding(.vertical, 2)
            }
            Button { searching = true } label: { Image(systemName: "magnifyingglass") }.buttonStyle(IconButton(size: 38)).accessibilityLabel(t("Buscar jugadores"))
            Button { newPost = true } label: {
              Image(systemName: "plus").font(.system(size: 17, weight: .bold)).foregroundStyle(Theme.onLime)
                .frame(width: 38, height: 38).background(Theme.lime, in: Circle()).shadow(color: Theme.lime.opacity(0.6), radius: 8)
            }
            .accessibilityLabel(t("Subir un video"))
          }
          .shadow(color: .black.opacity(0.6), radius: 6)
          .padding(.horizontal, 16).padding(.top, 6)
          Spacer()
        }
        if firstGame && !later { FirstGamePrompt(invites: invites, create: { later = true; app.tab = .organize }, notNow: { withAnimation(.snappy) { later = true } }) }
      }
    }
    .task {
      if posts.isEmpty { await load() }
      if let me = app.me {
        firstGame = await app.api.organizedCount(me.id) == 0
        if firstGame { invites = await app.api.myInvites() }
        hasCrew = ((try? await app.api.myCrew(me.id)) ?? nil) != nil
      }
    }
    .onChange(of: tab) { Task { posts = []; await load() } }
    .onChange(of: active) { _, id in
      Haptic.tap()
      if let id, posts.first(where: { $0.id == id })?.isTeam != true { Task { await app.api.view(id) } }
    }
    .sheet(isPresented: $searching) { NavigationStack { FriendsScreen().venzeScreen().navigationTitle(t("Buscar jugadores")).navigationBarTitleDisplayMode(.inline)
      .toolbar { ToolbarItem(placement: .cancellationAction) { Button(t("Cerrar")) { searching = false } } } } }
    .sheet(item: $comments) { post in
      CommentsSheet(post: post, onCount: { n in if let i = posts.firstIndex(where: { $0.id == post.id }) { posts[i].comments = n } })
        .presentationDetents([.medium, .large])
    }
    .sheet(isPresented: $newPost) { NewPostView(done: { Task { await load() } }) }
    .sheet(item: $player) { p in
      NavigationStack {
        PlayerView(handle: p.handle)
          .toolbar { ToolbarItem(placement: .cancellationAction) { Button(t("Cerrar")) { player = nil } } }
      }
    }
  }

  private var emptyText: String {
    switch tab {
    case .following: t("Sigue a jugadores para ver sus videos aquí.")
    case .trending: t("Aún no hay videos en tendencia esta semana.")
    case .team: hasCrew ? t("Tu equipo aún no sube videos.") : t("Únete a un equipo para ver sus videos.")
    default: t("Todavía no hay videos. Sube tu primer gol.")
    }
  }

  private var empty: some View {
    VStack(spacing: 12) {
      Image(systemName: "play.rectangle").font(.system(size: 42)).foregroundStyle(Theme.muted)
      Text(error.map(tr) ?? emptyText).foregroundStyle(Theme.muted).multilineTextAlignment(.center)
      Button(t("Subir un video")) { newPost = true }.buttonStyle(PrimaryButton()).frame(width: 220)
      if error != nil { Button(t("Reintentar")) { Task { await load() } }.buttonStyle(SecondaryButton()).frame(width: 180) }
    }
    .padding(32)
  }

  private func load() async {
    guard let me = app.me else { return }
    loading = true
    do {
      posts = try await app.api.feed(tab: tab, me: me)
      active = posts.first?.id
      error = nil
    } catch { self.error = VenzeError.from(error).message }
    loading = false
  }

  private func more() async {
    guard let me = app.me, let last = posts.last, !loading else { return }
    loading = true
    if let next = try? await app.api.feed(tab: tab, me: me, before: posts.last(where: { !$0.isTeam })?.createdAt ?? last.createdAt) {
      let have = Set(posts.map(\.id))
      posts += next.filter { !have.contains($0.id) }
    }
    loading = false
  }
}

/// One post, full screen.
struct PostView: View {
  @Binding var post: FeedPost
  let active: Bool
  @Binding var sound: Bool
  var onComments: () -> Void
  var onAuthor: ((String) -> Void)?
  @Environment(AppModel.self) private var app
  @State private var burst = 0

  var body: some View {
    ZStack(alignment: .bottom) {
      media
        .onTapGesture(count: 2) { like(force: true) }
      LinearGradient(colors: [.clear, .black.opacity(0.75)], startPoint: .center, endPoint: .bottom)
        .allowsHitTesting(false)
      HStack(alignment: .bottom, spacing: 12) {
        meta
        Spacer(minLength: 0)
        rail
      }
      .padding(.horizontal, 16)
      .padding(.bottom, 18)
      if burst > 0 {
        Image(systemName: "heart.fill").font(.system(size: 96)).foregroundStyle(Theme.lime)
          .shadow(color: Theme.lime.opacity(0.6), radius: 24)
          .frame(maxHeight: .infinity)
          .transition(.scale(scale: 0.3).combined(with: .opacity))
          .id(burst)
      }
    }
    .clipped()
  }

  @ViewBuilder private var media: some View {
    switch post.kind {
    case .video:
      if let url = post.mediaURL { LoopingVideo(url: url, playing: active, muted: !sound) } else { Color.black }
    case .image:
      AsyncImage(url: post.mediaURL) { phase in
        switch phase {
        case .success(let img): img.resizable().scaledToFit()
        case .failure: Image(systemName: "photo").font(.largeTitle).foregroundStyle(Theme.muted)
        default: ProgressView().tint(Theme.lime)
        }
      }
      .frame(maxWidth: .infinity, maxHeight: .infinity)
      .background(.black)
    default:
      if let id = post.embedId {
        if active { EmbedPlayer(kind: post.kind, id: id, sound: sound) }
        else { EmbedPoster(kind: post.kind, id: id) }
      }
    }
  }

  private var meta: some View {
    VStack(alignment: .leading, spacing: 8) {
      HStack(spacing: 8) {
        if post.isEmbed {
          Text(post.embedAuthor ?? site).font(.headline)
          Pill(text: site)
        } else {
          Button { onAuthor?(post.author.handle) } label: {
            HStack(spacing: 8) {
              AvatarCircle(url: nil, name: post.author.displayName, size: 34, avatar: post.author.avatar)
              Text("@\(post.author.handle)").font(.headline)
            }
          }
          .buttonStyle(.plain)
          if post.isGoal { Pill(text: t("⚽ Gol"), accent: true) }
        }
      }
      if let c = post.caption, !c.isEmpty {
        Text(c).font(.subheadline).lineLimit(3)
      }
      if let court = post.courtName {
        Label(court, systemImage: "mappin.and.ellipse").font(.caption.weight(.semibold)).foregroundStyle(Theme.muted)
      }
    }
    .shadow(color: .black.opacity(0.5), radius: 4)
  }

  private var site: String {
    ["tiktok": "TikTok", "youtube": "YouTube", "instagram": t("Instagram"), "facebook": t("Facebook")][post.kind.rawValue] ?? t("Video")
  }

  private var rail: some View {
    VStack(spacing: 22) {
      if !post.isEmbed {
        railButton(post.liked ? "heart.fill" : "heart", "\(compact(post.likes))", tint: post.liked ? Theme.lime : .white) { like() }
        railButton("bubble.right.fill", "\(compact(post.comments))") { onComments() }
      }
      ShareLink(item: post.shareURL) {
        VStack(spacing: 4) {
          Image(systemName: "arrowshape.turn.up.right.fill").font(.system(size: 26))
          Text(t("Compartir")).font(.caption2.weight(.semibold))
        }
      }
      .foregroundStyle(.white)
      if post.kind == .video || post.kind == .youtube || post.kind == .tiktok {
        railButton(sound ? "speaker.wave.2.fill" : "speaker.slash.fill", sound ? t("Sonido") : t("Silencio")) { sound.toggle(); Haptic.tap() }
      }
    }
    .shadow(color: .black.opacity(0.5), radius: 4)
  }

  private func railButton(_ icon: String, _ label: String, tint: Color = .white, action: @escaping () -> Void) -> some View {
    Button(action: action) {
      VStack(spacing: 4) {
        Image(systemName: icon).font(.system(size: 28)).foregroundStyle(tint)
          .symbolEffect(.bounce, value: tint == Theme.lime)
        Text(label).font(.caption2.weight(.semibold)).foregroundStyle(.white)
      }
    }
  }

  private func like(force: Bool = false) {
    guard !post.isEmbed, let me = app.me else { return }
    if force { withAnimation(.spring(response: 0.35, dampingFraction: 0.55)) { burst += 1 }
      DispatchQueue.main.asyncAfter(deadline: .now() + 0.7) { withAnimation { burst = 0 } } }
    let on = force ? true : !post.liked
    if on == post.liked { Haptic.pop(); return }
    post.liked = on; post.likes += on ? 1 : -1
    Haptic.pop()
    Task {
      do { try await app.api.setLike(post.id, me: me.id, on: on) }
      catch { post.liked = !on; post.likes += on ? -1 : 1 }
    }
  }

  private func compact(_ n: Int) -> String {
    n >= 1_000_000 ? String(format: "%.1fM", Double(n) / 1e6) : n >= 1000 ? String(format: "%.1fk", Double(n) / 1e3) : "\(n)"
  }
}

/// An uploaded clip that loops; plays only while it's the post on screen.
struct LoopingVideo: UIViewRepresentable {
  let url: URL
  let playing: Bool
  let muted: Bool

  func makeUIView(context: Context) -> PlayerView {
    let player = AVQueuePlayer()
    context.coordinator.looper = AVPlayerLooper(player: player, templateItem: AVPlayerItem(url: url))
    let view = PlayerView()
    view.player = player
    return view
  }

  func updateUIView(_ view: PlayerView, context: Context) {
    view.player?.isMuted = muted
    if playing { view.player?.play() } else { view.player?.pause() }
  }

  static func dismantleUIView(_ view: PlayerView, coordinator: Coordinator) {
    view.player?.pause()
    view.player = nil
  }

  func makeCoordinator() -> Coordinator { Coordinator() }
  final class Coordinator { var looper: AVPlayerLooper? }

  final class PlayerView: UIView {
    override class var layerClass: AnyClass { AVPlayerLayer.self }
    var player: AVPlayer? {
      get { (layer as? AVPlayerLayer)?.player }
      set { (layer as? AVPlayerLayer)?.player = newValue; (layer as? AVPlayerLayer)?.videoGravity = .resizeAspect }
    }
  }
}

/// Until a new player organizes a game, the feed opens on this: start with a 1v1 (the website's FirstGamePrompt).
struct FirstGamePrompt: View {
  let invites: Int
  var create: () -> Void
  var notNow: () -> Void
  var body: some View {
    ZStack {
      Color.black.opacity(0.55).ignoresSafeArea().onTapGesture(perform: notNow)
      VStack(alignment: .leading, spacing: 12) {
        HStack(alignment: .top) {
          VStack(alignment: .leading, spacing: 10) {
            Pill(text: t("Tu primer reto"), accent: true)
            Text(t("Arma tu primer 1v1").uppercased()).font(Theme.display(44)).fixedSize(horizontal: false, vertical: true)
          }
          Spacer(minLength: 0)
          Image("Trophy").resizable().scaledToFit().frame(width: 96).shadow(color: .black.opacity(0.6), radius: 10, y: 10)
        }
        Text(t("Elige la cancha y la hora, y reta a alguien. Así empiezas a sumar.")).font(.system(size: 15)).foregroundStyle(.white.opacity(0.85))
        HStack(spacing: 14) {
          Text(ProfileExtras.promoAmount).font(Theme.display(46)).foregroundStyle(Theme.lime)
          VStack(alignment: .leading, spacing: 6) {
            Text(t("Gana \(ProfileExtras.promoAmount): juega tu 1v1 e invita a \(ProfileExtras.promoInvites) amigos que verifiquen su número.")).font(.system(size: 13))
            Text(t("Llevas \(min(invites, ProfileExtras.promoInvites)) de \(ProfileExtras.promoInvites).")).font(.caption).foregroundStyle(Theme.muted)
          }
        }
        .padding(14)
        .background(GlassFill(tier: true), in: RoundedRectangle(cornerRadius: 18, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).strokeBorder(Theme.lime.opacity(0.4)))
        Button(action: create) { Text(t("Crear mi 1v1")) }.buttonStyle(PrimaryButton(arrow: true)).padding(.top, 4)
        Button(t("Ahora no"), action: notNow).font(.system(size: 14, weight: .bold)).foregroundStyle(Theme.muted).frame(maxWidth: .infinity)
        Label(t("El equipo de Venze revisa cada premio y te contacta para pagarte."), systemImage: "lock").font(.caption).foregroundStyle(Theme.muted2).frame(maxWidth: .infinity)
      }
      .padding(22)
      .background(GlassFill(), in: RoundedRectangle(cornerRadius: 28, style: .continuous))
      .overlay(RoundedRectangle(cornerRadius: 28, style: .continuous).strokeBorder(Theme.lime.opacity(0.45)))
      .shadow(color: Theme.lime.opacity(0.3), radius: 24)
      .padding(16)
    }
    .transition(.opacity.combined(with: .move(edge: .bottom)))
    .accessibilityAddTraits(.isModal)
  }
}
