import SwiftUI
import PhotosUI
import VenzeKit

/// Edit your profile: photo, name, bio, where you live, position, foot, favourite teams (the website's edit page).
/// The name and bio are read by the moderator on Venze's server.
struct EditProfileView: View {
  @Environment(AppModel.self) private var app
  @Environment(\.dismiss) private var dismiss
  @State private var name = ""
  @State private var bio = ""
  @State private var position = ""
  @State private var foot = ""
  @State private var country = "PE"
  @State private var state = ""
  @State private var area = ""
  @State private var club = ""
  @State private var national = ""
  @State private var avatarPath: String?
  @State private var loaded = false
  @State private var busy = false
  @State private var message: String?

  var body: some View {
    Form {
      Section {
        AvatarPicker(path: $avatarPath, name: name)
          .listRowBackground(Color.clear)
      }
      Section(t("Tú")) {
        TextField(t("Nombre o apodo"), text: $name)
        TextField(t("Algo sobre ti (opcional)"), text: $bio, axis: .vertical).lineLimit(2...4)
          .onChange(of: bio) { if bio.count > 160 { bio = String(bio.prefix(160)) } }
      }
      Section(t("Juegas")) {
        Picker(t("Posición"), selection: $position) {
          Text(t("Sin elegir")).tag("")
          ForEach(SetupRules.positions) { Text($0.name).tag($0.id) }
        }
        Picker(t("Pierna buena"), selection: $foot) {
          Text(t("Sin elegir")).tag("")
          ForEach(SetupRules.feet) { Text($0.name).tag($0.id) }
        }
      }
      Section(t("Dónde vives")) {
        AreaPickerView(country: $country, state: $state, area: $area)
      }
      Section(t("Tus equipos")) {
        TeamPickers(club: $club, national: $national, country: country)
          .listRowBackground(Color.clear)
      }
      Section {
        if let m = message { Notice(text: m) }
        Button(action: save) { Text(t("Guardar")) }
          .buttonStyle(PrimaryButton(busy: busy)).disabled(busy || !loaded)
          .listRowBackground(Color.clear).listRowInsets(EdgeInsets())
      }
    }
    .venzeScreen()
    .navigationTitle(t("Editar perfil")).navigationBarTitleDisplayMode(.inline)
    .task { await load() }
  }

  private func load() async {
    guard let me = app.me, !loaded else { return }
    let p = me.profile
    name = p.displayName; bio = p.bio ?? ""; position = p.position ?? ""; foot = p.foot ?? ""
    country = p.country; state = p.state ?? ""; area = p.area ?? ""; avatarPath = p.avatarPath
    if let d = try? await app.api.profileDetails(me.id) { club = d.favClub ?? ""; national = d.favNational ?? "" }
    loaded = true
  }

  private func save() {
    busy = true; message = nil
    Task {
      do {
        try await app.api.editProfile(ProfileEdit(name: name, bio: bio, position: position, foot: foot, country: country, state: state,
                                                  area: area, favClub: club, favNational: national))
        if let path = avatarPath, path != app.me?.profile.avatarPath { try await app.api.setAvatar(path: path) }
        Haptic.success()
        await app.reload()
        dismiss()
      } catch { message = VenzeError.from(error).message; Haptic.error() }
      busy = false
    }
  }
}
