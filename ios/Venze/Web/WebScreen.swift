import SwiftUI
import WebKit
import VenzeKit

/// The website's session cookies, written from the app's session so screens shown from the website know who's
/// signed in (see VenzeKit's WebSession).
enum WebCookies {
  static var store: WKHTTPCookieStore { WKWebsiteDataStore.default().httpCookieStore }
  static var host: String { VenzeConfig.site.host! }

  @MainActor
  static func write(from api: VenzeAPI) async {
    let pieces = await api.webCookies()
    guard !pieces.isEmpty else { return }
    // drop pieces a longer session left behind, then write the current ones
    await remove(names: Set(WebSession.allNames()).subtracting(pieces.map(\.name)))
    for p in pieces {
      guard let c = HTTPCookie(properties: [
        .domain: host, .path: "/", .name: p.name, .value: p.value, .secure: "TRUE",
        .expires: Date().addingTimeInterval(400 * 86400), .sameSitePolicy: HTTPCookieStringPolicy.sameSiteLax,
      ]) else { continue }
      await store.setCookie(c)
    }
  }

  static func clear() {
    Task { @MainActor in await remove(names: Set(WebSession.allNames())) }
  }

  @MainActor
  static func current() async -> [String: String] {
    let all = await store.allCookies()
    return Dictionary(all.filter { $0.domain.hasSuffix(host) }.map { ($0.name, $0.value) }, uniquingKeysWith: { a, _ in a })
  }

  @MainActor
  private static func remove(names: Set<String>) async {
    for c in await store.allCookies() where c.domain.hasSuffix(host) && names.contains(c.name) { await store.deleteCookie(c) }
  }
}

/// A screen of the website inside the app, for the parts not yet rebuilt natively. Signed in with the app's session;
/// the website's own tab bar is hidden (the app has its own); other sites open in Safari.
struct WebScreen: View {
  let path: String
  var onSessionChange: (() -> Void)?
  @Environment(AppModel.self) private var app
  @State private var ready = false
  @State private var progress = 0.0

  var body: some View {
    ZStack(alignment: .top) {
      Theme.bg.ignoresSafeArea()
      if ready {
        WebView(url: VenzeConfig.page(path), progress: $progress, onCookies: {
          Task {
            if await app.api.adoptWebSession(cookies: await WebCookies.current()) { onSessionChange?() }
          }
        })
        .ignoresSafeArea(edges: .bottom)
      }
      if progress < 1 {
        ProgressView(value: max(progress, 0.05)).tint(Theme.lime).frame(height: 2)
      }
    }
    .task {
      await WebCookies.write(from: app.api)
      ready = true
    }
  }
}

private struct WebView: UIViewRepresentable {
  let url: URL
  @Binding var progress: Double
  var onCookies: () -> Void

  /// Hides the website's bottom tab bar inside the app.
  static let css = ".tabs{display:none!important} .app{padding-bottom:12px!important}"

  func makeCoordinator() -> Coordinator { Coordinator(self) }

  func makeUIView(context: Context) -> WKWebView {
    let config = WKWebViewConfiguration()
    config.websiteDataStore = .default()
    config.applicationNameForUserAgent = "Mobile/15E148 \(VenzeConfig.userAgentTag)"
    config.allowsInlineMediaPlayback = true
    config.mediaTypesRequiringUserActionForPlayback = []
    let js = "var s=document.createElement('style');s.textContent=\(String(reflecting: Self.css));document.documentElement.appendChild(s);"
    config.userContentController.addUserScript(WKUserScript(source: js, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
    let web = WKWebView(frame: .zero, configuration: config)
    web.isOpaque = false
    web.backgroundColor = UIColor(Theme.bg)
    web.scrollView.backgroundColor = UIColor(Theme.bg)
    web.allowsBackForwardNavigationGestures = true
    web.navigationDelegate = context.coordinator
    web.uiDelegate = context.coordinator
    let refresh = UIRefreshControl()
    refresh.tintColor = UIColor(Theme.lime)
    refresh.addTarget(context.coordinator, action: #selector(Coordinator.reload(_:)), for: .valueChanged)
    web.scrollView.refreshControl = refresh
    context.coordinator.observe(web)
    WebCookies.store.add(context.coordinator)
    web.load(URLRequest(url: url))
    return web
  }

  func updateUIView(_ web: WKWebView, context: Context) {}

  static func dismantleUIView(_ web: WKWebView, coordinator: Coordinator) {
    WebCookies.store.remove(coordinator)
  }

  final class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate, WKHTTPCookieStoreObserver {
    var parent: WebView
    private var watch: NSKeyValueObservation?
    weak var web: WKWebView?
    init(_ parent: WebView) { self.parent = parent }

    func observe(_ web: WKWebView) {
      self.web = web
      watch = web.observe(\.estimatedProgress, options: [.new]) { [weak self] w, _ in
        let p = w.estimatedProgress
        DispatchQueue.main.async { self?.parent.progress = p }
      }
    }

    @objc func reload(_ sender: UIRefreshControl) {
      web?.reload()
      DispatchQueue.main.asyncAfter(deadline: .now() + 0.6) { sender.endRefreshing() }
    }

    // the website refreshed or created a session (sign-up, setup): hand it to the app
    func cookiesDidChange(in cookieStore: WKHTTPCookieStore) {
      DispatchQueue.main.async { self.parent.onCookies() }
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
      guard let url = action.request.url else { return .allow }
      let ours = url.host == VenzeConfig.site.host || url.host?.hasSuffix(".supabase.co") == true || url.scheme == "about" || url.scheme == "blob"
      if ours || action.targetFrame?.isMainFrame == false { return .allow }
      // everything else (WhatsApp, maps, other sites) opens outside the app
      _ = await UIApplication.shared.open(url)
      return .cancel
    }

    // links that open a new window stay in this one
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
      if let url = action.request.url { webView.load(URLRequest(url: url)) }
      return nil
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo) async -> Bool {
      await withCheckedContinuation { done in
        let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "Cancelar", style: .cancel) { _ in done.resume(returning: false) })
        alert.addAction(UIAlertAction(title: "Aceptar", style: .default) { _ in done.resume(returning: true) })
        UIApplication.shared.topController?.present(alert, animated: true)
      }
    }

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo) async {
      await withCheckedContinuation { (done: CheckedContinuation<Void, Never>) in
        let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in done.resume() })
        UIApplication.shared.topController?.present(alert, animated: true)
      }
    }
  }
}

extension UIApplication {
  /// The screen on top, to present system alerts from the web view.
  var topController: UIViewController? {
    var top = connectedScenes.compactMap { ($0 as? UIWindowScene)?.keyWindow }.first?.rootViewController
    while let next = top?.presentedViewController { top = next }
    return top
  }
}
