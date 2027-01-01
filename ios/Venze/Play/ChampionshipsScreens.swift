import SwiftUI
import VisionKit
import VenzeKit

/// Campeonatos: Venze's official events first, then tournaments teams organize.
struct ChampionshipsScreen: View {
  @Environment(AppModel.self) private var app
  @State private var list: [Tournament] = []
  @State private var captain = false
  @State private var creating = false
  @State private var loading = true

  var body: some View {
    List {
      if loading { ProgressView().tint(Theme.lime).frame(maxWidth: .infinity).listRowBackground(Color.clear) }
      else if list.isEmpty { Text("Todavía no hay torneos.").foregroundStyle(Theme.muted).listRowBackground(Color.clear) }
      ForEach(list) { t in
        NavigationLink { TournamentScreen(id: t.id) } label: {
          HStack(spacing: 12) {
            Image(systemName: t.official ? "trophy.fill" : "person.3.sequence.fill").font(.title3).foregroundStyle(Theme.lime).frame(width: 34)
            VStack(alignment: .leading, spacing: 3) {
              HStack { Text(t.name).font(.headline); if t.official { Pill(text: "Venze", accent: true) } }
              Text([Mode.name(t.format), "\(t.entries)/\(t.size) equipos", t.courts?.name, t.prize].compactMap { $0 }.joined(separator: " · "))
                .font(.caption).foregroundStyle(Theme.muted)
            }
          }
        }
        .listRowBackground(Theme.s1)
      }
    }
    .venzeScreen()
    .navigationTitle("Campeonatos").navigationBarTitleDisplayMode(.inline)
    .toolbar { if captain { Button { creating = true } label: { Image(systemName: "plus") } } }
    .sheet(isPresented: $creating) { NewTournamentSheet { Task { await load() } } }
    .refreshable { await load() }
    .task { await load() }
  }

  private func load() async {
    list = (try? await app.api.tournaments()) ?? []
    if let me = app.me { captain = (try? await app.api.myCrew(me.id))?.isCaptain == true }
    loading = false
  }
}

/// One tournament: an official event (register, waiver, check-in, draft) or a community bracket.
struct TournamentScreen: View {
  let id: UUID
  @Environment(AppModel.self) private var app
  @State private var t: Tournament?
  @State private var teams: [TeamTag] = []
  @State private var games: [BracketGame] = []
  @State private var event: OfficialEvent?
  @State private var mine: MyCrew?
  @State private var myRoster: RosterEntry?
  @State private var roster: [RosterEntry] = []
  @State private var members: [CrewMember] = []
  @State private var picked: Set<UUID> = []
  @State private var firstKickoff = Date().addingTimeInterval(86400)
  @State private var scanning = false
  @State private var code = ""
  @State private var position = ""
  @State private var pitch = ""
  @State private var inPool = false
  @State private var message: (text: String, ok: Bool)?

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 16) {
        if let t {
          header(t)
          if let m = message { Notice(text: m.text, ok: m.ok) }
          if t.official, let e = event { official(t, e) } else { community(t) }
        } else { ProgressView().tint(Theme.lime).frame(maxWidth: .infinity).padding(.top, 60) }
      }
      .padding(16)
    }
    .venzeScreen()
    .navigationTitle(t?.official == true ? "Evento" : "Torneo").navigationBarTitleDisplayMode(.inline)
    .refreshable { await load() }
    .task { await load() }
    .sheet(isPresented: $scanning) { QRScanner { found in scanning = false; handleScan(found) } }
  }

  private func header(_ t: Tournament) -> some View {
    Card {
      VStack(alignment: .leading, spacing: 6) {
        Text(t.name).font(Theme.display(30))
        Text([Mode.name(t.format), "\(t.size) equipos", t.courts?.name ?? event?.venue?.name, t.kickoffAt.map { app.me?.region.when($0) ?? "" } ?? t.startsOn.map { "desde \($0)" }]
          .compactMap { $0 }.joined(separator: " · ")).font(.caption).foregroundStyle(Theme.muted)
        if let p = t.prize ?? event?.prize { Label(p, systemImage: "trophy.fill").font(.subheadline.weight(.semibold)).foregroundStyle(Theme.lime) }
        if let w = t.winner ?? event?.winner { Text("🏆 \(w.name)").font(Theme.display(24)).foregroundStyle(Theme.lime) }
      }
    }
  }

  // MARK: Community tournaments

  @ViewBuilder private func community(_ t: Tournament) -> some View {
    if t.status == "registration" {
      if let m = mine, m.isCaptain, !teams.contains(where: { $0.name == m.crew.name }) {
        Button("Inscribir a \(m.crew.name)") { act { try await app.api.enterTournament(id); return "¡Inscritos!" } }.buttonStyle(PrimaryButton())
      }
      if t.createdBy == app.me?.id {
        Card {
          VStack(alignment: .leading, spacing: 10) {
            Text("Sortear las llaves").font(.headline)
            DatePicker("Primer partido", selection: $firstKickoff, in: Date()...)
            Text("Necesita los \(t.size) equipos. Los partidos van cada hora el primer día.").font(.caption).foregroundStyle(Theme.muted)
            Button("Empezar torneo") { act { try await app.api.startTournament(id, firstKickoff: firstKickoff); return "Llaves sorteadas. Los partidos están programados." } }
              .buttonStyle(SecondaryButton())
          }
        }
      }
    }
    SectionTitle(text: "Equipos · \(teams.count)/\(t.size)")
    LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 8) {
      ForEach(teams, id: \.self) { tm in
        HStack { Pill(text: tm.tag, accent: true); Text(tm.name).font(.subheadline.weight(.semibold)).lineLimit(1); Spacer() }
          .padding(10).background(Theme.s1, in: RoundedRectangle(cornerRadius: 12))
      }
    }
    bracket(games)
  }

  private func bracket(_ games: [BracketGame]) -> some View {
    let rounds = Array(Set(games.compactMap(\.round))).sorted()
    return ForEach(rounds, id: \.self) { r in
      let inRound = games.filter { $0.round == r }
      SectionTitle(text: inRound.count == 1 ? "Final" : inRound.count == 2 ? "Semifinales" : inRound.count == 4 ? "Cuartos de final" : "Ronda \(r)")
      ForEach(inRound) { g in gameLine(g) }
    }
  }

  private func gameLine(_ g: BracketGame) -> some View {
    NavigationLink { GameView(id: g.id) } label: {
      HStack {
        Text("\(g.home?.name ?? "Por definir")  vs  \(g.away?.name ?? "Por definir")").font(.subheadline.weight(.semibold)).lineLimit(1)
        Spacer()
        Text(g.score ?? "—").font(Theme.display(18, italic: false))
      }
      .padding(12).background(Theme.s1, in: RoundedRectangle(cornerRadius: 12))
    }
    .buttonStyle(.plain)
  }

  // MARK: Official events

  @ViewBuilder private func official(_ t: Tournament, _ e: OfficialEvent) -> some View {
    let open = e.status == "registration"
    if let d = e.description, !d.isEmpty { Text(d).font(.subheadline).foregroundStyle(Theme.muted) }
    if t.isDraft {
      draftSection(t, e, open: open)
    } else {
      if let r = myRoster, r.waiverAcceptedAt == nil { waiverCard { act { try await app.api.acceptWaiver(id); return "Deslinde aceptado. Ya estás en el equipo del evento." } } }
      if let r = myRoster, r.waiverAcceptedAt != nil {
        Label(r.checkedInAt != nil ? "Check-in listo" : "Estás inscrito · ese día escanea el QR de la cancha", systemImage: "checkmark.seal.fill")
          .font(.subheadline.weight(.semibold)).foregroundStyle(Theme.good)
      }
      if open, let m = mine, m.isCaptain { registration(t, m) }
    }
    if myRoster?.waiverAcceptedAt != nil || inPool, ["registration", "bracket", "live"].contains(e.status) {
      Card {
        VStack(alignment: .leading, spacing: 10) {
          Text("Check-in en la cancha").font(.headline)
          Button { scanning = true } label: { Label("Escanear el QR", systemImage: "qrcode.viewfinder") }.buttonStyle(PrimaryButton())
          HStack {
            TextField("O escribe el código", text: $code).textInputAutocapitalization(.characters)
              .padding(10).background(Theme.s2, in: RoundedRectangle(cornerRadius: 10))
            Button("Listo") { checkIn(code) }.buttonStyle(SecondaryButton()).frame(width: 90).disabled(code.isEmpty)
          }
        }
      }
    }
    if !e.standings.isEmpty {
      SectionTitle(text: "Tabla")
      ForEach(e.standings) { s in
        HStack {
          Pill(text: s.tag, accent: true); Text(s.name).font(.subheadline.weight(.semibold)).lineLimit(1); Spacer()
          Text("\(s.played) PJ · \(s.gd >= 0 ? "+" : "")\(s.gd) · \(s.pts) pts").font(.caption.weight(.bold)).monospacedDigit()
        }
        .padding(10).background(Theme.s1, in: RoundedRectangle(cornerRadius: 12))
      }
    }
    if !e.crews.isEmpty {
      SectionTitle(text: "Equipos · \(e.crews.count)/\(e.size)")
      ForEach(e.crews, id: \.self) { c in
        HStack { Pill(text: c.tag, accent: true); Text(c.name).font(.subheadline.weight(.semibold)); Spacer(); Text("\(c.players) listos").font(.caption).foregroundStyle(Theme.muted) }
      }
    }
    if !e.games.isEmpty { SectionTitle(text: "Partidos"); ForEach(e.games) { gameLine($0) } }
  }

  private func waiverCard(accept: @escaping () -> Void) -> some View {
    Card {
      VStack(alignment: .leading, spacing: 10) {
        Text("Deslinde del evento").font(.headline)
        ForEach(Array(Waiver.points.enumerated()), id: \.offset) { i, p in Text("\(i + 1). \(p)").font(.caption).foregroundStyle(Theme.muted) }
        Button("Acepto el deslinde", action: accept).buttonStyle(PrimaryButton())
      }
    }
  }

  private func registration(_ t: Tournament, _ m: MyCrew) -> some View {
    let entered = !roster.isEmpty
    return Card {
      VStack(alignment: .leading, spacing: 10) {
        Text(entered ? "Tu equipo está inscrito" : "Inscribir a \(m.crew.name)").font(.headline)
        if entered {
          ForEach(roster, id: \.userId) { r in
            Label(r.profiles?.displayName ?? "Jugador", systemImage: r.waiverAcceptedAt != nil ? "checkmark.circle.fill" : "clock")
              .foregroundStyle(r.waiverAcceptedAt != nil ? Theme.good : Theme.muted)
          }
          Text("Cada jugador acepta el deslinde en la app antes de jugar.").font(.caption).foregroundStyle(Theme.muted)
          Button("Retirar al equipo", role: .destructive) { act { try await app.api.withdrawCrew(id); return "Equipo retirado." } }
        } else {
          ForEach(members) { p in
            Toggle(p.name, isOn: Binding(get: { picked.contains(p.userId) }, set: { on in if on { picked.insert(p.userId) } else { picked.remove(p.userId) } }))
          }
          Text("Elige de \(t.rosterMin ?? 5) a \(t.rosterMax ?? 10) jugadores, todos con \(t.minAge ?? 16) años o más el día del evento. Cada uno acepta el deslinde en la app antes de jugar.")
            .font(.caption).foregroundStyle(Theme.muted)
          Button("Inscribir al equipo") { act { try await app.api.registerCrew(id, players: Array(picked)); return "Equipo inscrito. Cada jugador debe aceptar el deslinde." } }
            .buttonStyle(PrimaryButton()).disabled(picked.count < (t.rosterMin ?? 1))
        }
      }
    }
  }

  @ViewBuilder private func draftSection(_ t: Tournament, _ e: OfficialEvent, open: Bool) -> some View {
    NavigationLink { DraftRoomScreen(tournament: id, slug: e.slug) } label: {
      Text(e.draftState == "live" ? "El draft está en vivo · míralo" : e.draftState == "done" ? "Ver resultados del draft" : "Sala del draft")
    }
    .buttonStyle(e.draftState == "live" ? AnyButtonStyle(PrimaryButton()) : AnyButtonStyle(SecondaryButton()))
    if open {
      if inPool {
        Label("Estás en el draft. Los capitanes te pueden elegir.", systemImage: "checkmark.seal.fill").foregroundStyle(Theme.good)
        Button("Salir del draft", role: .destructive) { act { try await app.api.leaveDraft(id); return "Saliste del draft." } }
      } else {
        Card {
          VStack(alignment: .leading, spacing: 10) {
            Text("Inscríbete al draft").font(.headline)
            Text("No necesitas equipo. Venze nombra \(e.size) capitanes; en la noche del draft eligen a sus jugadores en vivo. Debes tener \(e.minAge ?? 16) años o más. Es gratis.")
              .font(.caption).foregroundStyle(Theme.muted)
            Picker("Posición", selection: $position) {
              Text("Cualquiera").tag("")
              ForEach(DraftPosition.all) { Text($0.name).tag($0.id) }
            }
            TextField("Tu mensaje para los capitanes", text: $pitch).padding(10).background(Theme.s2, in: RoundedRectangle(cornerRadius: 10))
            ForEach(Array(Waiver.points.enumerated()), id: \.offset) { i, p in Text("\(i + 1). \(p)").font(.caption2).foregroundStyle(Theme.muted) }
            Button("Acepto el deslinde e inscribirme") { act { try await app.api.enterDraft(id, position: position, pitch: pitch); return "¡Estás en el draft!" } }
              .buttonStyle(PrimaryButton())
          }
        }
      }
    }
  }

  // MARK: Doing

  private func handleScan(_ text: String) {
    // the venue QR opens …/e/<slug>/in?code=XXXX
    if let u = URL(string: text), let c = URLComponents(url: u, resolvingAgainstBaseURL: false)?.queryItems?.first(where: { $0.name == "code" })?.value { checkIn(c) }
    else { checkIn(text) }
  }

  private func checkIn(_ c: String) {
    guard let slug = t?.slug else { return }
    act { try await app.api.eventCheckIn(slug: slug, code: c) }
  }

  private func act(_ f: @escaping () async throws -> String) {
    message = nil
    Task {
      do { message = (text: try await f(), ok: true); Haptic.success() } catch { message = (text: VenzeError.from(error).message, ok: false); Haptic.error() }
      await load()
    }
  }

  private func load() async {
    guard let me = app.me, let r = try? await app.api.tournament(id) else { return }
    t = r.t; teams = r.teams; games = r.games
    mine = try? await app.api.myCrew(me.id)
    if r.t.official, let slug = r.t.slug {
      event = try? await app.api.officialEvent(slug: slug)
      myRoster = try? await app.api.myRoster(id, me: me.id)
      if let m = mine {
        roster = (try? await app.api.teamRoster(id, crew: m.crew.id)) ?? []
        if m.isCaptain { members = (try? await app.api.crewMembers(m.crew.id)) ?? [] }
      }
      if r.t.isDraft { inPool = (try? await app.api.draftBoard(slug: slug))?.inPool ?? false }
    }
  }
}

/// An event reached by its public address (/e/<slug>, /e/<slug>/draft), e.g. from a notification.
struct EventLink: View {
  let slug: String
  var draft = false
  @Environment(AppModel.self) private var app
  @State private var id: UUID?
  @State private var missing = false
  var body: some View {
    Group {
      if let id { if draft { DraftRoomScreen(tournament: id, slug: slug) } else { TournamentScreen(id: id) } }
      else if missing { Text("Este evento ya no está disponible.").foregroundStyle(Theme.muted).frame(maxWidth: .infinity, maxHeight: .infinity).venzeScreen() }
      else { ProgressView().tint(Theme.lime).frame(maxWidth: .infinity, maxHeight: .infinity).venzeScreen() }
    }
    .task { id = try? await app.api.officialEvent(slug: slug)?.id; missing = id == nil }
  }
}

/// The live draft: who's on the clock, the picks so far, and — for the captain whose turn it is — the players to pick.
struct DraftRoomScreen: View {
  let tournament: UUID
  let slug: String
  @Environment(AppModel.self) private var app
  @State private var board: DraftBoard?
  @State private var message: String?
  @State private var picking = false

  var body: some View {
    List {
      if let b = board {
        Section {
          VStack(alignment: .leading, spacing: 4) {
            Text(b.state == "live" ? "EN VIVO" : b.state == "done" ? "TERMINADO" : "POR EMPEZAR").font(Theme.display(26)).foregroundStyle(Theme.lime)
            if b.state == "live", let team = b.teams.first(where: { $0.id == b.onClock }) {
              Text("Elige \(team.name) · pick \(b.pickNo + 1)").font(.headline)
              if let d = b.deadline { Text(d, style: .timer).font(.caption.monospacedDigit()).foregroundStyle(Theme.muted) }
            }
            if b.myTurn { Text("¡Es tu turno! Elige un jugador abajo.").font(.subheadline.weight(.bold)).foregroundStyle(Theme.lime) }
          }
          .listRowBackground(Theme.s1)
        }
        if let m = message { Notice(text: m).listRowBackground(Color.clear) }
        Section("Equipos") {
          ForEach(b.teams) { team in
            VStack(alignment: .leading, spacing: 4) {
              HStack { Pill(text: team.tag, accent: true); Text(team.name).font(.subheadline.weight(.semibold)); Spacer(); Text(team.captain?.displayName ?? "").font(.caption).foregroundStyle(Theme.muted) }
              let picks = b.picks.filter { $0.team == team.id }
              if !picks.isEmpty { Text(picks.map { $0.player.name }.joined(separator: " · ")).font(.caption).foregroundStyle(Theme.muted) }
            }
            .listRowBackground(team.id == b.onClock ? Theme.lime.opacity(0.12) : Theme.s1)
          }
        }
        if b.state != "done" {
          Section("Jugadores disponibles · \(b.pool.count)") {
            ForEach(b.pool) { p in
              HStack {
                VStack(alignment: .leading, spacing: 2) {
                  Text(p.name).font(.subheadline.weight(.semibold))
                  Text([p.position.flatMap { pos in DraftPosition.all.first { $0.id == pos }?.name }, p.level.map { "nivel \($0)" }, p.pitch].compactMap { $0 }.joined(separator: " · "))
                    .font(.caption).foregroundStyle(Theme.muted).lineLimit(2)
                }
                Spacer()
                if b.myTurn {
                  Button("Elegir") { pick(p) }.disabled(picking)
                    .font(.subheadline.weight(.bold)).foregroundStyle(Theme.onLime).padding(.horizontal, 12).padding(.vertical, 6).background(Theme.lime, in: Capsule())
                }
              }
              .listRowBackground(Theme.s1)
            }
          }
        }
      } else { ProgressView().tint(Theme.lime).frame(maxWidth: .infinity).listRowBackground(Color.clear) }
    }
    .venzeScreen()
    .navigationTitle("Draft").navigationBarTitleDisplayMode(.inline)
    .task {
      // the board advances by itself (each call runs the clock): refresh every 2 seconds while open
      while !Task.isCancelled {
        if let b = try? await app.api.draftBoard(slug: slug) {
          if board?.pickNo != b.pickNo, board != nil { Haptic.tap() }
          board = b
        }
        try? await Task.sleep(for: .seconds(2))
      }
    }
  }

  private func pick(_ p: DraftBoard.Player) {
    picking = true; message = nil
    Task {
      do { try await app.api.draftPick(tournament, player: p.id); Haptic.success(); board = try? await app.api.draftBoard(slug: slug) }
      catch { message = VenzeError.from(error).message; Haptic.error() }
      picking = false
    }
  }
}

/// A captain organizes a tournament for teams.
struct NewTournamentSheet: View {
  var done: () -> Void
  @Environment(AppModel.self) private var app
  @Environment(\.dismiss) private var dismiss
  @State private var name = ""
  @State private var format = "5v5"
  @State private var size = 8
  @State private var pro = false
  @State private var startsOn = Date().addingTimeInterval(7 * 86400)
  @State private var court: (id: UUID, name: String)?
  @State private var picking = false
  @State private var busy = false
  @State private var message: String?

  var body: some View {
    NavigationStack {
      Form {
        Section("El torneo") {
          TextField("Nombre", text: $name)
          Picker("Formato", selection: $format) { ForEach(["3v3", "5v5", "7v7", "11v11"], id: \.self) { Text(Mode.name($0)).tag($0) } }
          Picker("Equipos", selection: $size) { ForEach([4, 8, 16], id: \.self) { Text("\($0)").tag($0) } }
          Toggle("Torneo Pro (nivel 50)", isOn: $pro).disabled((app.me?.stats.level ?? 0) < 50)
          DatePicker("Primer día", selection: $startsOn, in: Date()..., displayedComponents: .date)
          Button { picking = true } label: { HStack { Text("Cancha"); Spacer(); Text(court?.name ?? "Elegir").foregroundStyle(Theme.muted) } }.foregroundStyle(Theme.text)
        }
        Section {
          if let m = message { Notice(text: m) }
          Button {
            guard let c = court else { message = "Elige la cancha."; return }
            let f = DateFormatter(); f.locale = Locale(identifier: "en_US_POSIX"); f.dateFormat = "yyyy-MM-dd"
            busy = true
            Task {
              do { _ = try await app.api.createTournament(name: name, court: c.id, format: format, mode: pro ? "championship_pro" : "championship", size: size, startsOn: f.string(from: startsOn)); Haptic.success(); done(); dismiss() }
              catch { message = VenzeError.from(error).message; Haptic.error() }
              busy = false
            }
          } label: { Text("Crear torneo") }
          .buttonStyle(PrimaryButton(busy: busy)).disabled(busy || name.count < 3)
          .listRowBackground(Color.clear).listRowInsets(EdgeInsets())
        }
      }
      .venzeScreen()
      .navigationTitle("Nuevo torneo").navigationBarTitleDisplayMode(.inline)
      .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Cerrar") { dismiss() } } }
      .sheet(isPresented: $picking) { CourtPicker { id, n in court = (id: id, name: n) } }
    }
  }
}

/// The camera reads the venue's QR code (Apple's own scanner).
struct QRScanner: View {
  var found: (String) -> Void
  @Environment(\.dismiss) private var dismiss
  var body: some View {
    NavigationStack {
      Group {
        if DataScannerViewController.isSupported && DataScannerViewController.isAvailable {
          ScannerView(found: found).ignoresSafeArea()
        } else {
          Text("Este iPhone no puede escanear aquí. Escribe el código que está debajo del QR.").padding(30).multilineTextAlignment(.center)
        }
      }
      .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Cerrar") { dismiss() } } }
    }
  }
}

private struct ScannerView: UIViewControllerRepresentable {
  var found: (String) -> Void
  func makeCoordinator() -> Coordinator { Coordinator(found: found) }
  func makeUIViewController(context: Context) -> DataScannerViewController {
    let vc = DataScannerViewController(recognizedDataTypes: [.barcode(symbologies: [.qr])], qualityLevel: .balanced, isHighlightingEnabled: true)
    vc.delegate = context.coordinator
    // the camera starts once the scanner is on screen
    DispatchQueue.main.async { try? vc.startScanning() }
    return vc
  }
  func updateUIViewController(_ vc: DataScannerViewController, context: Context) {}
  final class Coordinator: NSObject, DataScannerViewControllerDelegate {
    let found: (String) -> Void
    var done = false
    init(found: @escaping (String) -> Void) { self.found = found }
    func dataScanner(_ scanner: DataScannerViewController, didAdd items: [RecognizedItem], allItems: [RecognizedItem]) {
      guard !done else { return }
      for case let .barcode(code) in items { if let s = code.payloadStringValue { done = true; scanner.stopScanning(); found(s); return } }
    }
  }
}
