import SwiftUI
import VenzeKit

/// Create an account: email and password (the website's rules), then confirm the email and come back.
struct SignUpView: View {
  @Environment(AppModel.self) private var app
  @Environment(\.dismiss) private var dismiss
  @State private var email = ""
  @State private var password = ""
  @State private var busy = false
  @State private var message: (text: String, ok: Bool)?
  @State private var waiting = false       // the confirmation email was sent
  @FocusState private var focus: Field?
  enum Field { case email, password }

  var body: some View {
    NavigationStack {
      ScrollView {
        VStack(alignment: .leading, spacing: 18) {
          if waiting { confirm } else { form }
          if let m = message { Notice(text: m.text, ok: m.ok) }
        }
        .padding(24)
      }
      .scrollDismissesKeyboard(.interactively)
      .venzeScreen()
      .toolbar { ToolbarItem(placement: .cancellationAction) { Button(t("Cerrar")) { dismiss() } } }
      .onChange(of: app.confirmedLink) { if app.confirmedLink { signInAfterConfirming() } }
    }
  }

  private var form: some View {
    VStack(alignment: .leading, spacing: 14) {
      Text(t("CREA TU CUENTA")).font(Theme.display(36))
      Text(t("Con tu correo. Después armas tu perfil de jugador.")).font(.subheadline).foregroundStyle(Theme.muted)
      TextField("", text: $email, prompt: Text(t("Correo")).foregroundStyle(Theme.muted2))
        .textContentType(.emailAddress).keyboardType(.emailAddress).textInputAutocapitalization(.never).autocorrectionDisabled()
        .focused($focus, equals: .email).submitLabel(.next).onSubmit { focus = .password }
        .modifier(FieldStyle(on: focus == .email))
      SecureField("", text: $password, prompt: Text(t("Contraseña")).foregroundStyle(Theme.muted2))
        .textContentType(.newPassword).focused($focus, equals: .password).submitLabel(.go).onSubmit(create)
        .modifier(FieldStyle(on: focus == .password))
      Text(t("Al menos 8 caracteres, con letras y un número.")).font(.caption).foregroundStyle(Theme.muted)
      Button(action: create) { Text(t("Crear cuenta")) }.buttonStyle(PrimaryButton(busy: busy)).disabled(busy).padding(.top, 6)
      Text(t("Al crear tu cuenta aceptas los términos y la política de privacidad de Venze."))
        .font(.caption).foregroundStyle(Theme.muted2)
      HStack(spacing: 16) {
        Link(t("Términos"), destination: VenzeConfig.page("/terms"))
        Link(t("Privacidad"), destination: VenzeConfig.page("/privacy"))
      }
      .font(.caption.weight(.semibold))
    }
  }

  private var confirm: some View {
    VStack(alignment: .leading, spacing: 14) {
      Image(systemName: "envelope.badge.fill").font(.system(size: 44)).foregroundStyle(Theme.lime)
      Text(t("REVISA TU CORREO")).font(Theme.display(34))
      Text(t("Te enviamos un enlace a \(email). Tócalo para confirmar tu cuenta y vuelve aquí."))
        .foregroundStyle(Theme.muted)
      Button(action: signInAfterConfirming) { Text(t("Ya confirmé")) }.buttonStyle(PrimaryButton(busy: busy)).disabled(busy)
      Button(t("Reenviar el correo"), action: resend).buttonStyle(SecondaryButton())
      Button(t("Usar otro correo")) { waiting = false; message = nil }.font(.footnote.weight(.semibold)).foregroundStyle(Theme.muted)
    }
  }

  private func create() {
    if let p = SetupRules.emailProblem(email) ?? SetupRules.passwordProblem(password) { message = (p, false); Haptic.error(); return }
    busy = true; message = nil; focus = nil
    Task {
      do {
        let mustConfirm = try await app.api.signUp(email: email, password: password)
        Haptic.success()
        if mustConfirm { waiting = true } else { dismiss() }   // signed in: the app moves on to setup by itself
      } catch { message = (VenzeError.from(error).message, false); Haptic.error() }
      busy = false
    }
  }

  private func signInAfterConfirming() {
    busy = true; message = nil
    Task {
      do { try await app.api.signIn(email: email, password: password); Haptic.success(); dismiss() }
      catch { message = (VenzeError.from(error).message, false); Haptic.error() }
      busy = false
      app.confirmedLink = false
    }
  }

  private func resend() {
    Task {
      do { try await app.api.resendConfirmation(email: email); message = (t("Te lo enviamos de nuevo."), true) }
      catch { message = (VenzeError.from(error).message, false) }
    }
  }
}
