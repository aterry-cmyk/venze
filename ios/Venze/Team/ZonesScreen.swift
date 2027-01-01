import SwiftUI
import MapKit
import VenzeKit

/// Zonas: which team controls each zone (by ranked wins there), on the map and as a list.
struct ZonesScreen: View {
  @Environment(AppModel.self) private var app
  @State private var zones: [ZoneStanding] = []
  @State private var camera: MapCameraPosition = .automatic
  @State private var error: String?

  var body: some View {
    List {
      Section {
        Map(position: $camera) {
          ForEach(zones) { z in
            MapCircle(center: CLLocationCoordinate2D(latitude: z.lat, longitude: z.lng), radius: z.radiusM)
              .foregroundStyle((z.crewName == nil ? Color.white : Theme.lime).opacity(0.18))
              .stroke(z.crewName == nil ? Color.white.opacity(0.4) : Theme.lime, lineWidth: 1.5)
            Annotation(z.name, coordinate: CLLocationCoordinate2D(latitude: z.lat, longitude: z.lng)) {
              Text(z.crewTag ?? "·").font(.caption.weight(.heavy)).foregroundStyle(Theme.onLime)
                .padding(6).background(z.crewTag == nil ? Color.white.opacity(0.6) : Theme.lime, in: Circle())
            }
          }
        }
        .mapStyle(.standard(pointsOfInterest: .excludingAll))
        .frame(height: 260).listRowInsets(EdgeInsets()).clipShape(RoundedRectangle(cornerRadius: 18))
      }
      .listRowBackground(Color.clear)
      if let e = error { Notice(text: e).listRowBackground(Color.clear) }
      Section(t("Zonas")) {
        ForEach(zones) { z in
          HStack {
            VStack(alignment: .leading, spacing: 2) {
              Text(z.name).font(.subheadline.weight(.semibold))
              Text(z.crewName.map { t("Controla \($0) · \(Int((z.share * 100).rounded()))% · \(z.wins) victorias") } ?? t("Libre: nadie la controla todavía"))
                .font(.caption).foregroundStyle(Theme.muted)
            }
            Spacer()
            if let tt = z.crewTag { Pill(text: tt, accent: true) }
          }
          .listRowBackground(Theme.s1)
        }
      }
    }
    .venzeScreen()
    .navigationTitle(t("Zonas")).navigationBarTitleDisplayMode(.inline)
    .task {
      do { zones = try await app.api.zoneStandings() } catch { self.error = VenzeError.from(error).message }
    }
  }
}
