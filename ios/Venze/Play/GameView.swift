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
            SectionTitle(text: t("Chat del partido"))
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
    .navigationBarTitleDisplayMode(.inline)
    .toolbar {
      if let g = game {
        ShareLink(item: VenzeConfig.page("/games/\(g.id.uuidString.lowercased())"), subject: Text(t("Partido en Venze")), message: Text(shareText(g)))
      }
    }
    .task { await load() }
    .confirmationDialog(t("¿Salir del partido?"), isPresented: $confirmLeave, titleVisibility: .visible) {
      Button(t("Salir del partido"), role: .destructive) { run { try await app.api.leave(id); return t("Te saliste del partido.") } }
    }
    .confirmationDialog(t("¿Cancelar el partido?"), isPresented: $confirmCancel, titleVisibility: .visible) {
      Button(t("Cancelar el partido"), role: .destructive) { run { try await app.api.cancelGame(id); return t("Partido cancelado. Avisamos a todos.") } }
    } message: { Text(t("Avisamos a todos los jugadores.")) }
  }

  // MARK: Who and what

  private var region: Region { app.me?.region ?? .of(game?.courts?.country) }
  private func mine(_ g: Game) -> GamePlayer? { app.me.flatMap { me in g.gamePlayers.first { $0.userId == me.id } } }
  private func runsIt(_ g: Game) -> Bool { g.inCharge != nil && g.inCharge == app.me?.id }
  private func names(_ g: Game) -> [UUID: String] {
    Dictionary(g.gamePlayers.compactMap { p in p.profiles.map { (p.userId, $0.displayName) } }, uniquingKeysWith: { a, _ in a })
  }
  private func shareText(_ g: Game) -> String {
    var tt = t("⚽ Partido \(Mode.name(g.mode)) en \(g.courts?.name ?? t("la cancha")), \(region.when(g.startsAt)).")
    if let each = region.money(g.perPlayer) { tt += t(" \(each) c/u.") }
    return tt + t(" ¿Te apuntas?")
  }

  // MARK: Sections

  /// The website's game header: the format as a big title with the status, then a scoreboard card with both sides,
  /// the score (or VS before the result), when, how long, where, and what it costs.
  private func hero(_ g: Game) -> some View {
    let decided = !g.isTraining && ["confirmed", "played"].contains(g.status)
    let score = g.homeScore.flatMap { h in g.awayScore.map { (h, $0) } }
    return VStack(alignment: .leading, spacing: 14) {
      HStack(alignment: .firstTextBaseline) {
        Text(Mode.name(g.mode).uppercased()).font(Theme.display(44)).accessibilityAddTraits(.isHeader)
        Spacer()
        Pill(text: g.voting() && g.status != "confirmed" ? t("Votando") : g.statusLabel, accent: g.status == "scheduled")
      }
      Card(padding: 18, tier: true) {
        VStack(spacing: 14) {
          if g.isTraining {
            Text(t("Entrenamiento").uppercased()).font(Theme.display(34)).frame(maxWidth: .infinity)
          } else {
            HStack(alignment: .center, spacing: 8) {
              side(g.home, g.homeName, lead: true)
              Group {
                if decided, let (h, a) = score {
                  Text("\(h)–\(a)").font(.system(size: 64, weight: .black).width(.condensed)).italic().foregroundStyle(Theme.lime)
                    .shadow(color: Theme.lime.opacity(0.5), radius: 14).minimumScaleFactor(0.5).lineLimit(1)
                } else if decided {
                  Text(g.result == "draw" ? t("EMPATE") : g.status == "played" ? t("SIN GANADOR") : t("FINAL")).font(Theme.display(26)).foregroundStyle(Theme.lime)
                } else {
                  Text(verbatim: "VS").font(Theme.display(40)).foregroundStyle(Theme.muted)
                }
              }
              .frame(minWidth: 110)
              side(g.away, g.awayName, lead: false)
            }
          }
          if decided, score == nil, g.result == "home" || g.result == "away" {
            Text(g.result == "home" ? t("GANA \(g.homeName)") : t("GANA \(g.awayName)")).font(Theme.display(22)).foregroundStyle(Theme.lime)
          }
          HStack(spacing: 6) {
            Image(systemName: "clock")
            Text("\(region.when(g.startsAt)) · \(g.durationMin) min")
            if let c = g.courts {
              Text("·")
              Button { directions(c) } label: { Label(c.name, systemImage: "mappin").underline() }.buttonStyle(.plain)
            }
          }
          .font(.system(size: 13)).foregroundStyle(Theme.muted).lineLimit(2).multilineTextAlignment(.center)
          if let total = g.costTotal, total > 0 {
            let all = region.money(total) ?? ""
            let each = region.money(g.perPlayer) ?? ""
            (Text(t("Cancha \(all)")) + Text(" · ") + Text(t("\(each) c/u")).foregroundColor(Theme.lime))
              .font(.system(size: 15, weight: .bold))
          } else {
            Text(t("Gratis")).font(.system(size: 15, weight: .bold)).foregroundStyle(Theme.lime)
          }
          if g.status == "played" { Text(t("No hubo mayoría en la votación: el partido cuenta, sin ganador.")).font(.caption).foregroundStyle(Theme.muted).multilineTextAlignment(.center) }
          if let e = extras?.earned, e != 0 { Text(t("Ganaste \(e) puntos en este partido.")).font(.subheadline.weight(.semibold)).foregroundStyle(Theme.lime) }
        }
        .frame(maxWidth: .infinity)
      }
    }
  }

  /// One side of the scoreboard: its crest (the team's tag, or its initial) and name; the home side is lime.
  private func side(_ crew: Game.CrewRef?, _ name: String, lead: Bool) -> some View {
    VStack(spacing: 8) {
      Text(crew?.tag ?? String(name.split(separator: " ").last?.prefix(1) ?? "?").uppercased())
        .font(Theme.display(22, italic: false)).foregroundStyle(lead ? Theme.onLime : Theme.text)
        .frame(width: 62, height: 62)
        .background(lead ? AnyShapeStyle(Theme.lime) : AnyShapeStyle(Theme.s2), in: RoundedRectangle(cornerRadius: 16, style: .continuous))
        .shadow(color: lead ? Theme.lime.opacity(0.45) : .clear, radius: 10)
      Text(name).font(.system(size: 13, weight: .bold)).lineLimit(1).truncationMode(.tail)
    }
    .frame(maxWidth: .infinity)
  }

  @ViewBuilder private func actions(_ g: Game) -> some View {
    let me = mine(g)
    VStack(spacing: 10) {
      if let me {
        if me.checkedInAt != nil {
          Label(t("Check-in listo"), systemImage: "checkmark.seal.fill").font(.headline).foregroundStyle(Theme.good)
            .frame(maxWidth: .infinity, minHeight: 50).background(Theme.s2, in: Capsule())
        } else if ["scheduled", "awaiting"].contains(g.status) {
          if g.checkInOpen() {
            Button { checkIn() } label: { Label(t("Hacer check-in en la cancha"), systemImage: "location.fill") }
              .buttonStyle(PrimaryButton(busy: busy)).disabled(busy)
          } else {
            Label(t("Estás dentro · el check-in abre 30 min antes"), systemImage: "checkmark.circle.fill")
              .font(.subheadline.weight(.semibold)).foregroundStyle(Theme.lime)
              .frame(maxWidth: .infinity, minHeight: 50).background(Theme.s2, in: Capsule())
          }
        }
        if g.status == "scheduled", g.inCharge != app.me?.id {
          Button(t("Salir del partido")) { confirmLeave = true }.font(.subheadline.weight(.semibold)).foregroundStyle(Theme.bad)
        }
      } else if g.status == "scheduled" {
        Button { run { try await app.api.join(id); return t("¡Estás dentro!") } } label: { Text(g.isFull ? t("Lleno") : t("Unirme al partido")) }
          .buttonStyle(PrimaryButton(busy: busy)).disabled(busy || g.isFull)
      }
      if g.status == "scheduled", me != nil || runsIt(g) {
        Link(destination: whatsapp(shareText(g) + " " + VenzeConfig.page("/games/\(g.id.uuidString.lowercased())").absoluteString)) {
          Label(t("Compartir por WhatsApp"), systemImage: "square.and.arrow.up")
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
        row("figure.soccer", t("Tipo"), "\(Mode.name(g.mode)) · \(g.ranked ? t("Por puntos") : t("Amistoso"))")
        row("clock", t("Duración"), t("\(g.durationMin) min"))
        if let total = g.costTotal, total > 0 {
          row("banknote", t("Cancha"), t("\(region.money(total) ?? "") · \(region.money(g.perPlayer) ?? "") c/u"))
          if mine(g) != nil {
            row("creditcard", t("Pagar a"), extras?.payTo.flatMap { $0.isEmpty ? nil : $0 } ?? t("Coordina el pago con quien lleva el partido."))
          }
        } else {
          row("gift", t("Costo"), t("Gratis"))
        }
        if let n = g.notes, !n.isEmpty { row("text.bubble", t("Notas"), n) }
        if let c = g.courts {
          Button { directions(c) } label: { Label(t("Cómo llegar"), systemImage: "arrow.triangle.turn.up.right.diamond.fill").font(.subheadline.weight(.semibold)) }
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
            Text(myVote == nil ? t("¿Quién ganó?") : t("Tu voto (puedes cambiarlo)")).font(.headline)
            Picker(t("Resultado"), selection: $vote) {
              Text(g.homeName).tag("home"); Text(t("Empate")).tag("draw"); Text(g.awayName).tag("away")
            }
            .pickerStyle(.segmented)
            Picker(t("MVP del partido"), selection: $mvp) {
              Text(t("Nadie en especial")).tag(UUID?.none)
              ForEach(g.checkedIn.filter { $0.userId != me.userId }) { p in Text(p.profiles?.displayName ?? t("Jugador")).tag(Optional(p.userId)) }
            }
            Button {
              guard !vote.isEmpty else { message = (t("Elige quién ganó."), false); return }
              run { try await app.api.vote(id, result: vote, mvp: mvp) ? t("¡Listo! La mayoría coincide: resultado definido.") : t("Voto guardado. Falta que vote más gente.") }
            } label: { Text(myVote == nil ? t("Votar") : t("Cambiar voto")) }
            .buttonStyle(PrimaryButton(busy: busy)).disabled(busy)
            if let x = extras {
              Text(t("Votos: \(g.homeName) \(x.tally("home")) · Empate \(x.tally("draw")) · \(g.awayName) \(x.tally("away")). Se decide cuando \(g.votesNeeded) de \(g.checkedIn.count) coinciden."))
                .font(.caption).foregroundStyle(Theme.muted)
            }
          }
        }
      } else {
        Text(t("Solo votan los que hicieron check-in en la cancha.")).font(.footnote).foregroundStyle(Theme.muted).frame(maxWidth: .infinity)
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
              Text(t("El otro capitán reportó \(first.homeScore)–\(first.awayScore)")).font(.headline)
              Button { report(first.homeScore, first.awayScore) } label: { Text(t("Confirmar \(first.homeScore)–\(first.awayScore)")) }
                .buttonStyle(PrimaryButton(busy: busy))
            } else {
              Text(myReport.map { t("Reportaste \($0.homeScore)–\($0.awayScore). ¿Cambiarlo?") } ?? t("Reporta el marcador final")).font(.headline)
            }
            HStack {
              Stepper("\(g.homeName): \(home)", value: $home, in: 0...50)
            }
            Stepper("\(g.awayName): \(away)", value: $away, in: 0...50)
            Button { report(home, away) } label: { Text(t("Enviar marcador")) }.buttonStyle(SecondaryButton())
          }
        }
        if g.status == "awaiting" {
          Card {
            VStack(alignment: .leading, spacing: 10) {
              Text(t("¿El marcador reportado está mal?")).font(.headline)
              TextField(t("Cuéntanos qué pasó"), text: $disputeReason, axis: .vertical).lineLimit(2...4)
              Button(t("Enviar reclamo")) { run { try await app.api.dispute(id, reason: disputeReason); return t("Reclamo enviado.") } }
                .buttonStyle(SecondaryButton()).disabled(disputeReason.trimmingCharacters(in: .whitespaces).count < 5)
            }
          }
        }
      }
      if g.status == "disputed" { Text(t("Los reportes no coinciden. El equipo de Venze lo revisa.")).font(.footnote).foregroundStyle(Theme.muted) }
    }
  }

  private func report(_ h: Int, _ a: Int) {
    run {
      switch try await app.api.reportScore(id, home: h, away: a, tiebreak: nil) {
      case "confirmed": return t("Confirmado. Los puntos ya están.")
      case "disputed": return t("Los reportes no coinciden. Pasa a revisión.")
      default: return t("Enviado. Falta que confirme el otro capitán.")
      }
    }
  }

  /// Whoever runs the game: even teams, who paid, where to pay, hand it over, cancel.
  @ViewBuilder private func organizerTools(_ g: Game) -> some View {
    let founder = g.createdBy == app.me?.id
    if g.isPickup, g.status == "scheduled", runsIt(g) || (founder && g.carrier != nil) {
      SectionTitle(text: t("Lo llevas tú"))
      if runsIt(g), !g.isTraining {
        Card {
          VStack(alignment: .leading, spacing: 10) {
            Text(t("Reparte a los \(g.side("home").count + g.side("away").count) jugadores en dos equipos parejos según su nivel.\(g.teamsAt != nil ? t(" Ya los armaste; puedes volver a hacerlo.") : "")"))
              .font(.subheadline).foregroundStyle(Theme.muted)
            Button(g.teamsAt != nil ? t("Volver a armar") : t("Armar equipos parejos")) { run { try await app.api.makeTeams(id); return t("Equipos armados por nivel.") } }
              .buttonStyle(SecondaryButton())
          }
        }
        if (g.costTotal ?? 0) > 0 {
          Card {
            VStack(alignment: .leading, spacing: 10) {
              Text(t("Quién pagó")).font(.headline)
              ForEach(g.gamePlayers.filter { $0.side != "scorekeeper" }) { p in
                Toggle(p.profiles?.displayName ?? t("Jugador"), isOn: Binding(get: { p.paid == true }, set: { on in
                  run { try await app.api.setPaid(id, user: p.userId, paid: on); return "" }
                }))
              }
              TextField(t("Cómo te pagan (Yape, Plin, número…)"), text: $payTo)
                .padding(10).background(Theme.s2, in: RoundedRectangle(cornerRadius: 12))
              Button(t("Guardar dónde pagar")) { run { try await app.api.setPayTo(id, payTo: payTo); return t("Guardado.") } }.buttonStyle(SecondaryButton())
            }
          }
        }
      }
      Card {
        VStack(alignment: .leading, spacing: 10) {
          Text(t("Quién lleva el partido")).font(.headline)
          Text(t("Pásaselo a un jugador que esté en el partido: arma los equipos, dice dónde pagar y marca quién pagó.\(founder ? t(" Puedes recuperarlo cuando quieras.") : "")"))
            .font(.caption).foregroundStyle(Theme.muted)
          Picker(t("Lo lleva"), selection: $carrier) {
            Text(founder ? t("Yo (quien organizó)") : t("Quien organizó")).tag(UUID?.none)
            ForEach(g.gamePlayers.filter { $0.userId != g.createdBy && $0.side != "scorekeeper" }) { p in
              Text(p.profiles?.displayName ?? t("Jugador")).tag(Optional(p.userId))
            }
          }
          Button(t("Guardar")) {
            run { try await app.api.setCarrier(id, user: carrier); return carrier == nil ? t("Vuelves a llevar el partido.") : t("Listo: ahora lo lleva otro jugador.") }
          }
          .buttonStyle(SecondaryButton())
        }
      }
      if runsIt(g) {
        Button(t("Cancelar el partido"), role: .destructive) { confirmCancel = true }.frame(maxWidth: .infinity)
      }
    }
  }

  private func rosters(_ g: Game) -> some View {
    VStack(alignment: .leading, spacing: 10) {
      if g.isTraining {
        roster(t("Jugadores · \(g.playerCount)"), g.gamePlayers, g)
      } else {
        roster("\(g.homeName) · \(g.side("home").count)/\(g.sideSize)", g.side("home"), g)
        roster("\(g.awayName) · \(g.side("away").count)/\(g.sideSize)", g.side("away"), g)
        let rest = g.gamePlayers.filter { !["home", "away"].contains($0.side ?? "") }
        if !rest.isEmpty { roster(t("Por repartir · \(rest.count)"), rest, g) }
      }
    }
  }

  private func roster(_ title: String, _ players: [GamePlayer], _ g: Game) -> some View {
    VStack(alignment: .leading, spacing: 8) {
      SectionTitle(text: title)
      Card(padding: 0) {
        VStack(spacing: 0) {
          if players.isEmpty { Text(t("Todavía nadie.")).font(.subheadline).foregroundStyle(Theme.muted).padding(14).frame(maxWidth: .infinity, alignment: .leading) }
          ForEach(players) { p in
            NavigationLink { PlayerView(handle: p.profiles?.handle ?? "") } label: {
              HStack(spacing: 12) {
                AvatarCircle(url: nil, name: p.profiles?.displayName ?? "?", size: 38, avatar: p.profiles?.avatar)
                (Text(p.profiles?.displayName ?? t("Jugador")).font(.system(size: 15, weight: .bold)).foregroundColor(Theme.text)
                 + Text(p.userId == g.inCharge ? " · " + t("lleva el partido") : "").font(.caption).foregroundColor(Theme.muted))
                  .lineLimit(1)
                Spacer()
                if p.captain == true { Pill(text: t("Capitán")) }
                if p.paid == true { Image(systemName: "banknote.fill").foregroundStyle(Theme.good).accessibilityLabel(t("Pagó")) }
                if p.checkedInAt != nil { Image(systemName: "checkmark").font(.system(size: 14, weight: .bold)).foregroundStyle(Theme.lime).accessibilityLabel(t("Check-in listo")) }
              }
              .padding(.horizontal, 14).padding(.vertical, 11)
            }
            .buttonStyle(.plain)
            if p.id != players.last?.id { Divider().overlay(Theme.edge) }
          }
        }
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
      guard let loc = await Location.shared.current() else { throw VenzeError(t("Permite la ubicación para hacer check-in. Se usa una sola vez, ahora.")) }
      let m = try await app.api.checkIn(id, lat: loc.coordinate.latitude, lng: loc.coordinate.longitude)
      return t("Check-in listo · a \(m) m de la cancha")
    }
  }

  private func directions(_ c: Court) {
    let item = MKMapItem(placemark: MKPlacemark(coordinate: CLLocationCoordinate2D(latitude: c.lat, longitude: c.lng)))
    item.name = c.name
    item.openInMaps(launchOptions: [MKLaunchOptionsDirectionsModeKey: MKLaunchOptionsDirectionsModeDefault])
  }
}
