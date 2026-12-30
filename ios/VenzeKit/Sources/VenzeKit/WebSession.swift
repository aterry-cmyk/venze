import Foundation

/// The website keeps its session in cookies written by @supabase/ssr: the session as JSON, base64url-encoded with a
/// "base64-" prefix, split into 3180-character pieces ("name.0", "name.1", …) when it's too long for one cookie.
/// Writing the app's session in that same shape lets the screens shown from the website know who's signed in, and
/// reading it back picks up a session the website refreshed.
public enum WebSession {
  public static let chunkSize = 3180
  static let prefix = "base64-"

  /// The cookies (name, value) for a session's JSON.
  public static func cookies(sessionJSON: Data, name: String = VenzeConfig.authCookie) -> [(name: String, value: String)] {
    let value = prefix + base64URL(sessionJSON)
    if value.count <= chunkSize { return [(name, value)] }
    var out: [(String, String)] = []
    var rest = Substring(value)
    while !rest.isEmpty {
      out.append(("\(name).\(out.count)", String(rest.prefix(chunkSize))))
      rest = rest.dropFirst(chunkSize)
    }
    return out
  }

  /// The session's JSON back from the cookies (in any order), or nil when there's no complete session.
  public static func sessionJSON(from cookies: [String: String], name: String = VenzeConfig.authCookie) -> Data? {
    var value = cookies[name]
    if value == nil {
      var parts: [String] = []
      while let part = cookies["\(name).\(parts.count)"] { parts.append(part) }
      if !parts.isEmpty { value = parts.joined() }
    }
    guard let v = value else { return nil }
    if v.hasPrefix(prefix) { return fromBase64URL(String(v.dropFirst(prefix.count))) }
    // older sites stored plain (URI-encoded) JSON
    return (v.removingPercentEncoding ?? v).data(using: .utf8)
  }

  /// Every cookie name a session could use (to clear them all on sign-out).
  public static func allNames(name: String = VenzeConfig.authCookie, chunks: Int = 6) -> [String] {
    [name] + (0..<chunks).map { "\(name).\($0)" }
  }

  static func base64URL(_ data: Data) -> String {
    data.base64EncodedString()
      .replacingOccurrences(of: "+", with: "-")
      .replacingOccurrences(of: "/", with: "_")
      .replacingOccurrences(of: "=", with: "")
  }

  static func fromBase64URL(_ s: String) -> Data? {
    var b = s.replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/")
    b += String(repeating: "=", count: (4 - b.count % 4) % 4)
    return Data(base64Encoded: b)
  }
}
