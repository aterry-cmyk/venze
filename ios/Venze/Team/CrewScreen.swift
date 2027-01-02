import SwiftUI
import VenzeKit

/// Another team's page, like the website's /crews/[id]: crest, record, titles, what you can do (challenge, ask to join),
/// the zones it rules and its players.
struct CrewScreen: View {
  let id: UUID
  @Environment(AppModel.self) private var app
  @State private var page: CrewPage?
  @State private var record: CrewRecord?
  @State private var members: [CrewMember] = []
  @State private var mine: MyCrew?
  @State private var requested = false
  @State private var busy = false
  @State private var message: (text: String, ok: Bool)?
  @State private var loaded = false

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 14) {
        if let p = page {
          Card(tier: true) {
            HStack(spacing: 14) {
              Text(p.crew.tag).font(Theme.display(22, italic: false)).foregroundStyle(Theme.onLime)
                .frame(width: 64, height: 64).background(Theme.lime, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
                .shadow(color: Theme.lime.opacity(0.5), radius: 10)
              VStack(alignment: .leading, spacing: 4) {
                Text(p.crew.name).font(Theme.display(30)).lineLimit(2).minimumScaleFactor(0.7)
                if let r = record { Text([p.crew.area, t("\(r.won)G \(r.drawn)E \(r.lost)P")].compactMap { $0 }.joined(separator: " · ")).font(.caption).foregroundStyle(Theme.muted) }
              }
            }
          }
          if !p.titles.isEmpty {
            FlowRow(spacing: 8) {
              ForEach(p.titles) { x in
                NavigationLink { TournamentScreen(id: x.id) } label: {
                  Text("🏆 " + x.name + (x.official ? " · " + t("Oficial") : "")).font(.caption.weight(.bold))
                    .padding(.horizontal, 10).padding(.vertical, 6).background(Theme.lime.opacity(0.14), in: Capsule()).overlay(Capsule().strokeBorder(Theme.lime.opacity(0.4)))
                }
                .buttonStyle(.plain)
              }
            }
          }
          action(p)
          if let m = message { Notice(text: m.text, ok: m.ok) }
          if !p.zones.isEmpty {
            SectionTitle(text: t("Zonas que domina"))
            Card(padding: 0) {
              VStack(spacing: 0) {
                ForEach(p.zones) { z in
                  HStack { Text(z.name).font(.system(size: 15, weight: .bold)); Spacer(); Text("\(z.share)%").font(Theme.display(22)).foregroundStyle(Theme.lime) }.padding(12)
                  if z.id != p.zones.last?.id { Divider().overlay(Theme.edge) }
                }
              }
            }
          }
          if let ev = p.eventId {
            NavigationLink { TournamentScreen(id: ev) } label: {
              (Text(t("Equipo armado en el draft de un evento oficial de Venze.")) + Text(" ") + Text(t("Ver el evento")).underline())
                .font(.subheadline).foregroundStyle(Theme.muted).multilineTextAlignment(.leading)
            }
            .buttonStyle(.plain)
          } else {
            SectionTitle(text: t("Jugadores"))
            Card(padding: 0) {
              VStack(spacing: 0) {
                if members.isEmpty { Text(t("Los jugadores de equipos juveniles solo los ve su equipo.")).font(.caption).foregroundStyle(Theme.muted).padding(14) }
                ForEach(members) { m in
                  NavigationLink { PlayerView(handle: m.handle) } label: {
                    HStack(spacing: 12) {
                      AvatarCircle(url: nil, name: m.name, size: 36, avatar: m.avatar)
                      Text(m.name).font(.system(size: 15, weight: .bold)).foregroundStyle(Theme.text)
                      Spacer()
                      if m.role == "captain" { Pill(text: t("Capitán"), accent: true) }
                    }
                    .padding(12)
                  }
                  .buttonStyle(.plain)
                  if m.id != members.last?.id { Divider().overlay(Theme.edge) }
                }
              }
            }
          }
        } else if loaded {
          Card { Text(t("No encontramos este equipo.")).foregroundStyle(Theme.muted) }
        } else {
          ProgressView().tint(Theme.lime).frame(maxWidth: .infinity).padding(.top, 40)
        }
      }
      .padding(16)
    }
    .venzeScreen()
    .navigationTitle(t("EQUIPO")).navigationBarTitleDisplayMode(.inline)
    .task { await load() }
  }

  /// The website's one action: it's your team, challenge it (captains), or ask to join (players without a team).
  @ViewBuilder private func action(_ p: CrewPage) -> some View {
    if mine?.crew.id == p.crew.id {
      Button { app.tab = .team } label: { Text(t("Es tu equipo")) }.buttonStyle(SecondaryButton())
    } else if let m = mine, m.isCaptain, p.eventId == nil, m.crew.youth == p.crew.youth {
      Button { app.challenge(p.crew.id) } label: { Text(t("Retar a \(p.crew.name)")) }.buttonStyle(PrimaryButton(arrow: true))
    } else if mine == nil {
      if requested { Text(t("Solicitud enviada")).font(.subheadline.weight(.semibold)).foregroundStyle(Theme.muted).frame(maxWidth: .infinity).padding(.vertical, 12) }
      else if p.crew.open {
        Button { Task { await ask(p.crew.id) } } label: { Text(t("Pedir entrar")) }.buttonStyle(PrimaryButton(busy: busy)).disabled(busy)
      }
    }
  }

  private func load() async {
    guard let me = app.me else { return }
    async let pq = app.api.crewPage(id)
    async let rq = app.api.crewRecord(id)
    async let mq = app.api.crewMembers(id)
    async let myq = app.api.myCrew(me.id)
    async let reqq = app.api.myCrewRequests(me.id)
    page = try? await pq
    record = try? await rq
    members = (try? await mq) ?? []
    mine = (try? await myq) ?? nil
    requested = ((try? await reqq) ?? []).contains(id)
    loaded = true
  }

  private func ask(_ crew: UUID) async {
    busy = true
    do {
      if try await app.api.requestCrew(crew) == "joined" { await app.reload(); mine = try? await app.api.myCrew(app.me?.id ?? UUID()) }
      else { message = (t("Solicitud enviada. El capitán decide."), true); requested = true }
      Haptic.success()
    }
    catch { message = (VenzeError.from(error).message, false); Haptic.error() }
    busy = false
  }
}
