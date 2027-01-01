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
          HStack {
            Text(t("FEED")).font(Theme.display(26)).shadow(radius: 6)
            Spacer()
            Button { newPost = true } label: {
              Image(systemName: "plus").font(.system(size: 17, weight: .bold)).foregroundStyle(Theme.onLime)
                .frame(width: 38, height: 38).background(Theme.lime, in: Circle())
            }
            .accessibilityLabel(t("Subir un video"))
          }
          .padding(.horizontal, 18).padding(.top, 6)
          Spacer()
        }
      }
    }
    .task { if posts.isEmpty { await load() } }
    .onChange(of: active) { _, id in
      Haptic.tap()
      if let id { Task { await app.api.view(id) } }
    }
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

  private var empty: some View {
    VStack(spacing: 12) {
      Image(systemName: "play.rectangle").font(.system(size: 42)).foregroundStyle(Theme.muted)
      Text(error.map(tr) ?? t("Todavía no hay videos. Sube tu primer gol.")).foregroundStyle(Theme.muted).multilineTextAlignment(.center)
      Button(t("Reintentar")) { Task { await load() } }.buttonStyle(SecondaryButton()).frame(width: 180)
    }
    .padding(32)
  }

  private func load() async {
    guard let me = app.me else { return }
    loading = true
    do {
      posts = try await app.api.feed(me: me.id)
      active = posts.first?.id
      error = nil
    } catch { self.error = VenzeError.from(error).message }
    loading = false
  }

  private func more() async {
    guard let me = app.me, let last = posts.last, !loading else { return }
    loading = true
    if let next = try? await app.api.feed(me: me.id, before: last.createdAt) {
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
