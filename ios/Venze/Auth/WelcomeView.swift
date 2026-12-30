import SwiftUI
import VenzeKit

/// Sign in with email and password. A new account is made on the website's sign-up screens, shown inside the app.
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
    ScrollView {
      VStack(spacing: 22) {
        Image("Mark").resizable().scaledToFit().frame(width: 92).padding(.top, 56)
        VStack(spacing: 6) {
          Text("FÚTBOL CON TU GENTE").font(Theme.display(34)).multilineTextAlignment(.center)
          Text("Canchas cerca, arma el partido, divide la cancha y muestra tus goles.")
            .font(.subheadline).foregroundStyle(Theme.muted).multilineTextAlignment(.center)
        }
        .padding(.bottom, 8)

        VStack(spacing: 12) {
          field("Correo", text: $email, field: .email)
            .textContentType(.username).keyboardType(.emailAddress).textInputAutocapitalization(.never).autocorrectionDisabled()
            .submitLabel(.next).onSubmit { focus = .password }
          SecureField("", text: $password, prompt: Text("Contraseña").foregroundStyle(Theme.muted2))
            .textContentType(.password).submitLabel(.go).onSubmit(signIn)
            .focused($focus, equals: .password)
            .modifier(FieldStyle(on: focus == .password))
        }

        if let m = message { Notice(text: m.text, ok: m.ok) }

        Button(action: signIn) { Text("Entrar") }
          .buttonStyle(PrimaryButton(busy: busy))
          .disabled(busy)

        HStack {
          Button("Olvidé mi contraseña", action: reset).font(.footnote.weight(.semibold)).foregroundStyle(Theme.muted)
          Spacer()
        }

        Divider().overlay(Theme.line).padding(.vertical, 6)

        Button { signUp = true } label: { Text("Crear una cuenta") }
          .buttonStyle(SecondaryButton())
        Text("Al entrar aceptas los términos y la política de privacidad de Venze.")
          .font(.caption).foregroundStyle(Theme.muted2).multilineTextAlignment(.center)
      }
      .padding(.horizontal, 24)
      .padding(.bottom, 40)
    }
    .scrollDismissesKeyboard(.interactively)
    .background(alignment: .top) {
      RadialGradient(colors: [Theme.lime.opacity(0.16), .clear], center: .top, startRadius: 0, endRadius: 380).ignoresSafeArea()
    }
    .sheet(isPresented: $signUp) {
      NavigationStack {
        WebScreen(path: "/signup", onSessionChange: { Task { await app.reload(); if app.phase != .signedOut { signUp = false } } })
          .navigationTitle("Crear cuenta").navigationBarTitleDisplayMode(.inline)
          .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Cerrar") { signUp = false } } }
      }
    }
  }

  private func field(_ label: String, text: Binding<String>, field: Field) -> some View {
    TextField("", text: text, prompt: Text(label).foregroundStyle(Theme.muted2))
      .focused($focus, equals: field)
      .modifier(FieldStyle(on: focus == field))
  }

  private func signIn() {
    guard !email.isEmpty, !password.isEmpty else { message = ("Escribe tu correo y tu contraseña.", false); Haptic.error(); return }
    busy = true; message = nil; focus = nil
    Task {
      do { try await app.api.signIn(email: email, password: password); Haptic.success() }
      catch { message = (VenzeError.from(error).message, false); Haptic.error() }
      busy = false
    }
  }

  private func reset() {
    guard email.contains("@") else { message = ("Escribe tu correo arriba y vuelve a tocar «Olvidé mi contraseña».", false); return }
    Task {
      do { try await app.api.sendPasswordReset(email: email); message = ("Te enviamos un enlace para cambiar tu contraseña.", true) }
      catch { message = (VenzeError.from(error).message, false) }
    }
  }
}

/// Text fields with the lime glow when focused.
struct FieldStyle: ViewModifier {
  var on = false
  func body(content: Content) -> some View {
    content
      .font(.body)
      .padding(.horizontal, 16)
      .frame(minHeight: 54)
      .background(Theme.s1, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
      .overlay(RoundedRectangle(cornerRadius: 16, style: .continuous).strokeBorder(on ? Theme.lime.opacity(0.7) : Theme.line2, lineWidth: on ? 1.5 : 1))
      .animation(.easeOut(duration: 0.15), value: on)
  }
}
