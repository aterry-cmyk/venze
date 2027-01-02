import SwiftUI
import PhotosUI
import AVFoundation
import UniformTypeIdentifiers
import VenzeKit

/// Comments on a post: read, write (checked by the moderator), delete your own, report the post.
struct CommentsSheet: View {
  let post: FeedPost
  var onCount: (Int) -> Void = { _ in }
  @Environment(AppModel.self) private var app
  @Environment(\.dismiss) private var dismiss
  @State private var comments: [Comment] = []
  @State private var text = ""
  @State private var sending = false
  @State private var error: String?
  @State private var loading = true
  @State private var reporting = false
  @FocusState private var typing: Bool

  var body: some View {
    NavigationStack {
      VStack(spacing: 0) {
        List {
          if loading { ProgressView().tint(Theme.lime).frame(maxWidth: .infinity).listRowBackground(Color.clear) }
          else if comments.isEmpty { Text(t("Sé el primero en comentar.")).foregroundStyle(Theme.muted).listRowBackground(Color.clear) }
          ForEach(comments) { c in
            HStack(alignment: .top, spacing: 10) {
              AvatarCircle(url: nil, name: c.profiles?.displayName ?? "?", size: 32, avatar: c.profiles?.avatar)
              VStack(alignment: .leading, spacing: 3) {
                HStack(spacing: 6) {
                  Text("@\(c.profiles?.handle ?? "")").font(.subheadline.weight(.semibold))
                  Text(c.createdAt, style: .relative).font(.caption2).foregroundStyle(Theme.muted)
                }
                Text(c.body).font(.subheadline)
              }
            }
            .listRowBackground(Color.clear)
            .swipeActions {
              if c.userId == app.me?.id { Button(t("Borrar"), role: .destructive) { remove(c) } }
            }
          }
        }
        .listStyle(.plain)
        if let e = error { Notice(text: e).padding(.horizontal, 16).padding(.top, 6) }
        HStack(spacing: 10) {
          TextField("", text: $text, prompt: Text(t("Escribe un comentario")).foregroundStyle(Theme.muted2), axis: .vertical)
            .lineLimit(1...4).focused($typing)
            .padding(.horizontal, 14).padding(.vertical, 10)
            .background(Theme.s2, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
          Button(action: send) {
            if sending { ProgressView().tint(Theme.onLime) } else { Image(systemName: "arrow.up").font(.headline) }
          }
          .foregroundStyle(Theme.onLime).frame(width: 40, height: 40).background(Theme.lime, in: Circle())
          .disabled(sending || text.trimmingCharacters(in: .whitespaces).isEmpty)
        }
        .padding(12)
      }
      .venzeScreen()
      .navigationTitle(t("Comentarios")).navigationBarTitleDisplayMode(.inline)
      .toolbar {
        ToolbarItem(placement: .cancellationAction) { Button(t("Cerrar")) { dismiss() } }
        ToolbarItem(placement: .primaryAction) {
          Menu { Button(t("Reportar esta publicación"), systemImage: "flag") { reporting = true } } label: { Image(systemName: "ellipsis.circle") }
        }
      }
      .confirmationDialog(t("¿Por qué la reportas?"), isPresented: $reporting, titleVisibility: .visible) {
        // the reason is saved in Spanish for the Venze team; only the button is translated
        ForEach(["Contenido ofensivo", "Violencia", "Spam", "No es fútbol", "Otra razón"], id: \.self) { r in // i18n: keep
          Button(tr(r)) { Task { try? await app.api.report(post: post.id, reason: r); error = nil; Haptic.success() } }
        }
      }
    }
    .task { await load() }
  }

  private func load() async {
    comments = (try? await app.api.comments(on: post.id)) ?? []
    loading = false
    onCount(comments.count)
  }

  private func send() {
    let body = text
    sending = true; error = nil
    Task {
      do { try await app.api.addComment(on: post.id, body: body); text = ""; Haptic.success(); await load() }
      catch { self.error = VenzeError.from(error).message; Haptic.error() }
      sending = false
    }
  }

  private func remove(_ c: Comment) {
    Task {
      do { try await app.api.deleteComment(c.id); await load() }
      catch { self.error = VenzeError.from(error).message }
    }
  }
}

/// Upload a clip or photo: choose it, write a caption, tag it as your goal (from a game you checked in to) or a court,
/// choose who sees it. The caption and picture are checked on Venze's server before anyone sees them.
struct NewPostView: View {
  var done: () -> Void
  /// Opened from "Subir un gol": starts with the goal option on.
  var startAsGoal = false
  @Environment(AppModel.self) private var app
  @Environment(\.dismiss) private var dismiss
  @State private var item: PhotosPickerItem?
  @State private var media: Picked?
  @State private var caption = ""
  @State private var goal = false
  @State private var games: [PlayedGame] = []
  @State private var game: UUID?
  @State private var court: (id: UUID, name: String)?
  @State private var pickingCourt = false
  @State private var crewOnly = false
  @State private var busy = false
  @State private var step = ""
  @State private var message: (text: String, ok: Bool)?

  struct Picked { let data: Data; let video: Bool; let ext: String; let type: String; let preview: UIImage?; let file: URL? }

  var body: some View {
    NavigationStack {
      Form {
        Section {
          PhotosPicker(selection: $item, matching: .any(of: [.videos, .images])) {
            ZStack {
              if let p = media?.preview { Image(uiImage: p).resizable().scaledToFill() }
              else { Label(t("Elige un video o foto"), systemImage: "plus.viewfinder").font(.headline).foregroundStyle(Theme.lime) }
              if media?.video == true { Image(systemName: "play.circle.fill").font(.system(size: 44)).foregroundStyle(.white.opacity(0.9)) }
            }
            .frame(maxWidth: .infinity).frame(height: 240).clipped()
            .background(Theme.s2, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
          }
          .listRowInsets(EdgeInsets()).listRowBackground(Color.clear)
        }
        Section {
          TextField(t("Escribe algo (opcional)"), text: $caption, axis: .vertical).lineLimit(2...4)
        }
        Section {
          Toggle(t("Es un gol mío"), isOn: $goal).disabled(games.isEmpty)
          if goal {
            Picker(t("Partido"), selection: $game) {
              ForEach(games) { Text($0.label).tag(Optional($0.id)) }
            }
          } else {
            Button { pickingCourt = true } label: {
              HStack { Text(t("Cancha")); Spacer(); Text(court?.name ?? t("Ninguna")).foregroundStyle(Theme.muted) }
            }
            .foregroundStyle(Theme.text)
          }
        } footer: {
          Text(games.isEmpty ? t("Para que un gol cuente en tu perfil, tiene que ser de un partido donde hiciste check-in.") : t("Un gol necesita video y el partido donde lo hiciste."))
        }
        Section {
          Toggle(t("Solo mi equipo"), isOn: $crewOnly).disabled(app.me?.profile.isMinor == true)
        } footer: {
          Text(app.me?.profile.isMinor == true ? t("Tu cuenta es protegida: lo ven solo tus compañeros de equipo.") : t("Si lo activas, solo lo ven tus compañeros de equipo."))
        }
        Section {
          if let m = message { Notice(text: m.text, ok: m.ok) }
          Button(action: publish) { Text(busy ? step : t("Publicar")) }
            .buttonStyle(PrimaryButton(busy: busy)).disabled(busy || media == nil)
            .listRowBackground(Color.clear).listRowInsets(EdgeInsets())
        }
      }
      .venzeScreen()
      .navigationTitle(t("Subir")).navigationBarTitleDisplayMode(.inline)
      .toolbar { ToolbarItem(placement: .cancellationAction) { Button(t("Cerrar")) { dismiss() } } }
      .sheet(isPresented: $pickingCourt) { CourtPicker { id, name in court = (id, name) } }
      .onChange(of: item) { Task { await load() } }
      .task {
        if let me = app.me {
          games = (try? await app.api.playedGames(me.id, region: me.region)) ?? []
          game = games.first?.id
          crewOnly = me.profile.isMinor
          if startAsGoal && !games.isEmpty { goal = true }
        }
      }
    }
  }

  private func load() async {
    guard let item else { return }
    message = nil
    let video = item.supportedContentTypes.contains { $0.conforms(to: .movie) }
    if video {
      guard let movie = try? await item.loadTransferable(type: Movie.self) else { message = (t("No pudimos abrir ese video."), false); return }
      guard let data = try? Data(contentsOf: movie.url) else { message = (t("No pudimos abrir ese video."), false); return }
      let ext = movie.url.pathExtension.lowercased() == "mp4" ? "mp4" : "mov"
      media = Picked(data: data, video: true, ext: ext, type: ext == "mp4" ? "video/mp4" : "video/quicktime", preview: await Frames.still(movie.url), file: movie.url)
    } else {
      guard let data = try? await item.loadTransferable(type: Data.self), let img = UIImage(data: data),
            let jpeg = img.resized(maxSide: 2048).jpegData(compressionQuality: 0.85) else { message = (t("No pudimos abrir esa foto."), false); return }
      media = Picked(data: jpeg, video: false, ext: "jpg", type: "image/jpeg", preview: img, file: nil)
    }
  }

  private func publish() {
    guard let m = media else { return }
    if goal && (!m.video || game == nil) { message = (t("Un gol necesita video y el partido donde lo hiciste."), false); Haptic.error(); return }
    busy = true; message = nil
    Task {
      do {
        step = t("Subiendo…")
        let path = try await app.api.upload(m.data, folder: "posts", ext: m.ext, contentType: m.type)
        var p = NewPost(mediaPath: path, kind: m.video ? "video" : "image")
        p.caption = caption
        p.isGoal = goal
        if goal, let g = games.first(where: { $0.id == game }) { p.gameId = g.id.uuidString.lowercased(); p.courtId = g.courtId.uuidString.lowercased() }
        else { p.courtId = court?.id.uuidString.lowercased() }
        p.crewOnly = crewOnly
        if let f = m.file { step = t("Revisando…"); p.frames = await Frames.dataURLs(f) }
        step = t("Publicando…")
        switch try await app.api.publish(p) {
        case .published: Haptic.success(); done(); dismiss()
        case .held(let why): message = (why, true); Haptic.success(); media = nil
        }
      } catch { message = (VenzeError.from(error).message, false); Haptic.error() }
      busy = false
    }
  }
}

/// A video picked from the library, copied somewhere the app can read it.
struct Movie: Transferable {
  let url: URL
  static var transferRepresentation: some TransferRepresentation {
    FileRepresentation(contentType: .movie) { SentTransferredFile($0.url) } importing: { received in
      let copy = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString).appendingPathExtension(received.file.pathExtension)
      try FileManager.default.copyItem(at: received.file, to: copy)
      return Movie(url: copy)
    }
  }
}

/// Frames from a video: a still for the preview, and three small JPEGs for the moderator (like the website's).
enum Frames {
  static func still(_ url: URL) async -> UIImage? {
    let gen = AVAssetImageGenerator(asset: AVURLAsset(url: url))
    gen.appliesPreferredTrackTransform = true
    guard let cg = try? await gen.image(at: CMTime(seconds: 0.5, preferredTimescale: 600)).image else { return nil }
    return UIImage(cgImage: cg)
  }

  static func dataURLs(_ url: URL, count: Int = 3, width: CGFloat = 512) async -> [String] {
    let asset = AVURLAsset(url: url)
    guard let duration = try? await asset.load(.duration).seconds, duration > 0 else { return [] }
    let gen = AVAssetImageGenerator(asset: asset)
    gen.appliesPreferredTrackTransform = true
    gen.maximumSize = CGSize(width: width, height: width * 2)
    var out: [String] = []
    for i in 0..<count {
      let tt = CMTime(seconds: min(duration - 0.05, duration * (Double(i) + 0.5) / Double(count)), preferredTimescale: 600)
      if let cg = try? await gen.image(at: tt).image, let jpeg = UIImage(cgImage: cg).jpegData(compressionQuality: 0.7) {
        out.append("data:image/jpeg;base64," + jpeg.base64EncodedString())
      }
    }
    return out
  }
}

extension UIImage {
  func resized(maxSide: CGFloat) -> UIImage {
    let scale = min(1, maxSide / max(size.width, size.height))
    if scale >= 1 { return self }
    let s = CGSize(width: size.width * scale, height: size.height * scale)
    return UIGraphicsImageRenderer(size: s).image { _ in draw(in: CGRect(origin: .zero, size: s)) }
  }
}

/// A player's page: photo, numbers, club, their clips; follow, report or block.
struct PlayerView: View {
  let handle: String
  @Environment(AppModel.self) private var app
  @State private var page: PlayerPage?
  @State private var avatar: URL?
  @State private var error: String?
  @State private var confirmBlock = false
  @State private var reporting = false
  @State private var opened: FeedPost?

  var body: some View {
    ScrollView {
      if let p = page {
        VStack(alignment: .leading, spacing: 16) {
          HStack(spacing: 16) {
            AvatarCircle(url: avatar, name: p.profile.displayName, size: 84, avatar: p.profile.avatar)
            VStack(alignment: .leading, spacing: 4) {
              Text(p.profile.displayName).font(Theme.display(28))
              Text("@\(p.profile.handle)").foregroundStyle(Theme.muted)
              Text([p.profile.area, p.favClub].compactMap { $0 }.joined(separator: " · ")).font(.caption).foregroundStyle(Theme.muted)
            }
          }
          if let bio = p.profile.bio, !bio.isEmpty { Text(bio).font(.subheadline) }
          HStack(spacing: 24) {
            count(p.followers, t("Seguidores")); count(p.following, t("Siguiendo")); count(p.stats.level, t("Nivel")); count(p.stats.games, t("Partidos"))
          }
          if p.profile.id != app.me?.id {
            Button(action: toggleFollow) { Text(p.iFollow ? t("Siguiendo") : t("Seguir")) }
              .buttonStyle(p.iFollow ? AnyButtonStyle(SecondaryButton()) : AnyButtonStyle(PrimaryButton()))
          }
          if let e = error { Notice(text: e) }
          TrophyCabinet(uid: p.profile.id, stats: p.stats)
          SectionTitle(text: t("Videos · \(p.posts.count)"))
          LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 4), count: 3), spacing: 4) {
            ForEach(p.posts) { post in
              Button { opened = post } label: { PostThumb(post: post) }.buttonStyle(.plain)
            }
          }
        }
        .padding(16)
      } else {
        ProgressView().tint(Theme.lime).padding(.top, 80)
      }
    }
    .venzeScreen()
    .navigationTitle("@\(handle)").navigationBarTitleDisplayMode(.inline)
    .toolbar {
      if let p = page, p.profile.id != app.me?.id {
        Menu {
          Button(t("Reportar"), systemImage: "flag") { reporting = true }
          Button(t("Bloquear"), systemImage: "hand.raised", role: .destructive) { confirmBlock = true }
        } label: { Image(systemName: "ellipsis.circle") }
      }
    }
    .confirmationDialog(t("¿Bloquear a @\(handle)?"), isPresented: $confirmBlock, titleVisibility: .visible) {
      Button(t("Bloquear"), role: .destructive) { Task { if let id = page?.profile.id { try? await app.api.block(id); error = t("Bloqueado. Ya no verán sus videos ni partidos.") } } }
    } message: { Text(t("Ya no verás sus videos ni partidos.")) }
    .confirmationDialog(t("¿Por qué lo reportas?"), isPresented: $reporting, titleVisibility: .visible) {
      ForEach(["Nombre o foto ofensivos", "Acoso", "Suplantación", "Otra razón"], id: \.self) { r in // i18n: keep
        Button(tr(r)) { Task { if let id = page?.profile.id { try? await app.api.report(user: id, reason: r); Haptic.success() } } }
      }
    }
    .fullScreenCover(item: $opened) { post in SinglePost(post: post) }
    .task { await load() }
  }

  private func count(_ n: Int, _ label: String) -> some View {
    VStack(spacing: 2) {
      Text("\(n)").font(Theme.display(22, italic: false))
      Text(label).font(.caption2).foregroundStyle(Theme.muted)
    }
  }

  private func load() async {
    do {
      page = try await app.api.player(handle: handle)
      if let path = page?.profile.avatarPath { avatar = await app.api.signedURL(path) }
    } catch { self.error = VenzeError.from(error).message }
  }

  private func toggleFollow() {
    guard var p = page else { return }
    let on = !p.iFollow
    p.iFollow = on; page = p
    Haptic.pop()
    Task {
      do { try await app.api.setFollow(p.profile.id, on: on) }
      catch { page?.iFollow = !on; self.error = VenzeError.from(error).message }
    }
  }
}

/// One post full screen (opened from a player's page).
struct SinglePost: View {
  @State var post: FeedPost
  @State private var sound = false
  @State private var comments: FeedPost?
  @Environment(\.dismiss) private var dismiss
  var body: some View {
    ZStack(alignment: .topLeading) {
      Color.black.ignoresSafeArea()
      PostView(post: $post, active: true, sound: $sound, onComments: { comments = post }, onAuthor: nil)
      Button { dismiss() } label: {
        Image(systemName: "xmark").font(.headline).foregroundStyle(.white).frame(width: 40, height: 40).background(.ultraThinMaterial, in: Circle())
      }
      .padding(16)
    }
    .sheet(item: $comments) { p in CommentsSheet(post: p).presentationDetents([.medium, .large]) }
  }
}

/// A small square of a post for grids.
struct PostThumb: View {
  let post: FeedPost
  var body: some View {
    ZStack {
      Theme.s2
      if post.kind == .image, let u = post.mediaURL {
        AsyncImage(url: u) { $0.resizable().scaledToFill() } placeholder: { Color.clear }
      } else if post.kind == .video, let u = post.mediaURL {
        VideoThumb(url: u)
      } else if post.kind == .youtube, let id = post.embedId {
        AsyncImage(url: URL(string: "https://i.ytimg.com/vi/\(id)/hqdefault.jpg")) { $0.resizable().scaledToFill() } placeholder: { Color.clear }
      }
      if post.kind != .image { Image(systemName: "play.fill").foregroundStyle(.white.opacity(0.85)) }
      if post.isGoal { Text("⚽").font(.caption).padding(4).frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topTrailing) }
    }
    .aspectRatio(0.75, contentMode: .fill)
    .clipped()
  }
}

/// The first frame of an uploaded clip.
struct VideoThumb: View {
  let url: URL
  @State private var image: UIImage?
  var body: some View {
    Group { if let image { Image(uiImage: image).resizable().scaledToFill() } else { Color.clear } }
      .task { image = await Frames.still(url) }
  }
}

/// A round photo, or initials when there's none.
/// A player's picture. Like the website, a block avatar they built is shown before their photo; then the photo; then initials.
struct AvatarCircle: View {
  let url: URL?
  let name: String
  var size: CGFloat = 44
  var avatar: AvatarConfig? = nil
  var body: some View {
    if let avatar { AvatarBust(cfg: avatar, size: size).accessibilityLabel(name) }
    else {
      Group {
        if let url { AsyncImage(url: url) { $0.resizable().scaledToFill() } placeholder: { Initials(name: name, size: size) } }
        else { Initials(name: name, size: size) }
      }
      .frame(width: size, height: size).clipShape(Circle())
    }
  }
}

/// Lets a view choose between two button styles.
struct AnyButtonStyle: ButtonStyle {
  private let make: (Configuration) -> AnyView
  init<S: ButtonStyle>(_ style: S) { make = { AnyView(style.makeBody(configuration: $0)) } }
  func makeBody(configuration: Configuration) -> some View { make(configuration) }
}
