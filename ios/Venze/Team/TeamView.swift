import SwiftUI
import VenzeKit

/// Equipo: your team (record, invite link, live chat, requests, members and roles, leave) or finding one (create,
/// join by code, ask to join), and your friends (who you follow, who you played with, search).
struct TeamView: View {
  @Environment(AppModel.self) private var app
  @State private var tab = 0

  var body: some View {
    NavigationStack {
      VStack(alignment: .leading, spacing: 12) {
        Text(t("Equipo").uppercased()).font(Theme.display(44)).padding(.horizontal, 16).padding(.top, 8).accessibilityAddTraits(.isHeader)
        Segmented(options: [(0, t("Mi equipo")), (1, t("Amigos"))], selection: $tab).padding(.horizontal, 16)
        if tab == 0 { MyTeamScreen() } else { FriendsScreen() }
      }
      .venzeScreen()
      .toolbar(.hidden, for: .navigationBar)
      .venzeRoutes()
    }
  }
}

private struct MyTeamScreen: View {
  @Environment(AppModel.self) private var app
  @State private var mine: MyCrew?
  @State private var loaded = false
  @State private var members: [CrewMember] = []
  @State private var requests: [Friend] = []
  @State private var record: CrewRecord?
  @State private var invite: URL?
  @State private var unread = 0
  @State private var last: ChatMessage?
  @State private var message: (text: String, ok: Bool)?
  @State private var confirmLeave = false

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 14) {
        if let m = message { Notice(text: m.text, ok: m.ok) }
        if !loaded { ProgressView().tint(Theme.lime).frame(maxWidth: .infinity).padding(.top, 40) }
        else if let mine { team(mine) }
        else { FindTeam(onJoined: { Task { await load() } }) }
      }
      .padding(16)
    }
    .refreshable { await load() }
    .task { await load() }
    .confirmationDialog(t("¿Salir del equipo?"), isPresented: $confirmLeave, titleVisibility: .visible) {
      Button(t("Salir del equipo"), role: .destructive) { act { try await app.api.leaveCrew(); return t("Saliste del equipo.") } }
    }
  }

  @ViewBuilder private func team(_ m: MyCrew) -> some View {
    NavigationLink { TeamChatScreen(crew: m.crew, members: members) } label: {
      Card(padding: 14) {
        HStack(spacing: 14) {
          Image(systemName: "bubble.left").font(.system(size: 17)).frame(width: 42, height: 42)
            .background(Color.white.opacity(0.06), in: Circle()).overlay(Circle().strokeBorder(Theme.edge))
          VStack(alignment: .leading, spacing: 2) {
            Text(t("Chat del equipo")).font(.system(size: 16, weight: .bold)).foregroundStyle(Theme.text)
            if let l = last {
              Text((l.userId == app.me?.id ? t("Tú") + ": " : "") + l.body).font(.caption).foregroundStyle(Theme.muted).lineLimit(1)
            }
          }
          Spacer()
          if unread > 0 { Text("\(unread)").font(.caption.weight(.heavy)).foregroundStyle(Theme.onLime).padding(.horizontal, 8).frame(height: 22).background(Theme.lime, in: Capsule()) }
          Image(systemName: "chevron.right").foregroundStyle(Theme.muted)
        }
      }
    }
    .buttonStyle(.plain)
    Card(tier: true) {
      HStack(spacing: 14) {
        Text(m.crew.tag).font(Theme.display(26, italic: false)).foregroundStyle(Theme.onLime)
          .frame(width: 68, height: 68).background(Theme.lime, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
          .shadow(color: Theme.lime.opacity(0.5), radius: 10)
        VStack(alignment: .leading, spacing: 4) {
          Text(m.crew.name.uppercased()).font(Theme.display(30)).lineLimit(1).minimumScaleFactor(0.6)
          Text([m.crew.area, m.crew.youth ? "juvenil" : nil, m.isCaptain ? t("Capitán") : t("Jugador")].compactMap { $0 }.joined(separator: " · "))
            .font(.caption).foregroundStyle(Theme.muted)
        }
      }
    }
    if let r = record {
      HStack(spacing: 10) { stat(r.won, t("Ganados")); stat(r.drawn, t("Empates")); stat(r.lost, t("Perdidos")); stat(r.zones, t("Zonas")) }
    }
    if let invite {
      Card {
        VStack(alignment: .leading, spacing: 10) {
          Text(t("Invita a tu equipo")).font(.headline)
          Text(t("Quien abra este enlace entra al equipo al instante.")).font(.caption).foregroundStyle(Theme.muted)
          Link(destination: URL(string: "https://wa.me/?text=" + (t("Únete a \(m.crew.name) en Venze: \(invite.absoluteString)").addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? ""))!) {
            Label(t("Invitar por WhatsApp"), systemImage: "paperplane.fill")
          }
          .buttonStyle(PrimaryButton(arrow: true))
          HStack {
            Text(invite.absoluteString).font(.caption).foregroundStyle(Theme.muted2).lineLimit(1)
            Spacer()
            ShareLink(item: invite) { Image(systemName: "square.and.arrow.up") }.buttonStyle(IconButton(size: 36)).accessibilityLabel(t("Compartir"))
          }
        }
      }
    }
    HStack(spacing: 10) {
      Button(m.isCaptain ? t("Retar a un equipo") : t("Organizar")) { app.tab = .organize }.buttonStyle(SecondaryButton())
      NavigationLink { ZonesScreen() } label: { Label(t("Zonas"), systemImage: "map") }.buttonStyle(SecondaryButton())
    }
    if m.isCaptain, !requests.isEmpty {
      SectionTitle(text: t("Quieren entrar · \(requests.count)"))
      ForEach(requests) { r in
        HStack {
          AvatarCircle(url: nil, name: r.name, size: 36, avatar: r.avatar)
          VStack(alignment: .leading) { Text(r.name).font(.subheadline.weight(.semibold)); Text("@\(r.handle)").font(.caption).foregroundStyle(Theme.muted) }
          Spacer()
          Button(t("Aceptar")) { act { try await app.api.answerCrewRequest(m.crew.id, user: r.id, accept: true); return t("\(r.name) entró al equipo.") } }
            .font(.subheadline.weight(.bold)).foregroundStyle(Theme.onLime).padding(.horizontal, 12).padding(.vertical, 7).background(Theme.lime, in: Capsule())
          Button(t("No")) { act { try await app.api.answerCrewRequest(m.crew.id, user: r.id, accept: false); return "" } }
            .font(.subheadline.weight(.semibold)).padding(.horizontal, 12).padding(.vertical, 7).background(Theme.s2, in: Capsule())
        }
      }
    }
    SectionTitle(text: t("Jugadores · \(members.count)"))
    ForEach(members) { p in
      HStack(spacing: 12) {
        NavigationLink { PlayerView(handle: p.handle) } label: {
          HStack(spacing: 12) {
            AvatarCircle(url: nil, name: p.name, size: 38, avatar: p.avatar)
            VStack(alignment: .leading, spacing: 2) {
              Text(p.name).font(.subheadline.weight(.semibold))
              Text(t("@\(p.handle) · nivel \(p.level)")).font(.caption).foregroundStyle(Theme.muted)
            }
          }
        }
        .buttonStyle(.plain)
        Spacer()
        if p.role == "captain" { Pill(text: t("Capitán"), accent: true) }
        if m.isCaptain, p.userId != app.me?.id {
          Menu {
            Button(p.role == "captain" ? t("Quitar capitán") : t("Hacer capitán")) {
              act { try await app.api.setCrewRole(p.userId, role: p.role == "captain" ? "member" : "captain"); return "" }
            }
            Button(t("Sacar del equipo"), role: .destructive) { act { try await app.api.setCrewRole(p.userId, role: "remove"); return t("\(p.name) ya no está en el equipo.") } }
          } label: { Image(systemName: "ellipsis.circle").font(.title3).foregroundStyle(Theme.muted) }
        }
      }
    }
    Button(t("Salir del equipo"), role: .destructive) { confirmLeave = true }.frame(maxWidth: .infinity).padding(.top, 14)
  }

  private func stat(_ n: Int, _ label: String) -> some View {
    VStack(spacing: 2) {
      Text("\(n)").font(.system(size: 28, weight: .heavy)).foregroundStyle(Theme.text)
      Text(label.uppercased()).font(.system(size: 9.5, weight: .bold)).tracking(0.8).foregroundStyle(Theme.muted).lineLimit(1).minimumScaleFactor(0.8)
    }
    .frame(maxWidth: .infinity).padding(.vertical, 14)
    .background(GlassFill(), in: RoundedRectangle(cornerRadius: 18, style: .continuous))
    .overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).strokeBorder(Theme.edge))
  }

  private func load() async {
    guard let me = app.me else { return }
    mine = try? await app.api.myCrew(me.id)
    if let m = mine {
      members = (try? await app.api.crewMembers(m.crew.id)) ?? []
      requests = m.isCaptain ? ((try? await app.api.crewRequests(m.crew.id)) ?? []) : []
      record = try? await app.api.crewRecord(m.crew.id)
      invite = try? await app.api.crewInviteLink()
      unread = await app.api.teamChatUnread()
      last = await app.api.lastMessage(crew: m.crew.id)
    }
    loaded = true
  }

  private func act(_ f: @escaping () async throws -> String) {
    message = nil
    Task {
      do { let ok = try await f(); if !ok.isEmpty { message = (ok, true) }; Haptic.success() }
      catch { message = (VenzeError.from(error).message, false); Haptic.error() }
      await load()
    }
  }
}

/// No team yet: create one, join with a code or link, or ask to join one nearby.
private struct FindTeam: View {
  var onJoined: () -> Void
  @Environment(AppModel.self) private var app
  @State private var crews: [Crew] = []
  @State private var asked: Set<UUID> = []
  @State private var code = ""
  @State private var creating = false
  @State private var message: (text: String, ok: Bool)?

  var body: some View {
    VStack(alignment: .leading, spacing: 14) {
      Text(t("JUEGA CON TU EQUIPO")).font(Theme.display(32))
      Text(t("Crea tu equipo o únete a uno. Juntos retan a otros equipos y se pelean las zonas.")).font(.subheadline).foregroundStyle(Theme.muted)
      Button { creating = true } label: { Label(t("Crear un equipo"), systemImage: "plus") }.buttonStyle(PrimaryButton())
      Card {
        VStack(alignment: .leading, spacing: 10) {
          Text(t("¿Tienes un código o enlace?")).font(.headline)
          TextField(t("Pega el código o el enlace"), text: $code).textInputAutocapitalization(.never).autocorrectionDisabled()
            .padding(12).background(Theme.s2, in: RoundedRectangle(cornerRadius: 12))
          Button(t("Entrar al equipo")) {
            Task {
              do { try await app.api.joinCrew(code: code); Haptic.success(); onJoined() }
              catch { message = (VenzeError.from(error).message, false); Haptic.error() }
            }
          }
          .buttonStyle(SecondaryButton()).disabled(code.trimmingCharacters(in: .whitespaces).isEmpty)
        }
      }
      if let m = message { Notice(text: m.text, ok: m.ok) }
      SectionTitle(text: t("Equipos para unirte"))
      if crews.isEmpty { Text(t("Todavía no hay equipos abiertos. Crea el primero.")).font(.subheadline).foregroundStyle(Theme.muted) }
      ForEach(crews) { c in
        HStack(spacing: 12) {
          Text(c.tag).font(.headline.weight(.heavy)).foregroundStyle(Theme.onLime).frame(width: 44, height: 44).background(Theme.lime, in: RoundedRectangle(cornerRadius: 12))
          VStack(alignment: .leading, spacing: 2) {
            Text(c.name).font(.subheadline.weight(.semibold))
            Text([c.area, c.open ? t("Abierto") : t("Con solicitud")].compactMap { $0 }.joined(separator: " · ")).font(.caption).foregroundStyle(Theme.muted)
          }
          Spacer()
          Button(asked.contains(c.id) ? t("Enviada") : (c.open ? t("Unirme") : t("Pedir"))) {
            Task {
              do {
                let r = try await app.api.requestCrew(c.id)
                Haptic.success()
                if r == "joined" { onJoined() } else { asked.insert(c.id); message = (t("Solicitud enviada. El capitán decide."), true) }
              } catch { message = (VenzeError.from(error).message, false) }
            }
          }
          .disabled(asked.contains(c.id))
          .font(.subheadline.weight(.bold)).foregroundStyle(Theme.onLime).padding(.horizontal, 12).padding(.vertical, 7).background(Theme.lime, in: Capsule())
        }
      }
    }
    .sheet(isPresented: $creating) { CreateCrewSheet(onCreated: onJoined) }
    .task {
      guard let me = app.me else { return }
      crews = (try? await app.api.openCrews(minor: me.profile.isMinor)) ?? []
      asked = (try? await app.api.myCrewRequests(me.id)) ?? []
    }
  }
}

private struct CreateCrewSheet: View {
  var onCreated: () -> Void
  @Environment(AppModel.self) private var app
  @Environment(\.dismiss) private var dismiss
  @State private var name = ""
  @State private var tag = ""
  @State private var open = true
  @State private var country = "PE"
  @State private var state = ""
  @State private var area = ""
  @State private var busy = false
  @State private var message: String?

  var body: some View {
    NavigationStack {
      Form {
        Section {
          TextField(t("Nombre del equipo"), text: $name)
          TextField(t("Sigla (2 a 4 letras)"), text: $tag).textInputAutocapitalization(.characters)
            .onChange(of: tag) { tag = String(tag.uppercased().filter { $0.isLetter || $0.isNumber }.prefix(4)) }
          Toggle(t("Cualquiera puede unirse"), isOn: $open)
        } header: { Text(t("El equipo")) } footer: { Text(open ? t("Los jugadores entran directo.") : t("Tú aceptas a cada jugador.")) }
        Section(t("Zona")) { AreaPickerView(country: $country, state: $state, area: $area) }
        Section {
          if let m = message { Notice(text: m) }
          Button {
            busy = true; message = nil
            Task {
              do { try await app.api.createCrew(name: name, tag: tag, country: country, state: state, area: area, open: open); Haptic.success(); onCreated(); dismiss() }
              catch { message = VenzeError.from(error).message; Haptic.error() }
              busy = false
            }
          } label: { Text(t("Crear equipo")) }
          .buttonStyle(PrimaryButton(busy: busy)).disabled(busy || name.count < 2 || tag.count < 2 || area.isEmpty)
          .listRowBackground(Color.clear).listRowInsets(EdgeInsets())
        }
      }
      .venzeScreen()
      .navigationTitle(t("Crear equipo")).navigationBarTitleDisplayMode(.inline)
      .toolbar { ToolbarItem(placement: .cancellationAction) { Button(t("Cerrar")) { dismiss() } } }
      .onAppear { if let p = app.me?.profile { country = p.country; state = p.state ?? ""; area = p.area ?? "" } }
    }
  }
}

struct TeamChatScreen: View {
  let crew: Crew
  let members: [CrewMember]
  @Environment(AppModel.self) private var app
  var body: some View {
    ChatView(crew: crew.id, names: Dictionary(members.map { ($0.userId, $0.name) }, uniquingKeysWith: { a, _ in a }))
      .padding(.horizontal, 12).padding(.bottom, 8)
      .venzeScreen()
      .navigationTitle(crew.name).navigationBarTitleDisplayMode(.inline)
      .task { await app.api.markTeamChatRead() }
  }
}

/// People you follow, people you played with, and search by username.
private struct FriendsScreen: View {
  @Environment(AppModel.self) private var app
  @State private var following: [Friend] = []
  @State private var played: [Friend] = []
  @State private var query = ""
  @State private var found: [Friend] = []

  var body: some View {
    List {
      if let me = app.me {
        Section {
          ShareLink(item: app.api.myInviteLink(handle: me.profile.handle), message: Text(t("Juega conmigo en Venze"))) {
            Label(t("Invitar amigos a Venze"), systemImage: "person.badge.plus")
          }
        }
      }
      if !query.isEmpty {
        Section(t("Resultados")) { ForEach(found) { row($0) } }
      }
      Section(t("Sigues · \(following.count)")) {
        if following.isEmpty { Text(t("Todavía no sigues a nadie.")).foregroundStyle(Theme.muted) }
        ForEach(following) { row($0) }
      }
      if !played.isEmpty { Section(t("Jugaste con")) { ForEach(played) { row($0) } } }
    }
    .scrollContentBackground(.hidden)
    .searchable(text: $query, prompt: t("Buscar por usuario"))
    .onChange(of: query) { Task { if let me = app.me { found = (try? await app.api.searchPlayers(handle: query, me: me.id)) ?? [] } } }
    .refreshable { await load() }
    .task { await load() }
  }

  private func row(_ f: Friend) -> some View {
    NavigationLink { PlayerView(handle: f.handle) } label: {
      HStack(spacing: 12) {
        AvatarCircle(url: nil, name: f.name, size: 36, avatar: f.avatar)
        VStack(alignment: .leading, spacing: 2) {
          Text(f.name).font(.subheadline.weight(.semibold))
          Text(["@\(f.handle)", f.area].compactMap { $0 }.joined(separator: " · ")).font(.caption).foregroundStyle(Theme.muted)
        }
      }
    }
    .listRowBackground(Theme.s1)
  }

  private func load() async {
    guard let me = app.me else { return }
    following = (try? await app.api.following(me.id)) ?? []
    let mine = Set(following.map(\.id))
    played = ((try? await app.api.playedWith(me.id)) ?? []).filter { !mine.contains($0.id) }
  }
}
