import SwiftUI
import VenzeKit

/// Perfil: who you are, your numbers, your trophies, and settings.
struct ProfileView: View {
  @Environment(AppModel.self) private var app
  @State private var confirmDelete = false
  @State private var confirmSignOut = false
  @State private var deleting = false
  @State private var error: String?
  @State private var avatar: URL?

  var body: some View {
    NavigationStack {
      List {
        if let me = app.me {
          Section {
            HStack(spacing: 16) {
              AvatarCircle(url: avatar, name: me.profile.displayName, size: 72, avatar: me.profile.avatar)
              VStack(alignment: .leading, spacing: 4) {
                Text(me.profile.displayName).font(Theme.display(28))
                Text("@\(me.profile.handle)").foregroundStyle(Theme.muted)
                Text([me.profile.area, me.region.name].compactMap { $0 }.joined(separator: " · ")).font(.caption).foregroundStyle(Theme.muted)
              }
            }
            .padding(.vertical, 6)
            .listRowBackground(Color.clear)
          }

          Section {
            LazyVGrid(columns: Array(repeating: GridItem(.flexible()), count: 3), spacing: 14) {
              stat(t("Nivel"), me.stats.level)
              stat(t("Puntos"), me.stats.points)
              stat(t("Partidos"), me.stats.games)
              stat(t("Ganados"), me.stats.wins)
              stat("MVP", me.stats.mvps)
              stat(t("Fair play"), me.stats.fairPlay)
            }
            .padding(.vertical, 8)
          }
          .listRowBackground(Theme.s1)

          Section(t("Vitrina")) {
            TrophyCabinet(uid: me.id, stats: me.stats).padding(.vertical, 8)
          }
          .listRowBackground(Color.clear)

          Section(t("Tu cuenta")) {
            PushSetting()
            NavigationLink { EditProfileView() } label: { Label(t("Editar perfil"), systemImage: "pencil") }
            NavigationLink { PlayerView(handle: me.profile.handle) } label: { Label(t("Mis videos"), systemImage: "play.rectangle") }
            NavigationLink { AvatarEditorScreen() } label: { Label(t("Mi avatar 3D"), systemImage: "figure.soccer") }
            NavigationLink { ProgressScreen() } label: { Label(t("Mi progreso"), systemImage: "chart.line.uptrend.xyaxis") }
            NavigationLink { ChallengesScreen() } label: { Label(t("Retos"), systemImage: "video.badge.checkmark") }
          }
          .listRowBackground(Theme.s1)

          Section("Venze") {
            NavigationLink { RankingScreen() } label: { Label(t("Ranking"), systemImage: "chart.bar.fill") }
            NavigationLink { NotificationsScreen() } label: { Label(t("Avisos"), systemImage: "bell.fill") }
            NavigationLink { HowItWorksScreen() } label: { Label(t("Cómo funciona"), systemImage: "questionmark.circle") }
            Link(destination: VenzeConfig.page("/terms")) { Label(t("Términos"), systemImage: "doc.text") }
            Link(destination: VenzeConfig.page("/privacy")) { Label(t("Privacidad"), systemImage: "hand.raised") }
          }
          .listRowBackground(Theme.s1)

          Section {
            Button(t("Cerrar sesión")) { confirmSignOut = true }.foregroundStyle(Theme.text)
            Button(deleting ? t("Eliminando…") : t("Eliminar mi cuenta"), role: .destructive) { confirmDelete = true }.disabled(deleting)
            if let e = error { Notice(text: e) }
          }
          .listRowBackground(Theme.s1)
        }
      }
      .venzeScreen()
      .navigationTitle(t("Perfil"))
      .venzeRoutes()
      .refreshable { await app.reload() }
      .task(id: app.me?.profile.avatarPath) {
        if let p = app.me?.profile.avatarPath { avatar = await app.api.signedURL(p) } else { avatar = nil }
      }
      .confirmationDialog(t("¿Cerrar sesión?"), isPresented: $confirmSignOut, titleVisibility: .visible) {
        Button(t("Cerrar sesión"), role: .destructive) { Task { await app.signOut() } }
      }
      .alert(t("¿Eliminar tu cuenta?"), isPresented: $confirmDelete) {
        Button(t("Eliminar para siempre"), role: .destructive, action: deleteAccount)
        Button(t("Cancelar"), role: .cancel) {}
      } message: {
        Text(t("Se borran tu perfil, tus videos y tus puntos. No se puede deshacer."))
      }
    }
  }

  private func stat(_ label: String, _ value: Int) -> some View {
    VStack(spacing: 2) {
      Text("\(value)").font(Theme.display(28, italic: false)).foregroundStyle(Theme.lime)
      Text(label.uppercased()).font(.system(size: 10, weight: .bold)).tracking(1).foregroundStyle(Theme.muted)
    }
  }



  private func deleteAccount() {
    deleting = true
    Task {
      do { try await app.api.deleteAccount(); await app.signOut() }
      catch { self.error = VenzeError.from(error).message }
      deleting = false
    }
  }
}
