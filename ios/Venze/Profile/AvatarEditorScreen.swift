import SwiftUI
import VenzeKit

/// Build your block avatar: spin it, pick skin, hair, face, kit, boots, extras and number, and save (it celebrates).
/// The same choices and rules as the website's builder, saved to the same place, so it matches everywhere.
struct AvatarEditorScreen: View {
  @Environment(AppModel.self) private var app
  @State private var cfg: AvatarConfig?
  @State private var club: ClubColors?
  @State private var tab = Tab.skin
  @State private var saving = false
  @State private var saved = false
  @State private var cheer = 0
  @State private var message: String?

  enum Tab: String, CaseIterable {
    case skin = "Piel", hair = "Pelo", face = "Cara", shirt = "Camiseta", shorts = "Short", boots = "Botines", extras = "Extras", number = "Número"
    var close: Bool { [.skin, .hair, .face].contains(self) }
  }

  var body: some View {
    VStack(spacing: 0) {
      if let c = cfg {
        ZStack(alignment: .bottom) {
          AvatarStage(cfg: c, name: app.me?.profile.displayName ?? "", focus: tab.close ? .face : .body, cheer: cheer)
            .frame(height: 320)
          HStack {
            Text(t("Desliza para girarlo")).font(.caption2.weight(.semibold)).foregroundStyle(Theme.muted)
              .padding(.horizontal, 10).padding(.vertical, 5).background(.ultraThinMaterial, in: Capsule())
            Spacer()
            AvatarBust(cfg: c, size: 52)
          }
          .padding(12)
        }
        ScrollView(.horizontal, showsIndicators: false) {
          HStack(spacing: 8) {
            ForEach(Tab.allCases, id: \.self) { tt in
              Button(tr(tt.rawValue)) { withAnimation(.snappy) { tab = tt }; Haptic.tap() }
                .font(.subheadline.weight(.semibold)).padding(.horizontal, 14).padding(.vertical, 8)
                .foregroundStyle(tab == tt ? Theme.onLime : Theme.text)
                .background(tab == tt ? Theme.lime : Theme.s2, in: Capsule())
            }
          }
          .padding(.horizontal, 16).padding(.vertical, 10)
        }
        ScrollView {
          VStack(alignment: .leading, spacing: 12) {
            panel
            if let m = message { Notice(text: m) }
          }
          .padding(16)
          .id(tab)
          .transition(.opacity)
        }
        Button { save() } label: { Text(saving ? t("Guardando…") : saved ? t("¡Guardado!") : t("Guardar mi avatar")) }
          .buttonStyle(PrimaryButton(busy: saving)).disabled(saving)
          .padding(.horizontal, 16).padding(.bottom, 12)
      } else {
        ProgressView().tint(Theme.lime).frame(maxWidth: .infinity, maxHeight: .infinity)
      }
    }
    .venzeScreen()
    .navigationTitle(t("Mi avatar 3D")).navigationBarTitleDisplayMode(.inline)
    .task { await load() }
  }

  private func set(_ change: (inout AvatarConfig) -> Void) {
    guard var c = cfg else { return }
    change(&c); cfg = c; saved = false
  }

  @ViewBuilder private var panel: some View {
    if let c = cfg {
      switch tab {
      case .skin: Swatches(colors: AvatarConfig.skins, value: c.skin) { v in set { $0.skin = v } }
      case .hair:
        Chips(options: AvatarConfig.hairs, names: AvatarConfig.hairNames, value: c.hair) { v in set { $0.hair = v } }
        if c.hair != "none" || c.beard != "none" {
          Label2(t("Color del pelo")); Swatches(colors: AvatarConfig.hairColors, value: c.hairColor) { v in set { $0.hairColor = v } }
        }
      case .face:
        Label2(t("Expresión")); Chips(options: AvatarConfig.faces, names: AvatarConfig.faceNames, value: c.face) { v in set { $0.face = v } }
        Label2(t("Barba")); Chips(options: AvatarConfig.beards, names: AvatarConfig.beardNames, value: c.beard) { v in set { $0.beard = v } }
        Label2(t("Ojos")); Swatches(colors: AvatarConfig.eyeColors, value: c.eyes) { v in set { $0.eyes = v } }
      case .shirt:
        if let club, let c1 = club.color1, let c2 = club.color2 {
          Button(t("Colores de \(club.name)")) {
            set { $0.shirt = c1; $0.shirt2 = c2; $0.socks = c1; $0.shorts = c2 == "#FFFFFF" ? "#111111" : c1 }
          }
          .buttonStyle(SecondaryButton())
        }
        Label2(t("Diseño")); Chips(options: AvatarConfig.patterns, names: AvatarConfig.patternNames, value: c.pattern) { v in set { $0.pattern = v } }
        Label2(t("Color principal")); Swatches(colors: AvatarConfig.kitColors, value: c.shirt) { v in set { $0.shirt = v } }
        Label2(t("Segundo color")); Swatches(colors: AvatarConfig.kitColors, value: c.shirt2) { v in set { $0.shirt2 = v } }
        Label2(t("Cuello y mangas"))
        Chips(options: AvatarConfig.collars, names: AvatarConfig.collarNames, value: c.collar) { v in set { $0.collar = v } }
        Toggle(t("Manga larga"), isOn: Binding(get: { c.longSleeves }, set: { v in set { $0.longSleeves = v } })).tint(Theme.lime)
      case .shorts:
        Label2(t("Short")); Swatches(colors: AvatarConfig.kitColors, value: c.shorts) { v in set { $0.shorts = v } }
        Label2(t("Medias")); Swatches(colors: AvatarConfig.kitColors, value: c.socks) { v in set { $0.socks = v } }
      case .boots: Swatches(colors: AvatarConfig.bootColors, value: c.boots) { v in set { $0.boots = v } }
      case .extras:
        Toggle(t("Cinta de capitán"), isOn: Binding(get: { c.armband }, set: { v in set { $0.armband = v } })).tint(Theme.lime)
        Toggle(t("Guantes de arquero"), isOn: Binding(get: { c.gloves }, set: { v in set { $0.gloves = v } })).tint(Theme.lime)
        Label2(t("Vincha")); Swatches(colors: AvatarConfig.extraColors, value: c.headband, none: t("Sin vincha")) { v in set { $0.headband = v } }
        Label2(t("Muñequeras")); Swatches(colors: AvatarConfig.extraColors, value: c.wrist, none: t("Sin muñequeras")) { v in set { $0.wrist = v } }
      case .number:
        HStack(spacing: 24) {
          Button { set { $0.number = ($0.number + 99) % 100 } } label: { Image(systemName: "minus") }.buttonStyle(RoundIcon()).accessibilityLabel(t("Menos"))
          Text("\(c.number)").font(Theme.display(64)).monospacedDigit().frame(minWidth: 100)
          Button { set { $0.number = ($0.number + 1) % 100 } } label: { Image(systemName: "plus") }.buttonStyle(RoundIcon()).accessibilityLabel(t("Más"))
        }
        .frame(maxWidth: .infinity)
        HStack { ForEach([1, 7, 9, 10, 11, 23], id: \.self) { n in
          Button("\(n)") { set { $0.number = n } }
            .font(.subheadline.weight(.bold)).frame(maxWidth: .infinity).padding(.vertical, 8)
            .foregroundStyle(c.number == n ? Theme.onLime : Theme.text).background(c.number == n ? Theme.lime : Theme.s2, in: Capsule())
        } }
      }
    }
  }

  private func save() {
    guard let c = cfg, let me = app.me else { return }
    saving = true; message = nil
    Task {
      do {
        try await app.api.saveAvatar(c, uid: me.id)
        saved = true; cheer += 1
        if tab.close { withAnimation { tab = .shirt } }
        await app.reload()
      } catch { message = VenzeError.from(error).message; Haptic.error() }
      saving = false
    }
  }

  private func load() async {
    guard let me = app.me, cfg == nil else { return }
    let r = try? await app.api.avatar(me.id)
    club = r?.club
    cfg = r?.cfg ?? AvatarConfig.starting(club: r?.club.map { ($0.color1, $0.color2) }, seed: me.profile.handle)
  }
}

private struct Label2: View {
  let text: String
  init(_ tt: String) { text = tt }
  var body: some View { Text(text).font(.caption.weight(.semibold)).foregroundStyle(Theme.muted).padding(.top, 4) }
}

private struct RoundIcon: ButtonStyle {
  func makeBody(configuration: Configuration) -> some View {
    configuration.label.font(.title2.weight(.bold)).frame(width: 52, height: 52).background(Theme.s2, in: Circle())
      .overlay(Circle().stroke(Theme.line2)).scaleEffect(configuration.isPressed ? 0.92 : 1)
  }
}

/// Colour choices as round swatches, with an optional "none" (nil).
private struct Swatches: View {
  let colors: [String]
  let value: String?
  var none: String? = nil
  let pick: (String?) -> Void
  init(colors: [String], value: String?, pick: @escaping (String) -> Void) {
    self.colors = colors; self.value = value; self.pick = { if let v = $0 { pick(v) } }
  }
  init(colors: [String], value: String?, none: String, pick: @escaping (String?) -> Void) {
    self.colors = colors; self.value = value; self.none = none; self.pick = pick
  }
  var body: some View {
    LazyVGrid(columns: [GridItem(.adaptive(minimum: 40), spacing: 10)], spacing: 10) {
      if let none {
        Button { pick(nil); Haptic.tap() } label: {
          Image(systemName: "xmark").font(.caption.weight(.bold)).foregroundStyle(Theme.text).frame(width: 40, height: 40).background(Theme.s2, in: Circle())
            .overlay(Circle().stroke(value == nil ? Theme.lime : Theme.line2, lineWidth: value == nil ? 3 : 1))
        }
        .accessibilityLabel(none).accessibilityAddTraits(value == nil ? .isSelected : [])
      }
      ForEach(colors, id: \.self) { c in
        let on = value?.lowercased() == c.lowercased()
        Button { pick(c); Haptic.tap() } label: {
          Circle().fill(Color(web: c)).frame(width: 40, height: 40)
            .overlay(Circle().stroke(on ? Theme.lime : Theme.line2, lineWidth: on ? 3 : 1).padding(on ? -3 : 0))
        }
        .accessibilityLabel(c).accessibilityAddTraits(on ? .isSelected : [])
      }
    }
  }
}

/// One-of choices as chips.
private struct Chips: View {
  let options: [String]
  let names: [String: String]
  let value: String
  let pick: (String) -> Void
  var body: some View {
    LazyVGrid(columns: [GridItem(.adaptive(minimum: 104), spacing: 8)], alignment: .leading, spacing: 8) {
      ForEach(options, id: \.self) { k in
        let on = k == value
        Button { pick(k); Haptic.tap() } label: {
          Text(tr(names[k] ?? k)).font(.subheadline.weight(.semibold)).lineLimit(1).minimumScaleFactor(0.8)
            .frame(maxWidth: .infinity).padding(.vertical, 9)
            .foregroundStyle(on ? Theme.onLime : Theme.text).background(on ? Theme.lime : Theme.s2, in: Capsule())
        }
        .accessibilityAddTraits(on ? .isSelected : [])
      }
    }
  }
}
