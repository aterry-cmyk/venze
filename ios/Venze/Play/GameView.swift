import SwiftUI
import MapKit
import VenzeKit

/// A game: where and when, who's in, join or leave, and check in at the court.
struct GameView: View {
  let id: UUID
  @Environment(AppModel.self) private var app
  @State private var game: Game?
  @State private var busy = false
  @State private var message: (text: String, ok: Bool)?
  @State private var confirmLeave = false

  var body: some View {
    ScrollView {
      if let g = game {
        VStack(alignment: .leading, spacing: 16) {
          hero(g)
          actions(g)
          if let m = message { Notice(text: m.text, ok: m.ok) }
          details(g)
          players(g)
          NavigationLink(value: Route.web("/games/\(g.id.uuidString.lowercased())", "Partido")) {
            Label("Equipos, pagos y resultado", systemImage: "list.bullet.rectangle")
          }
          .buttonStyle(SecondaryButton())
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
        ShareLink(item: VenzeConfig.page("/games/\(g.id.uuidString.lowercased())"), subject: Text("Partido en Venze"),
                  message: Text("\(Mode.name(g.mode)) en \(g.courts?.name ?? "la cancha") · \(region.when(g.startsAt))"))
      }
    }
    .task { await load() }
    .confirmationDialog("¿Salir del partido?", isPresented: $confirmLeave, titleVisibility: .visible) {
      Button("Salir del partido", role: .destructive) { run { try await app.api.leave(id); return "Te saliste del partido." } }
    }
  }

  private var region: Region { app.me?.region ?? .of(game?.courts?.country) }
  private var meIn: Bool { app.me.map { game?.has($0.id) ?? false } ?? false }

  private func hero(_ g: Game) -> some View {
    VStack(alignment: .leading, spacing: 6) {
      Text(region.dayLabel(g.startsAt).uppercased()).font(.caption.weight(.bold)).tracking(1.4).foregroundStyle(Theme.lime)
      Text(region.when(g.startsAt).components(separatedBy: " · ").last ?? "").font(Theme.display(54, italic: false))
      Text(g.courts?.name ?? "Cancha").font(.title3.weight(.semibold))
      if let d = g.courts?.district { Text(d).font(.subheadline).foregroundStyle(Theme.muted) }
    }
  }

  @ViewBuilder private func actions(_ g: Game) -> some View {
    VStack(spacing: 10) {
      if meIn {
        if g.checkInOpen(), let me = app.me, g.gamePlayers.first(where: { $0.userId == me.id })?.checkedInAt == nil {
          Button { checkIn() } label: { Label("Hacer check-in en la cancha", systemImage: "location.fill") }
            .buttonStyle(PrimaryButton(busy: busy)).disabled(busy)
        } else if let me = app.me, g.gamePlayers.first(where: { $0.userId == me.id })?.checkedInAt != nil {
          Label("Check-in listo", systemImage: "checkmark.seal.fill").font(.headline).foregroundStyle(Theme.good)
            .frame(maxWidth: .infinity, minHeight: 50).background(Theme.s2, in: Capsule())
        } else {
          Label("Estás dentro · el check-in abre 30 min antes", systemImage: "checkmark.circle.fill")
            .font(.subheadline.weight(.semibold)).foregroundStyle(Theme.lime)
            .frame(maxWidth: .infinity, minHeight: 50).background(Theme.s2, in: Capsule())
        }
        if g.inCharge != app.me?.id {
          Button("Salir del partido") { confirmLeave = true }.font(.subheadline.weight(.semibold)).foregroundStyle(Theme.bad)
        }
      } else if g.status == "scheduled" {
        Button { run { try await app.api.join(id); return "¡Estás dentro!" } } label: {
          Text(g.isFull ? "Lleno" : "Unirme al partido")
        }
        .buttonStyle(PrimaryButton(busy: busy)).disabled(busy || g.isFull)
      }
    }
  }

  private func details(_ g: Game) -> some View {
    Card {
      VStack(alignment: .leading, spacing: 12) {
        row("figure.soccer", "Tipo", "\(Mode.name(g.mode)) · \(g.ranked ? "Por puntos" : "Amistoso")")
        row("clock", "Duración", "\(g.durationMin) min")
        if let total = g.costTotal, total > 0 {
          row("banknote", "Cancha", "\(region.money(total) ?? "") · \(region.money(g.perPlayer) ?? "") c/u")
        } else {
          row("gift", "Costo", "Gratis")
        }
        if let n = g.notes, !n.isEmpty { row("text.bubble", "Notas", n) }
        if let c = g.courts {
          Button { directions(c) } label: {
            Label("Cómo llegar", systemImage: "arrow.triangle.turn.up.right.diamond.fill").font(.subheadline.weight(.semibold))
          }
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

  private func players(_ g: Game) -> some View {
    VStack(alignment: .leading, spacing: 10) {
      SectionTitle(text: "Jugadores · \(g.playerCount)\(g.capacity > 0 ? " de \(g.capacity)" : "")")
      if g.gamePlayers.isEmpty {
        Text("Todavía nadie. Sé el primero.").foregroundStyle(Theme.muted)
      }
      ForEach(g.gamePlayers) { p in
        HStack(spacing: 12) {
          Initials(name: p.profiles?.displayName ?? "?", size: 38)
          VStack(alignment: .leading, spacing: 2) {
            Text(p.profiles?.displayName ?? "Jugador").font(.subheadline.weight(.semibold))
            Text("@\(p.profiles?.handle ?? "")").font(.caption).foregroundStyle(Theme.muted)
          }
          Spacer()
          if p.userId == g.inCharge { Pill(text: "Lo lleva") }
          if p.checkedInAt != nil { Image(systemName: "checkmark.seal.fill").foregroundStyle(Theme.good) }
        }
      }
    }
  }

  private func load() async {
    do { game = try await app.api.game(id) }
    catch { message = (VenzeError.from(error).message, false) }
  }

  private func run(_ action: @escaping () async throws -> String) {
    busy = true; message = nil
    Task {
      do { let ok = try await action(); message = (ok, true); Haptic.success(); await load() }
      catch { message = (VenzeError.from(error).message, false); Haptic.error() }
      busy = false
    }
  }

  private func checkIn() {
    run {
      guard let loc = await Location.shared.current() else {
        throw VenzeError("Permite la ubicación para hacer check-in. Se usa una sola vez, ahora.")
      }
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
