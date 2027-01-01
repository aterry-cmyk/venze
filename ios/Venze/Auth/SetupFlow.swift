import SwiftUI
import PhotosUI
import VenzeKit

/// First setup, one question per screen, the same steps and rules as the website: name, birth date, where you live,
/// photo, level, position, foot, school team (under 20), favourite teams, favourite players, where you play.
struct SetupFlow: View {
  @Environment(AppModel.self) private var app
  @State private var a = SetupAnswers()
  @State private var birth = Calendar.current.date(byAdding: .year, value: -20, to: Date()) ?? Date()
  @State private var birthSet = false
  @State private var step = 0
  @State private var busy = false
  @State private var message: String?

  enum Step: Hashable { case name, birth, area, photo, category, position, foot, school, teams, players, plays }

  private var age: Int? { birthSet ? SetupRules.age(birth) : nil }
  private var steps: [Step] {
    var s: [Step] = [.name, .birth, .area, .photo, .category, .position, .foot]
    if let age, age < 20 { s.append(.school) }
    return s + [.teams, .players, .plays]
  }
  private var current: Step { steps[min(step, steps.count - 1)] }
  private var last: Bool { step >= steps.count - 1 }

  var body: some View {
    VStack(spacing: 0) {
      header
      ScrollView {
        VStack(alignment: .leading, spacing: 16) {
          page
          if let m = message { Notice(text: m) }
        }
        .padding(24)
        .id(current)
        .transition(.asymmetric(insertion: .move(edge: .trailing).combined(with: .opacity), removal: .move(edge: .leading).combined(with: .opacity)))
      }
      .scrollDismissesKeyboard(.interactively)
      footer
    }
    .background(Theme.bg.ignoresSafeArea())
    .animation(.spring(response: 0.4, dampingFraction: 0.85), value: step)
  }

  // MARK: Chrome

  private var header: some View {
    HStack(spacing: 14) {
      Button { if step > 0 { step -= 1; message = nil } else { Task { await app.signOut() } } } label: {
        Image(systemName: step > 0 ? "chevron.left" : "xmark").font(.headline).foregroundStyle(Theme.text)
          .frame(width: 40, height: 40).background(Theme.s2, in: Circle())
      }
      .accessibilityLabel(step > 0 ? t("Atrás") : t("Salir"))
      ProgressView(value: Double(step + 1), total: Double(steps.count)).tint(Theme.lime)
      Text("\(step + 1)/\(steps.count)").font(.caption.weight(.bold)).foregroundStyle(Theme.muted).monospacedDigit()
    }
    .padding(.horizontal, 20).padding(.top, 8).padding(.bottom, 6)
  }

  private var footer: some View {
    VStack(spacing: 8) {
      Button(action: next) { Text(last ? t("Listo, entrar") : t("Seguir")) }
        .buttonStyle(PrimaryButton(busy: busy)).disabled(busy)
      if optional(current) {
        Button(t("Saltar")) { message = nil; step += 1 }.font(.subheadline.weight(.semibold)).foregroundStyle(Theme.muted)
      }
    }
    .padding(.horizontal, 24).padding(.bottom, 12).padding(.top, 8)
    .background(Theme.bg)
  }

  private func optional(_ s: Step) -> Bool { [.photo, .school, .teams, .players].contains(s) }

  private func title(_ tt: String, _ sub: String? = nil) -> some View {
    VStack(alignment: .leading, spacing: 6) {
      Text(tt.uppercased()).font(Theme.display(34))
      if let sub { Text(sub).font(.subheadline).foregroundStyle(Theme.muted) }
    }
    .padding(.bottom, 6)
  }

  // MARK: Pages

  @ViewBuilder private var page: some View {
    switch current {
    case .name:
      title(t("¿Cómo te llamamos?"), t("Tu nombre completo o tu apodo de cancha."))
      TextField("", text: $a.name, prompt: Text(t("Nombre o apodo")).foregroundStyle(Theme.muted2))
        .textContentType(.name).submitLabel(.next).onSubmit(next).modifier(FieldStyle(on: true))
    case .birth:
      title(t("¿Cuándo naciste?"), t("Menores de 16 tienen una cuenta protegida. Necesitas 13 años o más."))
      DatePicker(t("Fecha de nacimiento"), selection: $birth, in: ...Date(), displayedComponents: .date)
        .datePickerStyle(.wheel).labelsHidden().frame(maxWidth: .infinity)
        .onChange(of: birth) { birthSet = true }
      if let age { Text(age < 16 ? t("\(age) años · cuenta protegida") : t("\(age) años")).font(.subheadline.weight(.semibold)).foregroundStyle(age < 13 ? Theme.bad : Theme.lime) }
    case .area:
      title(t("¿Dónde vives?"), t("Solo tu zona. Nunca compartimos tu ubicación exacta."))
      AreaPickerView(country: $a.country, state: $a.state, area: $a.area)
    case .photo:
      title(t("Tu foto"), t("Sale en tu tarjeta de jugador. Si no subes una, usamos tus iniciales."))
      AvatarPicker(path: $a.avatarPath, name: a.name)
    case .category:
      title(t("¿Cuál es tu nivel?"))
      choices(SetupRules.categories, selection: $a.category)
    case .position:
      title(t("¿Tu posición?"))
      choices(SetupRules.positions, selection: $a.position)
    case .foot:
      title(t("¿Tu pierna buena?"))
      choices(SetupRules.feet, selection: $a.foot)
    case .school:
      title(t("¿Juegas en algún equipo o colegio?"), t("Opcional. Ayuda a que te encuentren tus compañeros."))
      TextField("", text: $a.schoolTeam, prompt: Text(t("Nombre del equipo o colegio")).foregroundStyle(Theme.muted2)).modifier(FieldStyle(on: true))
    case .teams:
      title(t("¿De qué equipo eres?"), t("Tu feed empieza con sus goles y resúmenes."))
      TeamPickers(club: $a.favClub, national: $a.favNational, country: a.country)
    case .players:
      title(t("¿Jugadores favoritos?"), t("Hasta tres. Opcional."))
      ForEach(0..<3, id: \.self) { i in
        TextField("", text: Binding(get: { i < a.favPlayers.count ? a.favPlayers[i] : "" }, set: { setPlayer(i, $0) }),
                  prompt: Text(t("Jugador \(i + 1)")).foregroundStyle(Theme.muted2))
          .modifier(FieldStyle(on: false))
      }
    case .plays:
      title(t("Toca dónde juegas"), t("Hasta tres zonas. Te mostramos partidos y canchas ahí."))
      PlayAreas(country: a.country, state: a.state, home: a.area, picked: $a.playAreas)
    }
  }

  private func choices(_ list: [SetupRules.Choice], selection: Binding<String>) -> some View {
    VStack(spacing: 10) {
      ForEach(list) { c in
        Button { selection.wrappedValue = c.id; Haptic.tap() } label: {
          HStack {
            VStack(alignment: .leading, spacing: 3) {
              Text(c.name).font(.headline)
              if !c.sub.isEmpty { Text(c.sub).font(.caption).foregroundStyle(selection.wrappedValue == c.id ? Theme.onLime.opacity(0.75) : Theme.muted) }
            }
            Spacer()
            if selection.wrappedValue == c.id { Image(systemName: "checkmark.circle.fill") }
          }
          .padding(16)
          .foregroundStyle(selection.wrappedValue == c.id ? Theme.onLime : Theme.text)
          .background(selection.wrappedValue == c.id ? Theme.lime : Theme.s1, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
          .overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).strokeBorder(Theme.line2))
        }
        .buttonStyle(.plain)
      }
    }
  }

  private func setPlayer(_ i: Int, _ v: String) {
    var list = a.favPlayers
    while list.count <= i { list.append("") }
    list[i] = String(v.prefix(40))
    a.favPlayers = list
  }

  // MARK: Moving on

  /// The same checks as each website step before moving on; the last step saves everything.
  private func next() {
    message = nil
    switch current {
    case .name where a.name.trimmingCharacters(in: .whitespaces).count < 2: message = t("Escribe tu nombre o apodo.")
    case .birth where !birthSet: message = t("Elige tu fecha de nacimiento.")
    case .birth where (age ?? 0) < 13: message = t("Necesitas tener 13 años o más para usar Venze.")
    case .area where a.state.isEmpty || a.area.isEmpty: message = t("Elige tu región y tu ciudad o distrito.")
    case .category where a.category.isEmpty: message = t("Elige tu nivel.")
    case .position where a.position.isEmpty: message = t("Elige tu posición.")
    case .foot where a.foot.isEmpty: message = t("Elige tu pierna buena.")
    case .plays where a.playAreas.isEmpty: message = t("Toca al menos una zona donde juegas.")
    default: break
    }
    if message != nil { Haptic.error(); return }
    if !last { step += 1; Haptic.tap(); return }
    save()
  }

  private func save() {
    let f = DateFormatter(); f.calendar = Calendar(identifier: .gregorian); f.locale = Locale(identifier: "en_US_POSIX"); f.dateFormat = "yyyy-MM-dd"
    a.birth = f.string(from: birth)
    a.favPlayers = a.favPlayers.map { $0.trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty }
    busy = true
    Task {
      do { try await app.api.finishSetup(a); Haptic.success(); await app.reload() }
      catch {
        let e = VenzeError.from(error)
        message = e.message; Haptic.error()
        // a refused name goes back to the name step
        if e.message.lowercased().contains("nombre") { step = 0 }
      }
      busy = false
    }
  }
}

/// Country, region and city or district, from the same lists as the website, or the phone's location.
struct AreaPickerView: View {
  @Binding var country: String
  @Binding var state: String
  @Binding var area: String
  @Environment(AppModel.self) private var app
  @State private var states: [AreaState] = []
  @State private var cities: [String] = []
  @State private var query = ""
  @State private var locating = false
  @State private var note: String?

  var body: some View {
    VStack(alignment: .leading, spacing: 12) {
      Button { Task { await locate() } } label: {
        Label(locating ? t("Buscando…") : t("Usar mi ubicación"), systemImage: "location.fill")
      }
      .buttonStyle(SecondaryButton()).disabled(locating)
      if let n = note { Text(n).font(.caption).foregroundStyle(Theme.muted) }

      Picker(t("País"), selection: $country) {
        ForEach(Region.all.values.sorted { $0.name < $1.name }, id: \.code) { Text($0.name).tag($0.code) }
      }
      .pickerStyle(.menu).tint(Theme.lime)
      .onChange(of: country) { state = ""; area = ""; Task { await loadStates() } }

      if !states.isEmpty {
        Picker(t("Región"), selection: $state) {
          Text(t("Elige tu región")).tag("")
          ForEach(states) { Text($0.name).tag($0.code) }
        }
        .pickerStyle(.menu).tint(Theme.lime)
        .onChange(of: state) { area = ""; query = ""; Task { await loadCities() } }
      }

      if !state.isEmpty {
        if !area.isEmpty {
          Label(area, systemImage: "checkmark.circle.fill").font(.headline).foregroundStyle(Theme.lime)
        }
        TextField("", text: $query, prompt: Text(t("Busca tu ciudad o distrito")).foregroundStyle(Theme.muted2)).modifier(FieldStyle(on: false))
        LazyVStack(spacing: 0) {
          ForEach(shown, id: \.self) { c in
            Button { area = c; Haptic.tap() } label: {
              HStack { Text(c); Spacer(); if c == area { Image(systemName: "checkmark").foregroundStyle(Theme.lime) } }
                .padding(.vertical, 12).contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            Divider().overlay(Theme.line)
          }
        }
      }
    }
    .task { if states.isEmpty { await loadStates(); if !state.isEmpty { await loadCities() } } }
  }

  private var shown: [String] {
    let q = query.folding(options: [.diacriticInsensitive, .caseInsensitive], locale: nil).trimmingCharacters(in: .whitespaces)
    let list = q.isEmpty ? cities : cities.filter { $0.folding(options: [.diacriticInsensitive, .caseInsensitive], locale: nil).contains(q) }
    return Array(list.prefix(80))
  }

  private func loadStates() async {
    do { states = try await app.api.states(country: country) } catch { note = VenzeError.from(error).message }
  }
  private func loadCities() async {
    guard !state.isEmpty else { cities = []; return }
    do { cities = try await app.api.cities(country: country, state: state) } catch { note = VenzeError.from(error).message }
  }

  private func locate() async {
    locating = true; note = nil
    defer { locating = false }
    guard let l = await Location.shared.current() else { note = t("Permite la ubicación, o elige tu zona en la lista."); return }
    guard let p = try? await app.api.nearestPlace(lat: l.coordinate.latitude, lng: l.coordinate.longitude) else {
      note = t("No encontramos tu zona. Elígela en la lista."); return
    }
    country = p.country
    await loadStates()
    state = p.state
    await loadCities()
    area = p.area
    Haptic.success()
  }
}

/// Pick a photo from the library; it's uploaded to the player's own folder and shown right away.
struct AvatarPicker: View {
  @Binding var path: String?
  let name: String
  @Environment(AppModel.self) private var app
  @State private var item: PhotosPickerItem?
  @State private var image: UIImage?
  @State private var busy = false
  @State private var error: String?

  var body: some View {
    VStack(spacing: 14) {
      ZStack {
        if let image { Image(uiImage: image).resizable().scaledToFill() } else { Initials(name: name.isEmpty ? "?" : name, size: 140) }
        if busy { Color.black.opacity(0.4); ProgressView().tint(Theme.lime) }
      }
      .frame(width: 140, height: 140).clipShape(Circle())
      .overlay(Circle().strokeBorder(Theme.lime, lineWidth: 3))
      PhotosPicker(selection: $item, matching: .images) {
        Label(image == nil ? t("Elegir una foto") : t("Cambiar la foto"), systemImage: "photo.on.rectangle")
      }
      .buttonStyle(SecondaryButton())
      if let e = error { Notice(text: e) }
    }
    .frame(maxWidth: .infinity)
    .onChange(of: item) { Task { await load() } }
  }

  private func load() async {
    guard let item else { return }
    busy = true; error = nil
    defer { busy = false }
    guard let data = try? await item.loadTransferable(type: Data.self), let picked = UIImage(data: data) else { error = t("No pudimos abrir esa foto."); return }
    // a square crop, 800 px, as JPEG: small and sharp on a player card
    let side = min(picked.size.width, picked.size.height)
    let crop = CGRect(x: (picked.size.width - side) / 2, y: (picked.size.height - side) / 2, width: side, height: side)
    let square = UIGraphicsImageRenderer(size: CGSize(width: 800, height: 800)).image { _ in
      picked.draw(in: CGRect(x: -crop.minX * 800 / side, y: -crop.minY * 800 / side, width: picked.size.width * 800 / side, height: picked.size.height * 800 / side))
    }
    guard let jpeg = square.jpegData(compressionQuality: 0.85) else { error = t("No pudimos abrir esa foto."); return }
    do { path = try await app.api.upload(jpeg, folder: "avatar", ext: "jpg", contentType: "image/jpeg"); image = square; Haptic.success() }
    catch { self.error = VenzeError.from(error).message }
  }
}

/// Favourite club and national team, from the same list the website offers (your country first).
struct TeamPickers: View {
  @Binding var club: String
  @Binding var national: String
  let country: String
  @Environment(AppModel.self) private var app
  @State private var teams: [TeamOption] = []

  var body: some View {
    VStack(spacing: 12) {
      picker(t("Club"), kind: "club", selection: $club)
      picker(t("Selección"), kind: "national", selection: $national)
    }
    .task { if teams.isEmpty { teams = (try? await app.api.teams()) ?? [] } }
  }

  private func picker(_ label: String, kind: String, selection: Binding<String>) -> some View {
    let list = teams.filter { $0.kind == kind }
    let ordered = list.filter { $0.country == country } + list.filter { $0.country != country }
    return HStack {
      Text(label).foregroundStyle(Theme.muted)
      Spacer()
      Picker(label, selection: selection) {
        Text(t("Ninguno")).tag("")
        ForEach(ordered) { Text($0.name).tag($0.id) }
      }
      .pickerStyle(.menu).tint(Theme.lime)
    }
    .padding(.horizontal, 16).frame(minHeight: 54)
    .background(Theme.s1, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
  }
}

/// Up to three areas where the player plays: their own and the ones around it.
struct PlayAreas: View {
  let country: String
  let state: String
  let home: String
  @Binding var picked: [String]
  @Environment(AppModel.self) private var app
  @State private var near: [String] = []

  var body: some View {
    FlowChips(items: near, picked: $picked, limit: 3)
      .task {
        near = (try? await app.api.nearbyCities(country: country, state: state, near: home)) ?? [home]
        if !near.contains(home) { near.insert(home, at: 0) }
        if picked.isEmpty { picked = [home] }
      }
  }
}

/// Chips you tap to pick, up to a limit.
struct FlowChips: View {
  let items: [String]
  @Binding var picked: [String]
  let limit: Int

  var body: some View {
    LazyVGrid(columns: [GridItem(.adaptive(minimum: 130), spacing: 8)], alignment: .leading, spacing: 8) {
      ForEach(items, id: \.self) { item in
        let on = picked.contains(item)
        Button {
          if on { picked.removeAll { $0 == item } } else if picked.count < limit { picked.append(item) } else { Haptic.error(); return }
          Haptic.tap()
        } label: {
          Text(item).font(.subheadline.weight(.semibold)).lineLimit(1).minimumScaleFactor(0.8)
            .padding(.horizontal, 12).padding(.vertical, 10).frame(maxWidth: .infinity)
            .foregroundStyle(on ? Theme.onLime : Theme.text)
            .background(on ? Theme.lime : Theme.s2, in: Capsule())
        }
        .buttonStyle(.plain)
      }
    }
  }
}
