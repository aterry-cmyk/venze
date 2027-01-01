import Foundation

/// Where Venze lives. The publishable key is the same public key the website ships; what each player can read or
/// change is decided by the database's row rules, never by this key.
public enum VenzeConfig {
  public static let supabaseURL = URL(string: "https://qlbfotjymkrdjjetefom.supabase.co")!
  public static let publishableKey = "sb_publishable_QKGrWaik_mDBwKPV_V08Kw_VCS6FzHR"
  /// The website. Screens not yet rebuilt natively open from here inside the app.
  public static let site = URL(string: ProcessInfo.processInfo.environment["VENZE_SITE"] ?? "https://venze-app.vercel.app")!   // tests can point at a local copy
  /// Added to the web view's user agent; the site hides "add to home screen" when it sees it (lib/native.ts).
  public static let userAgentTag = "VenzeApp/1"
  public static let mediaBucket = "media"

  /// "qlbfotjymkrdjjetefom"
  public static var projectRef: String { supabaseURL.host!.components(separatedBy: ".")[0] }
  /// The cookie the website keeps its session in (@supabase/ssr's default name).
  public static var authCookie: String { "sb-\(projectRef)-auth-token" }

  public static func page(_ path: String) -> URL {
    URL(string: path, relativeTo: site)!.absoluteURL
  }
}
