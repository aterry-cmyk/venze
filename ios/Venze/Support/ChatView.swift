import SwiftUI
import VenzeKit

/// A live chat (a game's or a team's): messages arrive as they're sent; what you write is read by the moderator first.
struct ChatView: View {
  var game: UUID? = nil
  var crew: UUID? = nil
  var names: [UUID: String] = [:]
  var initial: [ChatMessage] = []
  var compact = false
  @Environment(AppModel.self) private var app
  @State private var messages: [ChatMessage] = []
  @State private var text = ""
  @State private var sending = false
  @State private var error: String?

  var body: some View {
    VStack(spacing: 8) {
      ScrollViewReader { proxy in
        ScrollView {
          LazyVStack(alignment: .leading, spacing: 8) {
            if messages.isEmpty { Text(t("Todavía no hay mensajes.")).font(.subheadline).foregroundStyle(Theme.muted).frame(maxWidth: .infinity).padding(.vertical, 20) }
            ForEach(messages) { m in bubble(m).id(m.id) }
          }
          .padding(.vertical, 6)
        }
        .frame(minHeight: compact ? 120 : nil, maxHeight: compact ? 320 : .infinity)
        .onChange(of: messages.count) { if let last = messages.last { withAnimation { proxy.scrollTo(last.id, anchor: .bottom) } } }
        .onAppear { if let last = messages.last { proxy.scrollTo(last.id, anchor: .bottom) } }
      }
      if let e = error { Notice(text: e) }
      HStack(spacing: 10) {
        TextField("", text: $text, prompt: Text(t("Escribe un mensaje")).foregroundStyle(Theme.muted2), axis: .vertical)
          .lineLimit(1...4)
          .padding(.horizontal, 14).padding(.vertical, 10)
          .background(Theme.s2, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
        Button(action: send) {
          if sending { ProgressView().tint(Theme.onLime) } else { Image(systemName: "arrow.up").font(.headline) }
        }
        .foregroundStyle(Theme.onLime).frame(width: 40, height: 40).background(Theme.lime, in: Circle())
        .disabled(sending || text.trimmingCharacters(in: .whitespaces).isEmpty)
      }
    }
    .task {
      messages = initial
      if let crew, initial.isEmpty { messages = (try? await app.api.messages(crew: crew)) ?? [] }
      for await m in app.api.liveMessages(game: game, crew: crew) where !messages.contains(where: { $0.id == m.id }) {
        messages.append(m)
        if m.userId != app.me?.id { Haptic.tap() }
      }
    }
  }

  private func bubble(_ m: ChatMessage) -> some View {
    let mine = m.userId == app.me?.id
    return VStack(alignment: mine ? .trailing : .leading, spacing: 2) {
      if !mine { Text(names[m.userId] ?? t("Jugador")).font(.caption2.weight(.semibold)).foregroundStyle(Theme.muted) }
      Text(m.body)
        .padding(.horizontal, 12).padding(.vertical, 8)
        .foregroundStyle(mine ? Theme.onLime : Theme.text)
        .background(mine ? Theme.lime : Theme.s2, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
    }
    .frame(maxWidth: .infinity, alignment: mine ? .trailing : .leading)
  }

  private func send() {
    let body = text
    sending = true; error = nil
    Task {
      do {
        let m = try await app.api.sendMessage(game: game, crew: crew, body: body)
        text = ""
        if !messages.contains(where: { $0.id == m.id }) { messages.append(m) }
      } catch { self.error = VenzeError.from(error).message; Haptic.error() }
      sending = false
    }
  }
}
