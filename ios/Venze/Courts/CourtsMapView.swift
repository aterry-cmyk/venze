import SwiftUI
import MapKit
import VenzeKit

/// Canchas cerca: Apple Maps with every court around you (grouped into numbered circles when zoomed out), a row of
/// court cards to swipe through, directions in Apple Maps, and "Organizar aquí".
struct CourtsMapView: View {
  @Environment(AppModel.self) private var app
  @State private var courts: [NearbyCourt] = []
  @State private var selected: UUID?
  @State private var center: CLLocationCoordinate2D?
  @State private var focus: CLLocationCoordinate2D?
  @State private var loading = false
  @State private var note: String?
  @State private var detail: NearbyCourt?
  @State private var fetch: Task<Void, Never>?

  var body: some View {
    ZStack(alignment: .bottom) {
      CourtsMap(courts: courts, selected: $selected, focus: focus, onMove: moved)
        .ignoresSafeArea(edges: .bottom)

      VStack(spacing: 10) {
        if let n = note {
          Text(n).font(.footnote.weight(.semibold)).padding(.horizontal, 14).padding(.vertical, 8)
            .background(.ultraThinMaterial, in: Capsule())
        }
        if !courts.isEmpty { cards }
      }
      .padding(.bottom, 12)
    }
    .navigationTitle(t("Canchas cerca"))
    .navigationBarTitleDisplayMode(.inline)
    .toolbarBackground(.ultraThinMaterial, for: .navigationBar)
    .toolbar {
      ToolbarItem(placement: .topBarTrailing) {
        Button { Task { await locate() } } label: { Image(systemName: "location.fill") }.accessibilityLabel(t("Mi ubicación"))
      }
    }
    .overlay(alignment: .top) { if loading { ProgressView().tint(Theme.lime).padding(.top, 8) } }
    .task { await locate() }
    .sheet(item: $detail) { c in CourtSheet(court: c).presentationDetents([.medium, .large]) }
    .onChange(of: selected) { _, id in
      guard let id, let c = courts.first(where: { $0.id == id }) else { return }
      Haptic.tap()
      focus = CLLocationCoordinate2D(latitude: c.lat, longitude: c.lng)
    }
  }

  private var cards: some View {
    ScrollView(.horizontal) {
      LazyHStack(spacing: 10) {
        ForEach(courts.prefix(60)) { c in
          CourtCard(court: c, selected: c.id == selected) { detail = c }
            .containerRelativeFrame(.horizontal) { w, _ in w * 0.82 }
            .id(c.id)
        }
      }
      .scrollTargetLayout()
      .padding(.horizontal, 16)
    }
    .scrollTargetBehavior(.viewAligned)
    .scrollPosition(id: $selected)
    .scrollIndicators(.hidden)
    .frame(height: 132)
  }

  /// Starts where the player is; without location, at their area's courts (the database knows those).
  private func locate() async {
    if let l = await Location.shared.current() {
      focus = l.coordinate
      await load(at: l.coordinate, km: 6)
    } else {
      note = Location.shared.denied ? t("Activa la ubicación en Ajustes para ver las canchas cerca de ti.") : nil
      // Lima as a starting point; moving the map loads the courts there
      let fallback = CLLocationCoordinate2D(latitude: -12.0464, longitude: -77.0428)
      if focus == nil { focus = fallback; await load(at: fallback, km: 8) }
    }
  }

  private func moved(_ c: CLLocationCoordinate2D, _ km: Double) {
    if let old = center, CLLocation(latitude: old.latitude, longitude: old.longitude).distance(from: CLLocation(latitude: c.latitude, longitude: c.longitude)) < km * 250 { return }
    fetch?.cancel()
    fetch = Task {
      try? await Task.sleep(for: .milliseconds(450))
      guard !Task.isCancelled else { return }
      await load(at: c, km: km)
    }
  }

  private func load(at c: CLLocationCoordinate2D, km: Double) async {
    loading = true
    center = c
    do {
      let found = try await app.api.nearbyCourts(lat: c.latitude, lng: c.longitude, km: min(max(km, 1), 25))
      courts = found
      if selected == nil || !found.contains(where: { $0.id == selected }) { selected = nil }
      note = found.isEmpty ? t("No hay canchas aquí todavía. Mueve el mapa.") : nil
    } catch {
      note = VenzeError.from(error).message
    }
    loading = false
  }
}

private struct CourtCard: View {
  let court: NearbyCourt
  let selected: Bool
  var open: () -> Void

  var body: some View {
    Button(action: open) {
      VStack(alignment: .leading, spacing: 8) {
        HStack {
          Pill(text: Surface.name(court.surface))
          if court.lit { Pill(text: t("Con luz")) }
          Spacer()
          Text(Distance.text(meters: court.distanceM)).font(.caption.weight(.bold)).foregroundStyle(Theme.lime)
        }
        Text(court.name).font(.headline).lineLimit(2).multilineTextAlignment(.leading)
        Spacer(minLength: 0)
        Text(court.upcoming == 1 ? t("1 partido por jugar") : court.upcoming > 1 ? t("\(court.upcoming) partidos por jugar") : t("Sin partidos todavía"))
          .font(.caption).foregroundStyle(court.upcoming > 0 ? Theme.text : Theme.muted)
      }
      .padding(14)
      .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
      .background(.ultraThinMaterial, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
      .overlay(RoundedRectangle(cornerRadius: 20, style: .continuous).strokeBorder(selected ? Theme.lime : Color.white.opacity(0.14), lineWidth: selected ? 2 : 1))
    }
    .buttonStyle(.plain)
  }
}

/// A court: what it is, the games coming up there, directions, and organizing a game there.
struct CourtSheet: View {
  let court: NearbyCourt
  /// Off when the court was opened from a list by area, where the distance isn't known.
  var showDistance = true
  @Environment(AppModel.self) private var app
  @Environment(\.dismiss) private var dismiss
  @Environment(\.openURL) private var openURL
  @State private var games: [Game] = []
  @State private var full: Court?
  @State private var leaders: [ZoneLeader] = []

  /// The court page, like the website's /courts/[id]: what it is and costs, booking, directions, games there, who rules the zone.
  var body: some View {
    NavigationStack {
      ScrollView {
        VStack(alignment: .leading, spacing: 14) {
          PhotoCard(image: courtPhoto(court.id.uuidString.lowercased()), height: 150) {
            HStack(spacing: 6) {
              if let k = full?.kind { Pill(text: k == "paid" ? t("Pagada") : t("Gratis"), accent: k == "free") }
              if let v = full?.verified { Pill(text: v ? t("Confirmada por Venze") : t("Por confirmar"), accent: v) }
            }
          }
          Text(court.name).font(Theme.display(32))
          Text(facts).font(.subheadline).foregroundStyle(Theme.muted)
          if let a = full?.address, !a.isEmpty { Text(a).font(.subheadline) }
          if full?.kind == "paid" { Text(priceText).font(.system(size: 16, weight: .bold)).foregroundStyle(Theme.lime) }
          HStack(spacing: 10) {
            Button { dismiss(); app.organize(at: court.id, name: court.name) } label: { Label(t("Organizar aquí"), systemImage: "plus") }
              .buttonStyle(booking == nil ? AnyButtonStyle(PrimaryButton()) : AnyButtonStyle(SecondaryButton()))
            Button { directions() } label: { Label(t("Cómo llegar"), systemImage: "arrow.triangle.turn.up.right.diamond.fill") }
              .buttonStyle(SecondaryButton())
          }
          if let b = booking {
            Button { openURL(b) } label: { Label(t("Reservar por WhatsApp"), systemImage: "message.fill") }.buttonStyle(PrimaryButton())
            Text(t("Se abre WhatsApp con el mensaje listo. El pago se hace directo con la cancha.")).font(.caption).foregroundStyle(Theme.muted).frame(maxWidth: .infinity)
          } else if let tel = full?.phoneURL, let c = full?.contact {
            let call = t("Llamar")
            Button { openURL(tel) } label: { Text(t("\(call) para reservar") + " · " + c) }.buttonStyle(SecondaryButton())
          } else if full?.kind == "paid" {
            Text(t("Aún no tenemos el contacto para reservar.")).font(.caption).foregroundStyle(Theme.muted)
          }
          SectionTitle(text: t("Partidos aquí"))
          if games.isEmpty { Card { Text(t("No hay partidos programados aquí. Organiza uno.")).foregroundStyle(Theme.muted) } }
          ForEach(games) { g in
            NavigationLink(value: Route.game(g.id)) { GameRow(game: g, region: app.me?.region ?? .of("PE"), mine: false) }.buttonStyle(.plain)
          }
          if !leaders.isEmpty {
            SectionTitle(text: t("Quién domina esta zona"))
            Card(padding: 0) {
              VStack(spacing: 0) {
                ForEach(leaders) { l in
                  NavigationLink { CrewScreen(id: l.id) } label: {
                  HStack(spacing: 12) {
                    Initials(name: l.name, size: 36)
                    Text(l.name).font(.system(size: 15, weight: .bold))
                    Spacer()
                    Text("\(l.share)%").font(Theme.display(22)).foregroundStyle(Theme.lime)
                  }
                  .padding(12)
                  }
                  .buttonStyle(.plain)
                  if l.id != leaders.last?.id { Divider().overlay(Theme.edge) }
                }
              }
            }
          }
        }
        .padding(18)
      }
      .venzeScreen()
      .venzeRoutes()
      .toolbar { ToolbarItem(placement: .cancellationAction) { Button(t("Cerrar")) { dismiss() } } }
    }
    .task {
      full = try? await app.api.court(court.id)
      games = (try? await app.api.games(at: court.id)) ?? []
      if let z = full?.zoneId { leaders = await app.api.zoneLeaders(z) }
    }
  }

  private var facts: String {
    var f: [String] = []
    if let d = full?.district { f.append(d) }
    f.append(Surface.name(full?.surface ?? court.surface))
    if full?.lit ?? court.lit { f.append(t("con luz")) }
    if let sz = full?.sizes, !sz.isEmpty { f.append(sz.map(Mode.name).joined(separator: ", ")) }
    if showDistance { f.append(Distance.text(meters: court.distanceM)) }
    return f.joined(separator: " · ")
  }

  private var priceText: String {
    guard let p = full?.priceHour, let m = Region.of(full?.country ?? "PE").money(p) else { return t("Precio por confirmar") }
    return t("\(m) por hora") + (full?.verified == true ? "" : " " + t("(precio por confirmar)"))
  }

  private var booking: URL? {
    full?.bookingURL(text: t("Hola, vi la cancha \(court.name) en Venze. Quisiera reservar para el día ___ a las ___ (fútbol ___). ¿Está disponible y cuánto sería?"))
  }

  private func directions() {
    let item = MKMapItem(placemark: MKPlacemark(coordinate: CLLocationCoordinate2D(latitude: court.lat, longitude: court.lng)))
    item.name = court.name
    item.openInMaps(launchOptions: [MKLaunchOptionsDirectionsModeKey: MKLaunchOptionsDirectionsModeDefault])
  }
}

/// Lets one button switch between the two button styles.
struct AnyButtonStyle: ButtonStyle {
  private let make: (Configuration) -> AnyView
  init<S: ButtonStyle>(_ s: S) { make = { AnyView(s.makeBody(configuration: $0)) } }
  func makeBody(configuration: Configuration) -> some View { make(configuration) }
}

/// MapKit's own map view: SwiftUI's Map can't group pins into clusters yet.
private struct CourtsMap: UIViewRepresentable {
  let courts: [NearbyCourt]
  @Binding var selected: UUID?
  let focus: CLLocationCoordinate2D?
  var onMove: (CLLocationCoordinate2D, Double) -> Void

  func makeCoordinator() -> Coordinator { Coordinator(self) }

  func makeUIView(context: Context) -> MKMapView {
    let map = MKMapView()
    map.delegate = context.coordinator
    map.showsUserLocation = true
    map.pointOfInterestFilter = .excludingAll
    map.overrideUserInterfaceStyle = .dark
    map.register(MKMarkerAnnotationView.self, forAnnotationViewWithReuseIdentifier: "court")
    map.register(MKMarkerAnnotationView.self, forAnnotationViewWithReuseIdentifier: MKMapViewDefaultClusterAnnotationViewReuseIdentifier)
    return map
  }

  func updateUIView(_ map: MKMapView, context: Context) {
    context.coordinator.parent = self
    // add and remove only what changed, so the map doesn't flicker
    let have = Dictionary(map.annotations.compactMap { $0 as? CourtPin }.map { ($0.court.id, $0) }, uniquingKeysWith: { a, _ in a })
    let want = Set(courts.map(\.id))
    map.removeAnnotations(have.values.filter { !want.contains($0.court.id) })
    map.addAnnotations(courts.filter { have[$0.id] == nil }.map(CourtPin.init))
    if let id = selected, let pin = map.annotations.compactMap({ $0 as? CourtPin }).first(where: { $0.court.id == id }), !map.selectedAnnotations.contains(where: { $0 === pin }) {
      map.selectAnnotation(pin, animated: true)
    }
    if let f = focus, context.coordinator.lastFocus.map({ $0.latitude != f.latitude || $0.longitude != f.longitude }) ?? true {
      context.coordinator.lastFocus = f
      let span = context.coordinator.focused ? map.region.span : MKCoordinateSpan(latitudeDelta: 0.06, longitudeDelta: 0.06)
      context.coordinator.focused = true
      map.setRegion(MKCoordinateRegion(center: f, span: MKCoordinateSpan(latitudeDelta: min(span.latitudeDelta, 0.06), longitudeDelta: min(span.longitudeDelta, 0.06))), animated: true)
    }
  }

  final class Coordinator: NSObject, MKMapViewDelegate {
    var parent: CourtsMap
    var lastFocus: CLLocationCoordinate2D?
    var focused = false
    init(_ parent: CourtsMap) { self.parent = parent }

    func mapView(_ map: MKMapView, viewFor annotation: MKAnnotation) -> MKAnnotationView? {
      if annotation is MKUserLocation { return nil }
      if let cluster = annotation as? MKClusterAnnotation {
        let v = map.dequeueReusableAnnotationView(withIdentifier: MKMapViewDefaultClusterAnnotationViewReuseIdentifier, for: cluster) as! MKMarkerAnnotationView
        v.markerTintColor = UIColor(Theme.s3)
        v.glyphText = "\(cluster.memberAnnotations.count)"
        v.glyphTintColor = UIColor(Theme.lime)
        return v
      }
      guard let pin = annotation as? CourtPin else { return nil }
      let v = map.dequeueReusableAnnotationView(withIdentifier: "court", for: pin) as! MKMarkerAnnotationView
      v.clusteringIdentifier = "courts"
      v.markerTintColor = UIColor(Theme.lime)
      v.glyphImage = UIImage(systemName: "soccerball")
      v.glyphTintColor = UIColor(Theme.onLime)
      v.displayPriority = pin.court.upcoming > 0 ? .required : .defaultHigh
      return v
    }

    func mapView(_ map: MKMapView, didSelect annotation: MKAnnotation) {
      if let pin = annotation as? CourtPin { parent.selected = pin.court.id }
      else if let cluster = annotation as? MKClusterAnnotation {
        map.showAnnotations(cluster.memberAnnotations, animated: true)
        map.deselectAnnotation(cluster, animated: false)
      }
    }

    func mapView(_ map: MKMapView, regionDidChangeAnimated animated: Bool) {
      let r = map.region
      // about half the visible height, in km: what nearby_courts searches
      let km = r.span.latitudeDelta * 111 / 2
      parent.onMove(r.center, km)
    }
  }
}

private final class CourtPin: NSObject, MKAnnotation {
  let court: NearbyCourt
  init(_ court: NearbyCourt) { self.court = court }
  var coordinate: CLLocationCoordinate2D { CLLocationCoordinate2D(latitude: court.lat, longitude: court.lng) }
  var title: String? { court.name }
  var subtitle: String? { Distance.text(meters: court.distanceM) }
}
