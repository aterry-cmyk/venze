import SwiftUI
import PhotosUI
import VenzeKit

/// Ranking of the player's country: this season or all time, top 50, and where you stand.
struct RankingScreen: View {
  @Environment(AppModel.self) private var app
  @State private var season: Season?
  @State private var allTime = false
  @State private var rows: [RankRow] = []
  @State private var myRank: Int?
  @State private var myPoints = 0
  @State private var loading = true
  @State private var error: String?

  var body: some View {
    List {
      Section {
        Picker("", selection: $allTime) {
          Text(season.map { tr($0.name) } ?? t("Temporada")).tag(false)
          Text(t("Histórico")).tag(true)
        }
        .pickerStyle(.segmented)
        .listRowBackground(Color.clear)
        if let me = app.me {
          HStack {
            Text(myRank.map { "#\($0)" } ?? "—").font(Theme.display(30, italic: false)).foregroundStyle(Theme.lime).frame(width: 80, alignment: .leading)
            VStack(alignment: .leading) {
              Text(t("Tú · \(me.profile.displayName)")).font(.headline)
              Text(myRank == nil ? t("Juega esta temporada para entrar al ranking.") : t("\(myPoints) puntos en \(me.region.name)")).font(.caption).foregroundStyle(Theme.muted)
            }
          }
          .listRowBackground(Theme.s1)
        }
      }
      if let e = error { Notice(text: e).listRowBackground(Color.clear) }
      Section {
        if loading { ProgressView().tint(Theme.lime).frame(maxWidth: .infinity).listRowBackground(Color.clear) }
        ForEach(Array(rows.enumerated()), id: \.element.id) { i, r in
          NavigationLink { PlayerView(handle: r.handle) } label: {
            HStack(spacing: 12) {
              Text("\(i + 1)").font(Theme.display(20, italic: false)).foregroundStyle(i < 3 ? Theme.lime : Theme.muted).frame(width: 32)
              AvatarCircle(url: nil, name: r.name, size: 34, avatar: r.avatar)
              VStack(alignment: .leading, spacing: 2) { Text(r.name).font(.subheadline.weight(.semibold)); Text("@\(r.handle)").font(.caption).foregroundStyle(Theme.muted) }
              Spacer()
              Text("\(r.points)").font(.subheadline.weight(.bold)).monospacedDigit()
            }
          }
          .listRowBackground(r.userId == app.me?.id ? Theme.lime.opacity(0.12) : Theme.s1)
        }
      }
    }
    .venzeScreen()
    .navigationTitle(t("Ranking")).navigationBarTitleDisplayMode(.inline)
    .task { season = try? await app.api.currentSeason(); await load() }
    .onChange(of: allTime) { Task { await load() } }
  }

  private func load() async {
    guard let me = app.me else { return }
    loading = true
    do {
      let r = try await app.api.ranking(for: me, season: allTime ? nil : season)
      rows = r.rows; myRank = r.myRank; myPoints = r.myPoints; error = nil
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
    List {
      if loading { ProgressView().tint(Theme.lime).frame(maxWidth: .infinity).listRowBackground(Color.clear) }
      else if items.isEmpty { Text(t("No tienes avisos todavía.")).foregroundStyle(Theme.muted).listRowBackground(Color.clear) }
      ForEach(items) { n in
        Group {
          // team and profile notices open their tab; everything else opens its screen here
          if let tab = tabFor(n) {
            Button { app.tab = tab; Haptic.tap() } label: { HStack { row(n); Spacer(); Image(systemName: "chevron.right").font(.caption.weight(.bold)).foregroundStyle(Theme.muted2) } }
              .foregroundStyle(Theme.text)
          } else {
            NavigationLink { destination(n) } label: { row(n) }
          }
        }
        .listRowBackground(Theme.s1)
      }
    }
    .venzeScreen()
    .navigationTitle(t("Avisos")).navigationBarTitleDisplayMode(.inline)
    .refreshable { await load() }
    .task { await load() }
  }

  private func row(_ n: VenzeNotification) -> some View {
    HStack(alignment: .top, spacing: 12) {
      Circle().fill(n.readAt == nil ? Theme.lime : Color.clear).frame(width: 8, height: 8).padding(.top, 6)
      VStack(alignment: .leading, spacing: 3) {
        Text(trNote(n.title)).font(.subheadline.weight(.semibold))
        if let b = n.body, !b.isEmpty { Text(trNote(b)).font(.caption).foregroundStyle(Theme.muted) }
        Text(n.createdAt, style: .relative).font(.caption2).foregroundStyle(Theme.muted2)
      }
    }
  }

  private func parts(_ n: VenzeNotification) -> [String] {
    (n.link ?? "").split(separator: "?").first.map { $0.split(separator: "/").map(String.init) } ?? []
  }

  /// Links the database sends that belong to a tab: /crew, /crew/chat, /crews/<id> (a join request) and /me.
  private func tabFor(_ n: VenzeNotification) -> AppModel.Tab? {
    switch parts(n).first {
    case "crew", "crews": return .team
    case "me": return .profile
    default: return nil
    }
  }

  /// The native screen a notification's link points to.
  @ViewBuilder private func destination(_ n: VenzeNotification) -> some View {
    let p = parts(n)
    if p.count >= 2, p[0] == "games", let id = UUID(uuidString: p[1]) { GameView(id: id) }
    else if p.count >= 2, p[0] == "u" { PlayerView(handle: p[1]) }
    else if p.first == "ranking" { RankingScreen() }
    else if p.first == "goals" { ChallengesScreen() }
    else if p.count >= 2, p[0] == "championships", let id = UUID(uuidString: p[1]) { TournamentScreen(id: id) }
    else if p.count >= 2, p[0] == "e" { EventLink(slug: p[1], draft: p.count >= 3 && p[2] == "draft") }
    else if p.first == "championships" { ChampionshipsScreen() }
    else { NotificationDetail(n: n) }
  }

  private func load() async {
    guard let me = app.me else { return }
    items = (try? await app.api.notifications(me.id)) ?? []
    loading = false
    await app.api.markNotificationsRead(me.id)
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

/// Mi progreso: level, points to the next level, and every tier with what it unlocks.
struct ProgressScreen: View {
  @Environment(AppModel.self) private var app

  var body: some View {
    ScrollView {
      if let me = app.me {
        let st = me.stats
        let p = Tier.progress(points: st.points, platinum: st.platinum)
        let mine = Tier.forLevel(st.level, platinum: st.platinum)
        VStack(alignment: .leading, spacing: 16) {
          Card {
            VStack(alignment: .leading, spacing: 10) {
              HStack(alignment: .firstTextBaseline) {
                Text(t("NIVEL \(st.level)")).font(Theme.display(44, italic: false)).foregroundStyle(Color(hex: mine.hex))
                Spacer()
                Text(mine.name).font(.headline).foregroundStyle(Color(hex: mine.hex))
              }
              ProgressView(value: Double(p.into), total: Double(max(p.need, 1))).tint(Color(hex: mine.hex))
              Text(st.platinum ? t("Eres Major.") : st.level >= Tier.maxLevel ? t("\(p.into) de \(p.need) puntos para la invitación Major.") : t("\(p.into) de \(p.need) puntos para el nivel \(st.level + 1)."))
                .font(.caption).foregroundStyle(Theme.muted)
              Text(t("\(st.points) puntos en total")).font(.subheadline.weight(.semibold))
            }
          }
          ForEach(Tier.allCases, id: \.self) { tt in
            let reached = Tier.allCases.firstIndex(of: tt)! <= Tier.allCases.firstIndex(of: mine)!
            HStack(alignment: .top, spacing: 14) {
              Text(String(tt.name.prefix(1))).font(Theme.display(26, italic: false)).foregroundStyle(Theme.onLime)
                .frame(width: 52, height: 52).background(Color(hex: tt.hex), in: RoundedRectangle(cornerRadius: 14))
              VStack(alignment: .leading, spacing: 3) {
                Text(tt.name).font(.headline)
                Text(tt.range).font(.caption).foregroundStyle(Theme.muted)
                if !tt.unlocks.isEmpty { Text(t("Desbloquea \(tt.unlocks.joined(separator: ", "))")).font(.caption).foregroundStyle(Color(hex: tt.hex)) }
              }
              Spacer()
              if tt == mine { Pill(text: t("Estás aquí"), accent: true) }
            }
            .padding(14).background(Theme.s1, in: RoundedRectangle(cornerRadius: 18)).opacity(reached ? 1 : 0.6)
          }
        }
        .padding(16)
      }
    }
    .venzeScreen()
    .navigationTitle(t("Mi progreso")).navigationBarTitleDisplayMode(.inline)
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
