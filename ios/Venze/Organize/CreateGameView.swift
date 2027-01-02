import SwiftUI
import MapKit
import VenzeKit

/// Organizar, the website's "Crear un partido": a photo hero, game types as chips, glass rows for court, time, type and
/// length, "¿Se paga?" as two cards, notes, playing as your team (captains), and the glowing button at the bottom.
struct CreateGameView: View {
  @Environment(AppModel.self) private var app
  @State private var court: (id: UUID, name: String)?
  @State private var picking = false
  @State private var addingCourt = false
  @State private var day = CreateGameView.nextHour()
  @State private var mode = "5v5"
  @State private var duration = 60
  @State private var ranked = true
  @State private var inviteOnly = false
  @State private var paid = false
  @State private var cost = ""
  @State private var payTo = ""
  @State private var notes = ""
  @State private var crew: MyCrew?
  @State private var asTeam = false
  @State private var teamOpen = false
  @State private var challenge: UUID?
  @State private var rivals: [Crew] = []
  @State private var busy = false
  @State private var message: String?
  @State private var created: UUID?

  var body: some View {
    NavigationStack {
      ScrollView {
        VStack(alignment: .leading, spacing: 14) {
          PhotoCard(image: "Rooftop", height: 190) {
            VStack(alignment: .leading, spacing: 6) {
              Text(t("Crea tu partido").uppercased()).font(Theme.display(44)).lineLimit(2).minimumScaleFactor(0.7)
              Text(t("Encuentra jugadores. Arma el partido.")).font(.subheadline).foregroundStyle(.white.opacity(0.85))
            }
          }

          ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
              ForEach(Mode.pickup) { m in
                Chip(text: m.id == "training" ? m.name : m.id.replacingOccurrences(of: "v", with: " v "), icon: m.id == "training" ? "figure.run" : "person.2", on: mode == m.id) { mode = m.id }
              }
            }
            .padding(.horizontal, 16)
          }
          .padding(.horizontal, -16)

          Card(padding: 0) {
            VStack(spacing: 0) {
              Button { picking = true } label: {
                row("mappin.and.ellipse", t("Cancha"), court?.name ?? t("Elige la cancha"), chevron: true)
              }
              .buttonStyle(.plain)
              Divider().overlay(Theme.line)
              HStack(spacing: 14) {
                Image(systemName: "calendar").font(.system(size: 18)).foregroundStyle(Theme.muted).frame(width: 24)
                Text(t("Día y hora")).font(.caption).foregroundStyle(Theme.muted)
                Spacer()
                DatePicker("", selection: $day, in: Date()..., displayedComponents: [.date, .hourAndMinute]).labelsHidden()
              }
              .padding(.horizontal, 16).padding(.vertical, 10)
              Divider().overlay(Theme.line)
              HStack(spacing: 14) {
                Image(systemName: "trophy").font(.system(size: 18)).foregroundStyle(Theme.muted).frame(width: 24)
                Segmented(options: [(true, t("Competitivo")), (false, t("Amistoso"))], selection: $ranked)
              }
              .padding(.horizontal, 16).padding(.vertical, 10)
              Divider().overlay(Theme.line)
              Menu {
                Picker("", selection: $duration) { ForEach([60, 90, 120], id: \.self) { Text(t("\($0) minutos")).tag($0) } }
              } label: {
                row("timer", t("Duración"), t("\(duration) minutos"), chevron: true)
              }
              .buttonStyle(.plain)
            }
          }
          Text(t("Competitivo: el que gana suma puntos extra. Amistoso: todos suman por jugar, sin bono por ganar.")).font(.caption).foregroundStyle(Theme.muted)

          Text(t("¿Se paga?")).font(.system(size: 15, weight: .semibold)).padding(.top, 6)
          HStack(spacing: 12) {
            payCard(true, "banknote", t("Con pago"), t("Se divide el costo de la cancha"))
            payCard(false, "soccerball", t("Sin pago"), t("Solo jugar, nadie paga"))
          }
          if paid {
            TextField(t("¿Cuánto cuesta la cancha?"), text: $cost).keyboardType(.decimalPad).venzeField()
            TextField(t("¿A dónde le pagan? (Yape, Plin, número…)"), text: $payTo).venzeField()
            if let share { Label(t("\(share) por jugador"), systemImage: "person.2.fill").font(.subheadline.weight(.bold)).foregroundStyle(Theme.lime) }
          }
          HStack(spacing: 4) {
            Text(t("¿No está tu cancha?")).foregroundStyle(Theme.muted)
            Button(t("Agrégala")) { addingCourt = true }.foregroundStyle(Theme.lime).fontWeight(.bold)
          }
          .font(.footnote)

          Card(padding: 0) {
            HStack(alignment: .top, spacing: 14) {
              Image(systemName: "doc.text").font(.system(size: 18)).foregroundStyle(Theme.muted).frame(width: 24).padding(.top, 2)
              VStack(alignment: .leading, spacing: 2) {
                Text(t("Notas")).font(.caption).foregroundStyle(Theme.muted)
                TextField(t("Traer chaleco oscuro · llegar 10 min antes"), text: $notes, axis: .vertical).lineLimit(1...4).font(.system(size: 16))
              }
            }
            .padding(16)
          }
          Text(t("Solo lo ven los jugadores apuntados. Venze no cobra ni toca el dinero.")).font(.caption).foregroundStyle(Theme.muted2)

          Card {
            Toggle(isOn: $inviteOnly) {
              VStack(alignment: .leading, spacing: 2) {
                Text(t("Solo con invitación")).font(.system(size: 15, weight: .semibold))
                Text(inviteOnly ? t("Solo entra quien tenga el enlace.") : t("Aparece en Partidos para todos los de tu zona.")).font(.caption).foregroundStyle(Theme.muted)
              }
            }
            .tint(Theme.lime)
          }

          if let c = crew, c.isCaptain {
            Card {
              DisclosureGroup(t("Jugar como \(c.crew.name) (opcional)"), isExpanded: $teamOpen) {
                VStack(alignment: .leading, spacing: 12) {
                  Toggle(t("Es un partido de mi equipo"), isOn: $asTeam).tint(Theme.lime)
                  if asTeam {
                    Text(t("Retar a un equipo")).font(.caption).foregroundStyle(Theme.muted)
                    Picker(t("Retar a un equipo"), selection: $challenge) {
                      Text(t("Abierto a cualquiera")).tag(UUID?.none)
                      ForEach(rivals) { Text($0.name).tag(UUID?.some($0.id)) }
                    }
                    .pickerStyle(.menu).tint(Theme.lime)
                  }
                }
                .padding(.top, 10)
              }
              .font(.system(size: 14, weight: .bold)).tint(Theme.text)
            }
          }
          Text(t("Al final, los que hicieron check-in votan quién ganó y el MVP. Cuenta lo que decide la mayoría.")).font(.caption).foregroundStyle(Theme.muted)
          if let m = message { Notice(text: m) }
        }
        .padding(.horizontal, 16)
        .padding(.bottom, 90)
      }
      .safeAreaInset(edge: .bottom) {
        Button(action: create) { Text(t("Crear partido")) }
          .buttonStyle(PrimaryButton(busy: busy, arrow: true))
          .disabled(busy)
          .padding(.horizontal, 16).padding(.bottom, 8)
      }
      .venzeScreen()
      .navigationTitle(t("Crear un partido")).navigationBarTitleDisplayMode(.inline)
      .sheet(isPresented: $picking) { CourtPicker { id, name in court = (id: id, name: name) } }
      .sheet(isPresented: $addingCourt) { AddCourtScreen { id, name in court = (id: id, name: name) } }
      .navigationDestination(item: $created) { id in GameView(id: id) }
      .venzeRoutes()
      .onAppear(perform: takeCourtFromMap)
      .onChange(of: app.organizeCourt) { takeCourtFromMap() }
      .task { await loadCrew(); takeChallenge() }
      .onChange(of: app.organizeChallenge) { takeChallenge() }
    }
  }

  private func row(_ icon: String, _ label: String, _ value: String, chevron: Bool) -> some View {
    HStack(spacing: 14) {
      Image(systemName: icon).font(.system(size: 18)).foregroundStyle(Theme.muted).frame(width: 24)
      VStack(alignment: .leading, spacing: 2) {
        Text(label).font(.caption).foregroundStyle(Theme.muted)
        Text(value).font(.system(size: 16, weight: .medium)).foregroundStyle(Theme.text).lineLimit(1)
      }
      Spacer()
      if chevron { Image(systemName: "chevron.right").font(.caption.weight(.bold)).foregroundStyle(Theme.muted2) }
    }
    .padding(.horizontal, 16).padding(.vertical, 12)
    .contentShape(Rectangle())
  }

  private func payCard(_ value: Bool, _ icon: String, _ title: String, _ sub: String) -> some View {
    let on = paid == value
    return Button { withAnimation(.snappy) { paid = value }; Haptic.tap() } label: {
      VStack(alignment: .leading, spacing: 6) {
        Image(systemName: icon).font(.system(size: 16))
        Text(title).font(.system(size: 16, weight: .bold))
        Text(sub).font(.caption).foregroundStyle(on ? Theme.onLime.opacity(0.75) : Theme.muted).multilineTextAlignment(.leading)
      }
      .foregroundStyle(on ? Theme.onLime : Theme.text)
      .frame(maxWidth: .infinity, minHeight: 92, alignment: .topLeading)
      .padding(14)
      .background { if on { RoundedRectangle(cornerRadius: 18, style: .continuous).fill(Theme.lime) } else { GlassFill().clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous)) } }
      .overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).strokeBorder(on ? Theme.lime : Theme.edge))
      .shadow(color: on ? Theme.lime.opacity(0.5) : .clear, radius: 12)
    }
    .buttonStyle(.plain)
    .accessibilityAddTraits(on ? .isSelected : [])
  }

  private var region: Region { app.me?.region ?? .of("PE") }
  private var costValue: Double? { Double(cost.replacingOccurrences(of: ",", with: ".")) }
  private var share: String? {
    guard let c = costValue, c > 0 else { return nil }
    let n = mode == "training" ? 10 : Mode.sideSize(mode) * 2
    return region.money((c / Double(n) * 2).rounded(.up) / 2)
  }

  /// "Organizar aquí" from a court on the map.
  private func takeCourtFromMap() {
    if let c = app.organizeCourt { court = (c.id, c.name); app.organizeCourt = nil }
  }

  /// "Retar a <team>" from a team's page.
  private func takeChallenge() {
    guard let id = app.organizeChallenge, crew?.isCaptain == true else { return }
    app.organizeChallenge = nil
    asTeam = true; challenge = id; teamOpen = true
  }

  private func loadCrew() async {
    guard let me = app.me, crew == nil else { return }
    crew = try? await app.api.myCrew(me.id)
    if let c = crew, c.isCaptain { rivals = (try? await app.api.challengeableCrews(mine: c)) ?? [] }
  }

  private func create() {
    guard let c = court else { message = t("Elige la cancha."); Haptic.error(); return }
    var g = VenzeAPI.NewGame(court: c.id, startsAt: day)
    g.mode = mode; g.duration = duration; g.ranked = ranked; g.inviteOnly = inviteOnly
    g.paid = paid; g.cost = costValue; g.payTo = payTo; g.notes = notes
    if asTeam, let mine = crew, mine.isCaptain { g.homeCrew = mine.crew.id; g.awayCrew = challenge }
    busy = true; message = nil
    Task {
      do {
        let id = try await app.api.createGame(g)
        Haptic.success()
        created = id
        notes = ""; cost = ""; payTo = ""
      } catch { message = VenzeError.from(error).message; Haptic.error() }
      busy = false
    }
  }

  static func nextHour() -> Date {
    let cal = Calendar.current
    let next = cal.date(byAdding: .hour, value: 2, to: Date()) ?? Date()
    return cal.date(bySettingHour: cal.component(.hour, from: next), minute: 0, second: 0, of: next) ?? next
  }
}

/// Agregar cancha (the website's /courts/new): put the pin on the court, its name, paid or free, price, sizes, surface,
/// contact, address and lights. It shows as "por confirmar" until the Venze team checks price and contact.
struct AddCourtScreen: View {
  var added: (UUID, String) -> Void
  @Environment(AppModel.self) private var app
  @Environment(\.dismiss) private var dismiss
  @State private var camera: MapCameraPosition = .userLocation(fallback: .automatic)
  @State private var center: CLLocationCoordinate2D?
  @State private var court = NewCourt(lat: 0, lng: 0)
  @State private var busy = false
  @State private var message: String?

  var body: some View {
    NavigationStack {
      ScrollView {
        VStack(alignment: .leading, spacing: 14) {
          Text(t("Comparte una cancha donde se juega. Aparece como «por confirmar» hasta que el equipo de Venze verifique precio y contacto."))
            .font(.subheadline).foregroundStyle(Theme.muted)
          ZStack {
            Map(position: $camera).onMapCameraChange(frequency: .onEnd) { ctx in center = ctx.region.center }
            Image(systemName: "mappin").font(.system(size: 34, weight: .bold)).foregroundStyle(Theme.lime)
              .shadow(color: .black.opacity(0.6), radius: 4).offset(y: -17).allowsHitTesting(false)
          }
          .frame(height: 240)
          .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
          .overlay(RoundedRectangle(cornerRadius: 20, style: .continuous).strokeBorder(Theme.edge))
          Text(t("Mueve el mapa hasta que el pin quede sobre la cancha.")).font(.caption).foregroundStyle(Theme.muted)

          label(t("Nombre")); TextField(t("Complejo Deportivo Central"), text: $court.name).venzeField()
          label(t("¿Pagada o gratis?"))
          Segmented(options: [(true, t("Pagada")), (false, t("Gratis"))], selection: $court.paid)
          Text(t("Pagada: se alquila por hora. Gratis: pública o de parque.")).font(.caption).foregroundStyle(Theme.muted2)
          if court.paid {
            label(t("Precio por hora")); TextField(t("Si es pagada"), text: $court.price).keyboardType(.decimalPad).venzeField()
          }
          label(t("Tamaños"))
          HStack(spacing: 8) {
            ForEach(["5v5", "7v7", "11v11"], id: \.self) { s in
              Chip(text: Mode.name(s), on: court.sizes.contains(s)) { if court.sizes.contains(s) { court.sizes.remove(s) } else { court.sizes.insert(s) } }
            }
          }
          label(t("Superficie"))
          Picker(t("Superficie"), selection: $court.surface) { ForEach(NewCourt.surfaces, id: \.id) { Text(tr($0.name)).tag($0.id) } }
            .pickerStyle(.menu).tint(Theme.lime)
          label(t("WhatsApp o teléfono para reservar")); TextField(t("Número con WhatsApp"), text: $court.contact).keyboardType(.phonePad).venzeField()
          label(t("Dirección o referencia")); TextField(t("Calle y número, o una referencia"), text: $court.address).venzeField()
          Toggle(t("Tiene luz para jugar de noche"), isOn: $court.lit).tint(Theme.lime).font(.system(size: 15, weight: .semibold))
          if let m = message { Notice(text: m) }
          Button(action: save) { Text(t("Agregar cancha")) }.buttonStyle(PrimaryButton(busy: busy)).disabled(busy)
        }
        .padding(16)
      }
      .venzeScreen()
      .navigationTitle(t("AGREGAR CANCHA")).navigationBarTitleDisplayMode(.inline)
      .toolbar { ToolbarItem(placement: .cancellationAction) { Button(t("Cerrar")) { dismiss() } } }
    }
  }

  private func label(_ s: String) -> some View { Text(s).font(.system(size: 13, weight: .semibold)).foregroundStyle(Theme.muted).padding(.top, 4) }

  private func save() {
    guard let c = center else { message = t("Primero pon el pin sobre la cancha."); Haptic.error(); return }
    court.lat = c.latitude; court.lng = c.longitude
    busy = true; message = nil
    Task {
      do {
        let id = try await app.api.addCourt(court)
        Haptic.success(); added(id, court.name.trimmingCharacters(in: .whitespaces)); dismiss()
      } catch { message = VenzeError.from(error).message; Haptic.error() }
      busy = false
    }
  }
}

/// Choose a court: the closest ones first.
struct CourtPicker: View {
  var pick: (UUID, String) -> Void
  @Environment(AppModel.self) private var app
  @Environment(\.dismiss) private var dismiss
  @State private var courts: [NearbyCourt] = []
  @State private var query = ""
  @State private var note: String?
  @State private var loading = true

  var body: some View {
    NavigationStack {
      List {
        if let n = note { Text(n).foregroundStyle(Theme.muted) }
        ForEach(shown) { c in
          Button { pick(c.id, c.name); Haptic.tap(); dismiss() } label: {
            HStack {
              VStack(alignment: .leading, spacing: 3) {
                Text(c.name).font(.subheadline.weight(.semibold)).foregroundStyle(Theme.text)
                Text("\(Surface.name(c.surface))\(c.lit ? t(" · con luz") : "")").font(.caption).foregroundStyle(Theme.muted)
              }
              Spacer()
              Text(Distance.text(meters: c.distanceM)).font(.caption.weight(.bold)).foregroundStyle(Theme.lime)
            }
          }
          .listRowBackground(Theme.s1)
        }
      }
      .overlay { if loading { ProgressView().tint(Theme.lime) } }
      .searchable(text: $query, prompt: t("Buscar cancha"))
      .venzeScreen()
      .navigationTitle(t("Elige la cancha"))
      .navigationBarTitleDisplayMode(.inline)
      .toolbar { ToolbarItem(placement: .cancellationAction) { Button(t("Cerrar")) { dismiss() } } }
    }
    .task { await load() }
  }

  private var shown: [NearbyCourt] {
    let q = query.trimmingCharacters(in: .whitespaces).folding(options: [.diacriticInsensitive, .caseInsensitive], locale: nil)
    return q.isEmpty ? courts : courts.filter { $0.name.folding(options: [.diacriticInsensitive, .caseInsensitive], locale: nil).contains(q) }
  }

  private func load() async {
    defer { loading = false }
    guard let l = await Location.shared.current() else {
      note = t("Activa la ubicación para ver las canchas cerca de ti, o elige una en el mapa de Partidos.")
      return
    }
    do { courts = try await app.api.nearbyCourts(lat: l.coordinate.latitude, lng: l.coordinate.longitude, km: 15) }
    catch { note = VenzeError.from(error).message }
  }
}
