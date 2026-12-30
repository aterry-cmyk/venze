import SwiftUI
import WebKit
import VenzeKit

/// The official player of TikTok, YouTube, Instagram or Facebook (same addresses as the website's lib/embeds.ts).
/// Nothing is downloaded. TikTok and YouTube start by themselves, muted; Instagram and Facebook play on a tap — their rule.
struct EmbedPlayer: UIViewRepresentable {
  let kind: FeedPost.Kind
  let id: String
  let sound: Bool

  static func src(_ kind: FeedPost.Kind, _ id: String) -> URL? {
    switch kind {
    case .youtube:
      return URL(string: "https://www.youtube-nocookie.com/embed/\(id)?playsinline=1&rel=0&modestbranding=1&autoplay=1&mute=1&loop=1&playlist=\(id)&controls=0&enablejsapi=1&origin=\(VenzeConfig.site.absoluteString)")
    case .tiktok:
      return URL(string: "https://www.tiktok.com/player/v1/\(id)?loop=1&music_info=1&description=1&rel=0&autoplay=1&controls=0&progress_bar=0&play_button=0&volume_control=0&fullscreen_button=0&timestamp=0")
    case .instagram:
      return URL(string: "https://www.instagram.com/p/\(id)/embed/")
    case .facebook:
      let href = "https://www.facebook.com/watch/?v=\(id)".addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? ""
      return URL(string: "https://www.facebook.com/plugins/video.php?href=\(href)&show_text=false&width=480")
    default: return nil
    }
  }

  func makeUIView(context: Context) -> WKWebView {
    let config = WKWebViewConfiguration()
    config.allowsInlineMediaPlayback = true
    config.mediaTypesRequiringUserActionForPlayback = []
    let web = WKWebView(frame: .zero, configuration: config)
    web.isOpaque = false
    web.backgroundColor = .black
    web.scrollView.isScrollEnabled = kind == .instagram
    web.scrollView.backgroundColor = .black
    if let url = Self.src(kind, id) {
      var req = URLRequest(url: url)
      req.setValue(VenzeConfig.site.absoluteString, forHTTPHeaderField: "Referer")
      web.load(req)
    }
    return web
  }

  func updateUIView(_ web: WKWebView, context: Context) {
    // the player page is loaded directly (not inside another page), so its <video> can be muted or unmuted
    guard kind == .youtube || kind == .tiktok else { return }
    web.evaluateJavaScript("document.querySelectorAll('video').forEach(function(v){v.muted=\(!sound)})")
  }
}

/// A still for an embed that isn't on screen (only YouTube serves one without its API).
struct EmbedPoster: View {
  let kind: FeedPost.Kind
  let id: String
  var body: some View {
    ZStack {
      Color.black
      if kind == .youtube {
        AsyncImage(url: URL(string: "https://i.ytimg.com/vi/\(id)/hqdefault.jpg")) { img in img.resizable().scaledToFit() } placeholder: { Color.black }
      }
      Image(systemName: "play.fill").font(.system(size: 40)).foregroundStyle(.white.opacity(0.85))
    }
  }
}
