import SwiftUI
import MapKit
import VenzeKit

/// A game, complete: where and when, join or leave, check in, pay, the result vote and MVP, tournament scores and
/// disputes, the tools of whoever runs it (even teams, who paid, where to pay, hand it over, cancel), the players
/// on each side, and the game chat. Same rules as the website's game page.
struct GameView: View {
  let id: UUID
  @Environment(AppModel.self) private var app
  @State private var game: Game?
  @State private var extras: GameExtras?
  @State private var busy = false
  @State private var message: (text: String, ok: Bool)?
  @State private var confirmLeave = false
  @State private var confirmCancel = false
  @State private var vote = ""
  @State private var mvp: UUID?
  @State private var home = 0
  @State private var away = 0
  @State private var disputeReason = ""
  @State private var payTo = ""
  @State private var carrier: UUID?

  var body: some View {
    ScrollView {
      if let g = game {
        VStack(alignment: .leading, spacing: 16) {
          hero(g)
          if let m = message { Notice(text: m.text, ok: m.ok) }
          actions(g)
          details(g)
          voteCard(g)
          scoreCard(g)
          organizerTools(g)
          rosters(g)
          if let me = app.me, g.has(me.id) {
            SectionTitle(text: "Chat del partido")
            ChatView(game: g.id, names: names(g), initial: extras?.messages ?? [], compact: true)
          }
        }
        .padding(16)
      } else {
        ProgressView().tint(Theme.lime).padding(.top, 80)
      }
    }
    .refreshable { await load() }
    .venzeScreen()
    .navigationTitle(game.map { Mode.name($0.mode) } ?? "Partido")
    .navigationBarTitleDisplayMode(.inline)
    .toolbar {
      if let g = game {
        ShareLink(item: VenzeConfig.page("/games/\(g.id.uuidString.lowercased())"), subject: Text("Partido en Venze"), message: Text(shareText(g)))
      }
    }
    .task { await load() }
    .confirmationDialog("¿Salir del partido?", isPresented: $confirmLeave, titleVisibility: .visible) {
      Button("Salir del partido", role: .destructive) { run { try await app.api.leave(id); return "Te saliste del partido." } }
    }
    .confirmationDialog("¿Cancelar el partido?", isPresented: $confirmCancel, titleVisibility: .visible) {
      Button("Cancelar el partido", role: .destructive) { run { try await app.api.cancelGame(id); return "Partido cancelado. Avisamos a todos." } }
    } message: { Text("Avisamos a todos los jugadores.") }
  }

  // MARK: Who and what

  private var region: Region { app.me?.region ?? .of(game?.courts?.country) }
  private func mine(_ g: Game) -> GamePlayer? { app.me.flatMap { me in g.gamePlayers.first { $0.userId == me.id } } }
  private func runsIt(_ g: Game) -> Bool { g.inCharge != nil && g.inCharge == app.me?.id }
  private func names(_ g: Game) -> [UUID: String] {
    Dictionary(g.gamePlayers.compactMap { p in p.profiles.map { (p.userId, $0.displayName) } }, uniquingKeysWith: { a, _ in a })
  }
  private func shareText(_ g: Game) -> String {
    var t = "⚽ Partido \(Mode.name(g.mode)) en \(g.courts?.name ?? "la cancha"), \(region.when(g.startsAt))."
    if let each = region.money(g.perPlayer) { t += " \(each) c/u." }
    return t + " ¿Te apuntas?"
  }

  // MARK: Sections

  private func hero(_ g: Game) -> some View {
    VStack(alignment: .leading, spacing: 6) {
      HStack {
        Text(region.dayLabel(g.startsAt).uppercased()).font(.caption.weight(.bold)).tracking(1.4).foregroundStyle(Theme.lime)
        Spacer()
        Pill(text: g.voting() && g.status != "confirmed" ? "Votando" : g.statusLabel, accent: g.status == "scheduled")
      }
      Text(region.when(g.startsAt).components(separatedBy: " · ").last ?? "").font(Theme.display(54, italic: false))
      Text(g.courts?.name ?? "Cancha").font(.title3.weight(.semibold))
      if let d = g.courts?.district { Text(d).font(.subheadline).foregroundStyle(Theme.muted) }
      if !g.isTraining, ["confirmed", "played"].contains(g.status) {
        let score = g.homeScore.flatMap { h in g.awayScore.map { "\(h)–\($0)" } }
        Card {
          VStack(alignment: .leading, spacing: 4) {
            Text(score ?? (g.result == "draw" ? "EMPATE" : g.result == "home" ? "GANA \(g.homeName)" : g.result == "away" ? "GANA \(g.awayName)" : "SIN GANADOR"))
              .font(Theme.display(34, italic: false)).foregroundStyle(Theme.lime)
            if g.status == "played" { Text("No hubo mayoría en la votación: el partido cuenta, sin ganador.").font(.caption).foregroundStyle(Theme.muted) }
            if let e = extras?.earned, e != 0 { Text("Ganaste \(e) puntos en este partido.").font(.subheadline.weight(.semibold)) }
          }
        }
      }
    }
  }

  @ViewBuilder private func actions(_ g: Game) -> some View {
    let me = mine(g)
    VStack(spacing: 10) {
      if let me {
        if me.checkedInAt != nil {
          Label("Check-in listo", systemImage: "checkmark.seal.fill").font(.headline).foregroundStyle(Theme.good)
            .frame(maxWidth: .infinity, minHeight: 50).background(Theme.s2, in: Capsule())
        } else if ["scheduled", "awaiting"].contains(g.status) {
          if g.checkInOpen() {
            Button { checkIn() } label: { Label("Hacer check-in en la cancha", systemImage: "location.fill") }
              .buttonStyle(PrimaryButton(busy: busy)).disabled(busy)
          } else {
            Label("Estás dentro · el check-in abre 30 min antes", systemImage: "checkmark.circle.fill")
              .font(.subheadline.weight(.semibold)).foregroundStyle(Theme.lime)
              .frame(maxWidth: .infinity, minHeight: 50).background(Theme.s2, in: Capsule())
          }
        }
        if g.status == "scheduled", g.inCharge != app.me?.id {
          Button("Salir del partido") { confirmLeave = true }.font(.subheadline.weight(.semibold)).foregroundStyle(Theme.bad)
        }
      } else if g.status == "scheduled" {
        Button { run { try await app.api.join(id); return "¡Estás dentro!" } } label: { Text(g.isFull ? "Lleno" : "Unirme al partido") }
          .buttonStyle(PrimaryButton(busy: busy)).disabled(busy || g.isFull)
      }
      if g.status == "scheduled", me != nil || runsIt(g) {
        Link(destination: whatsapp(shareText(g) + " " + VenzeConfig.page("/games/\(g.id.uuidString.lowercased())").absoluteString)) {
          Label("Compartir por WhatsApp", systemImage: "square.and.arrow.up")
        }
        .buttonStyle(SecondaryButton())
      }
    }
  }

  private func whatsapp(_ text: String) -> URL {
    URL(string: "https://wa.me/?text=" + (text.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? ""))!
  }

  private func details(_ g: Game) -> some View {
    Card {
      VStack(alignment: .leading, spacing: 12) {
        row("figure.soccer", "Tipo", "\(Mode.name(g.mode)) · \(g.ranked ? "Por puntos" : "Amistoso")")
        row("clock", "Duración", "\(g.durationMin) min")
        if let total = g.costTotal, total > 0 {
          row("banknote", "Cancha", "\(region.money(total) ?? "") · \(region.money(g.perPlayer) ?? "") c/u")
          if mine(g) != nil {
            row("creditcard", "Pagar a", extras?.payTo.flatMap { $0.isEmpty ? nil : $0 } ?? "Coordina el pago con quien lleva el partido.")
          }
        } else {
          row("gift", "Costo", "Gratis")
        }
        if let n = g.notes, !n.isEmpty { row("text.bubble", "Notas", n) }
        if let c = g.courts {
          Button { directions(c) } label: { Label("Cómo llegar", systemImage: "arrow.triangle.turn.up.right.diamond.fill").font(.subheadline.weight(.semibold)) }
            .padding(.top, 4)
        }
      }
    }
  }

  private func row(_ icon: String, _ label: String, _ value: String) -> some View {
    HStack(alignment: .top, spacing: 12) {
      Image(systemName: icon).foregroundStyle(Theme.lime).frame(width: 22)
      Text(label).foregroundStyle(Theme.muted).frame(width: 78, alignment: .leading)
      Text(value).frame(maxWidth: .infinity, alignment: .leading)
    }
    .font(.subheadline)
  }

  /// Who won and the MVP: only players who checked in vote; decided when half of them agree.
  @ViewBuilder private func voteCard(_ g: Game) -> some View {
    if g.voting(), let me = mine(g) {
      if me.checkedInAt != nil, me.side != "scorekeeper" {
        let myVote = extras?.votes.first { $0.userId == me.userId }
        Card {
          VStack(alignment: .leading, spacing: 12) {
            Text(myVote == nil ? "¿Quién ganó?" : "Tu voto (puedes cambiarlo)").font(.headline)
            Picker("Resultado", selection: $vote) {
              Text(g.homeName).tag("home"); Text("Empate").tag("draw"); Text(g.awayName).tag("away")
            }
            .pickerStyle(.segmented)
            Picker("MVP del partido", selection: $mvp) {
              Text("Nadie en especial").tag(UUID?.none)
              ForEach(g.checkedIn.filter { $0.userId != me.userId }) { p in Text(p.profiles?.displayName ?? "Jugador").tag(Optional(p.userId)) }
            }
            Button {
              guard !vote.isEmpty else { message = ("Elige quién ganó.", false); return }
              run { try await app.api.vote(id, result: vote, mvp: mvp) ? "¡Listo! La mayoría coincide: resultado definido." : "Voto guardado. Falta que vote más gente." }
            } label: { Text(myVote == nil ? "Votar" : "Cambiar voto") }
            .buttonStyle(PrimaryButton(busy: busy)).disabled(busy)
            if let x = extras {
              Text("Votos: \(g.homeName) \(x.tally("home")) · Empate \(x.tally("draw")) · \(g.awayName) \(x.tally("away")). Se decide cuando \(g.votesNeeded) de \(g.checkedIn.count) coinciden.")
                .font(.caption).foregroundStyle(Theme.muted)
            }
          }
        }
      } else {
        Text("Solo votan los que hicieron check-in en la cancha.").font(.footnote).foregroundStyle(Theme.muted).frame(maxWidth: .infinity)
      }
    }
  }

  /// Tournament games: the captains report the score; if the reports don't match it goes to the Venze team.
  @ViewBuilder private func scoreCard(_ g: Game) -> some View {
    if !g.isPickup {
      let me = mine(g)
      let kicked = Date() >= g.startsAt
      let first = extras?.reports.first
      let myReport = extras?.reports.first { $0.reporter == app.me?.id }
      if let me, me.checkedInAt != nil, me.captain == true, kicked, ["scheduled", "awaiting"].contains(g.status) {
        Card {
          VStack(alignment: .leading, spacing: 12) {
            if g.status == "awaiting", let first, myReport == nil {
              Text("El otro capitán reportó \(first.homeScore)–\(first.awayScore)").font(.headline)
              Button { report(first.homeScore, first.awayScore) } label: { Text("Confirmar \(first.homeScore)–\(first.awayScore)") }
                .buttonStyle(PrimaryButton(busy: busy))
            } else {
              Text(myReport.map { "Reportaste \($0.homeScore)–\($0.awayScore). ¿Cambiarlo?" } ?? "Reporta el marcador final").font(.headline)
            }
            HStack {
              Stepper("\(g.homeName): \(home)", value: $home, in: 0...50)
            }
            Stepper("\(g.awayName): \(away)", value: $away, in: 0...50)
            Button { report(home, away) } label: { Text("Enviar marcador") }.buttonStyle(SecondaryButton())
          }
        }
        if g.status == "awaiting" {
          Card {
            VStack(alignment: .leading, spacing: 10) {
              Text("¿El marcador reportado está mal?").font(.headline)
              TextField("Cuéntanos qué pasó", text: $disputeReason, axis: .vertical).lineLimit(2...4)
              Button("Enviar reclamo") { run { try await app.api.dispute(id, reason: disputeReason); return "Reclamo enviado." } }
                .buttonStyle(SecondaryButton()).disabled(disputeReason.trimmingCharacters(in: .whitespaces).count < 5)
            }
          }
        }
      }
      if g.status == "disputed" { Text("Los reportes no coinciden. El equipo de Venze lo revisa.").font(.footnote).foregroundStyle(Theme.muted) }
    }
  }

  private func report(_ h: Int, _ a: Int) {
    run {
      switch try await app.api.reportScore(id, home: h, away: a, tiebreak: nil) {
      case "confirmed": return "Confirmado. Los puntos ya están."
      case "disputed": return "Los reportes no coinciden. Pasa a revisión."
      default: return "Enviado. Falta que confirme el otro capitán."
      }
    }
  }

  /// Whoever runs the game: even teams, who paid, where to pay, hand it over, cancel.
  @ViewBuilder private func organizerTools(_ g: Game) -> some View {
    let founder = g.createdBy == app.me?.id
    if g.isPickup, g.status == "scheduled", runsIt(g) || (founder && g.carrier != nil) {
      SectionTitle(text: "Lo llevas tú")
      if runsIt(g), !g.isTraining {
        Card {
          VStack(alignment: .leading, spacing: 10) {
            Text("Reparte a los \(g.side("home").count + g.side("away").count) jugadores en dos equipos parejos según su nivel.\(g.teamsAt != nil ? " Ya los armaste; puedes volver a hacerlo." : "")")
              .font(.subheadline).foregroundStyle(Theme.muted)
            Button(g.teamsAt != nil ? "Volver a armar" : "Armar equipos parejos") { run { try await app.api.makeTeams(id); return "Equipos armados por nivel." } }
              .buttonStyle(SecondaryButton())
          }
        }
        if (g.costTotal ?? 0) > 0 {
          Card {
            VStack(alignment: .leading, spacing: 10) {
              Text("Quién pagó").font(.headline)
              ForEach(g.gamePlayers.filter { $0.side != "scorekeeper" }) { p in
                Toggle(p.profiles?.displayName ?? "Jugador", isOn: Binding(get: { p.paid == true }, set: { on in
                  run { try await app.api.setPaid(id, user: p.userId, paid: on); return "" }
                }))
              }
              TextField("Cómo te pagan (Yape, Plin, número…)", text: $payTo)
                .padding(10).background(Theme.s2, in: RoundedRectangle(cornerRadius: 12))
              Button("Guardar dónde pagar") { run { try await app.api.setPayTo(id, payTo: payTo); return "Guardado." } }.buttonStyle(SecondaryButton())
            }
          }
        }
      }
      Card {
        VStack(alignment: .leading, spacing: 10) {
          Text("Quién lleva el partido").font(.headline)
          Text("Pásaselo a un jugador que esté en el partido: arma los equipos, dice dónde pagar y marca quién pagó.\(founder ? " Puedes recuperarlo cuando quieras." : "")")
            .font(.caption).foregroundStyle(Theme.muted)
          Picker("Lo lleva", selection: $carrier) {
            Text(founder ? "Yo (quien organizó)" : "Quien organizó").tag(UUID?.none)
            ForEach(g.gamePlayers.filter { $0.userId != g.createdBy && $0.side != "scorekeeper" }) { p in
              Text(p.profiles?.displayName ?? "Jugador").tag(Optional(p.userId))
            }
          }
          Button("Guardar") {
            run { try await app.api.setCarrier(id, user: carrier); return carrier == nil ? "Vuelves a llevar el partido." : "Listo: ahora lo lleva otro jugador." }
          }
          .buttonStyle(SecondaryButton())
        }
      }
      if runsIt(g) {
        Button("Cancelar el partido", role: .destructive) { confirmCancel = true }.frame(maxWidth: .infinity)
      }
    }
  }

  private func rosters(_ g: Game) -> some View {
    VStack(alignment: .leading, spacing: 10) {
      if g.isTraining {
        roster("Jugadores · \(g.playerCount)", g.gamePlayers, g)
      } else {
        roster("\(g.homeName) · \(g.side("home").count)/\(g.sideSize)", g.side("home"), g)
        roster("\(g.awayName) · \(g.side("away").count)/\(g.sideSize)", g.side("away"), g)
        let rest = g.gamePlayers.filter { !["home", "away"].contains($0.side ?? "") }
        if !rest.isEmpty { roster("Por repartir · \(rest.count)", rest, g) }
      }
    }
  }

  private func roster(_ title: String, _ players: [GamePlayer], _ g: Game) -> some View {
    VStack(alignment: .leading, spacing: 8) {
      SectionTitle(text: title)
      if players.isEmpty { Text("Todavía nadie.").font(.subheadline).foregroundStyle(Theme.muted) }
      ForEach(players) { p in
        NavigationLink { PlayerView(handle: p.profiles?.handle ?? "") } label: {
          HStack(spacing: 12) {
            AvatarCircle(url: nil, name: p.profiles?.displayName ?? "?", size: 38, avatar: p.profiles?.avatar)
            VStack(alignment: .leading, spacing: 2) {
              Text(p.profiles?.displayName ?? "Jugador").font(.subheadline.weight(.semibold))
              Text("@\(p.profiles?.handle ?? "")").font(.caption).foregroundStyle(Theme.muted)
            }
            Spacer()
            if p.captain == true { Pill(text: "Capitán") }
            if p.userId == g.inCharge { Pill(text: "Lo lleva") }
            if p.paid == true { Image(systemName: "banknote.fill").foregroundStyle(Theme.good) }
            if p.checkedInAt != nil { Image(systemName: "checkmark.seal.fill").foregroundStyle(Theme.good) }
          }
        }
        .buttonStyle(.plain)
      }
    }
  }

  // MARK: Loading and doing

  private func load() async {
    do {
      game = try await app.api.game(id)
      if let g = game, let me = app.me {
        extras = try? await app.api.gameExtras(id, me: me.id, tournament: !g.isPickup)
        if let v = extras?.votes.first(where: { $0.userId == me.id }) { vote = v.result; mvp = v.mvp }
        payTo = extras?.payTo ?? ""
        carrier = g.carrier
      }
    } catch { message = (VenzeError.from(error).message, false) }
  }

  private func run(_ action: @escaping () async throws -> String) {
    busy = true; message = nil
    Task {
      do { let ok = try await action(); if !ok.isEmpty { message = (ok, true) }; Haptic.success(); await load() }
      catch { message = (VenzeError.from(error).message, false); Haptic.error(); await load() }
      busy = false
    }
  }

  private func checkIn() {
    run {
      guard let loc = await Location.shared.current() else { throw VenzeError("Permite la ubicación para hacer check-in. Se usa una sola vez, ahora.") }
      let m = try await app.api.checkIn(id, lat: loc.coordinate.latitude, lng: loc.coordinate.longitude)
      return "Check-in listo · a \(m) m de la cancha"
    }
  }

  private func directions(_ c: Court) {
    let item = MKMapItem(placemark: MKPlacemark(coordinate: CLLocationCoordinate2D(latitude: c.lat, longitude: c.lng)))
    item.name = c.name
    item.openInMaps(launchOptions: [MKLaunchOptionsDirectionsModeKey: MKLaunchOptionsDirectionsModeDefault])
  }
}
