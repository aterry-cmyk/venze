import SwiftUI
import VenzeKit

/// Organizar: a game at a court, with what the court costs and where to send your share (same rules as the website).
struct CreateGameView: View {
  @Environment(AppModel.self) private var app
  @State private var court: (id: UUID, name: String)?
  @State private var picking = false
  @State private var day = CreateGameView.nextHour()
  @State private var mode = "5v5"
  @State private var duration = 60
  @State private var ranked = true
  @State private var inviteOnly = false
  @State private var paid = false
  @State private var cost = ""
  @State private var payTo = ""
  @State private var notes = ""
  @State private var busy = false
  @State private var message: String?
  @State private var created: UUID?

  var body: some View {
    NavigationStack {
      Form {
        Section {
          Button { picking = true } label: {
            HStack {
              Image(systemName: "mappin.circle.fill").font(.title2).foregroundStyle(Theme.lime)
              VStack(alignment: .leading, spacing: 2) {
                Text(court?.name ?? t("Elige la cancha")).font(.headline).foregroundStyle(Theme.text)
                Text(court == nil ? t("Canchas cerca de ti") : t("Toca para cambiarla")).font(.caption).foregroundStyle(Theme.muted)
              }
              Spacer()
              Image(systemName: "chevron.right").foregroundStyle(Theme.muted)
            }
          }
          DatePicker(t("Día y hora"), selection: $day, in: Date()..., displayedComponents: [.date, .hourAndMinute])
          Picker(t("Duración"), selection: $duration) {
            ForEach([60, 90, 120], id: \.self) { Text(t("\($0) min")).tag($0) }
          }
        } header: { Text(t("Dónde y cuándo")) }

        Section {
          ScrollView(.horizontal) {
            HStack(spacing: 8) {
              ForEach(Mode.pickup) { m in
                Button { mode = m.id; Haptic.tap() } label: {
                  VStack(spacing: 2) {
                    Text(m.name).font(.subheadline.weight(.bold))
                    Text(m.sub).font(.caption2)
                  }
                  .padding(.horizontal, 14).padding(.vertical, 10)
                  .foregroundStyle(mode == m.id ? Theme.onLime : Theme.text)
                  .background(mode == m.id ? Theme.lime : Theme.s3, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                }
                .buttonStyle(.plain)
              }
            }
            .padding(.vertical, 4)
          }
          .scrollIndicators(.hidden)
          Picker(t("Tipo"), selection: $ranked) {
            Text(t("Por puntos")).tag(true)
            Text(t("Amistoso")).tag(false)
          }
          .pickerStyle(.segmented)
          Toggle(t("Solo con invitación"), isOn: $inviteOnly)
        } header: { Text(t("El partido")) } footer: {
          Text(inviteOnly ? t("Solo entra quien tenga el enlace.") : t("Aparece en Partidos para todos los de tu zona."))
        }

        Section {
          Picker(t("Cancha"), selection: $paid) {
            Text(t("Sin pago")).tag(false)
            Text(t("Con pago")).tag(true)
          }
          .pickerStyle(.segmented)
          if paid {
            TextField(t("¿Cuánto cuesta la cancha?"), text: $cost).keyboardType(.decimalPad)
            TextField(t("¿A dónde le pagan? (Yape, Plin, número…)"), text: $payTo)
            if let share = share { Text(t("\(share) por jugador")).font(.subheadline.weight(.semibold)).foregroundStyle(Theme.lime) }
          }
        } header: { Text(t("Pago")) }

        Section {
          TextField(t("Notas para los jugadores (opcional)"), text: $notes, axis: .vertical).lineLimit(2...4)
        }

        Section {
          if let m = message { Notice(text: m) }
          Button(action: create) { Text(t("Organizar partido")) }
            .buttonStyle(PrimaryButton(busy: busy))
            .disabled(busy)
            .listRowBackground(Color.clear)
            .listRowInsets(EdgeInsets())
        }
      }
      .venzeScreen()
      .navigationTitle(t("Organizar"))
      .sheet(isPresented: $picking) { CourtPicker { id, name in court = (id, name) } }
      .navigationDestination(item: $created) { id in GameView(id: id) }
      .venzeRoutes()
      .onAppear(perform: takeCourtFromMap)
      .onChange(of: app.organizeCourt) { takeCourtFromMap() }
    }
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

  private func create() {
    guard let c = court else { message = t("Elige la cancha."); Haptic.error(); return }
    var g = VenzeAPI.NewGame(court: c.id, startsAt: day)
    g.mode = mode; g.duration = duration; g.ranked = ranked; g.inviteOnly = inviteOnly
    g.paid = paid; g.cost = costValue; g.payTo = payTo; g.notes = notes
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
