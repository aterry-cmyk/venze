import SwiftUI
import VenzeKit

/// Entrar, the website's sign-in: email and password, forgot password, and "Crear cuenta" for new players.
struct WelcomeView: View {
  @Environment(AppModel.self) private var app
  @State private var email = ""
  @State private var password = ""
  @State private var busy = false
  @State private var message: (text: String, ok: Bool)?
  @State private var signUp = false
  @FocusState private var focus: Field?
  enum Field { case email, password }

  var body: some View {
    ZStack(alignment: .top) {
      // the website's sign-in: the photo fading into the dark, light beams, the mark and wordmark
      VenzeBackground()
      Image("Welcome").resizable().scaledToFill()
        .frame(height: 560).frame(maxWidth: .infinity).clipped()
        .overlay(LinearGradient(stops: [.init(color: Theme.bg.opacity(0.25), location: 0), .init(color: Theme.bg.opacity(0.35), location: 0.4), .init(color: Theme.bg, location: 0.96)],
                                startPoint: .top, endPoint: .bottom))
        .ignoresSafeArea()
      ScrollView {
        VStack(alignment: .leading, spacing: 14) {
          VStack(spacing: 4) {
            Image("Mark").resizable().scaledToFit().frame(width: 74).shadow(color: Theme.lime.opacity(0.5), radius: 16)
            Text("VENZE").font(Theme.display(62)).foregroundStyle(Theme.lime).shadow(color: Theme.lime.opacity(0.35), radius: 14)
            Text(t("Juega. Graba. Compite.").uppercased()).font(.system(size: 12, weight: .bold)).tracking(3).foregroundStyle(.white.opacity(0.85))
          }
          .frame(maxWidth: .infinity)
          .padding(.top, 70)

          Text(t("ENTRAR")).font(Theme.display(44)).padding(.top, 18)
          label(t("Correo"))
          field(t("Correo"), text: $email, field: .email)
            .textContentType(.username).keyboardType(.emailAddress).textInputAutocapitalization(.never).autocorrectionDisabled()
            .submitLabel(.next).onSubmit { focus = .password }
          label(t("Contraseña"))
          SecureField("", text: $password, prompt: Text(t("Contraseña")).foregroundStyle(Theme.muted2))
            .textContentType(.password).submitLabel(.go).onSubmit(signIn)
            .focused($focus, equals: .password)
            .modifier(FieldStyle(on: focus == .password))

          if let m = message { Notice(text: m.text, ok: m.ok) }

          Button(action: signIn) { Text(t("Entrar")) }
            .buttonStyle(PrimaryButton(busy: busy, arrow: true))
            .disabled(busy)
            .padding(.top, 6)

          HStack {
            Spacer()
            Button(t("¿Olvidaste tu contraseña?"), action: reset).font(.footnote).foregroundStyle(Theme.muted)
          }
          HStack(spacing: 4) {
            Text(t("¿Eres nuevo?")).foregroundStyle(Theme.muted)
            Button(t("Crear cuenta")) { signUp = true }.foregroundStyle(Theme.lime).fontWeight(.bold)
          }
          .font(.subheadline)
          .frame(maxWidth: .infinity)
          .padding(.top, 6)
          Text(t("Al entrar aceptas los términos y la política de privacidad de Venze."))
            .font(.caption).foregroundStyle(Theme.muted2).multilineTextAlignment(.center).frame(maxWidth: .infinity)
        }
        .padding(.horizontal, 24)
        .padding(.bottom, 40)
      }
      .scrollDismissesKeyboard(.interactively)
    }
    .sheet(isPresented: $signUp) { SignUpView() }
  }

  private func label(_ s: String) -> some View { Text(s).font(.system(size: 13, weight: .semibold)).foregroundStyle(Theme.muted).padding(.top, 4) }

  private func field(_ label: String, text: Binding<String>, field: Field) -> some View {
    TextField("", text: text, prompt: Text(label).foregroundStyle(Theme.muted2))
      .focused($focus, equals: field)
      .modifier(FieldStyle(on: focus == field))
  }

  private func signIn() {
    guard !email.isEmpty, !password.isEmpty else { message = (t("Escribe tu correo y tu contraseña."), false); Haptic.error(); return }
    busy = true; message = nil; focus = nil
    Task {
      do { try await app.api.signIn(email: email, password: password); Haptic.success() }
      catch { message = (VenzeError.from(error).message, false); Haptic.error() }
      busy = false
    }
  }

  private func reset() {
    guard email.contains("@") else { message = (t("Escribe tu correo arriba y vuelve a tocar «Olvidé mi contraseña»."), false); return }
    Task {
      do { try await app.api.sendPasswordReset(email: email); message = (t("Te enviamos un enlace para cambiar tu contraseña."), true) }
      catch { message = (VenzeError.from(error).message, false) }
    }
  }
}
