import Foundation

/// Reading the database's answers: timestamps come as "2026-12-29T01:00:00+00:00", sometimes with 1–6 digits of
/// fractions of a second.
public enum VenzeJSON {
  public static let decoder: JSONDecoder = {
    let d = JSONDecoder()
    d.dateDecodingStrategy = .custom { dec in
      let c = try dec.singleValueContainer()
      let s = try c.decode(String.self)
      guard let date = parseDate(s) else {
        throw DecodingError.dataCorruptedError(in: c, debugDescription: "Not a date: \(s)")
      }
      return date
    }
    return d
  }()

  public static let encoder: JSONEncoder = {
    let e = JSONEncoder()
    e.dateEncodingStrategy = .custom { date, enc in
      var c = enc.singleValueContainer()
      try c.encode(isoString(date))
    }
    return e
  }()

  /// Accepts what Postgres and JavaScript write: with or without fractions, "Z" or "+hh:mm", "T" or a space.
  public static func parseDate(_ raw: String) -> Date? {
    var s = raw.trimmingCharacters(in: .whitespaces)
    if s.count >= 11, s[s.index(s.startIndex, offsetBy: 10)] == " " {
      s.replaceSubrange(s.index(s.startIndex, offsetBy: 10)...s.index(s.startIndex, offsetBy: 10), with: "T")
    }
    // keep at most 3 fraction digits, which every ISO 8601 parser accepts
    if let dot = s.firstIndex(of: "."), s.distance(from: s.startIndex, to: dot) >= 19 {
      var end = s.index(after: dot)
      while end < s.endIndex, s[end].isNumber { end = s.index(after: end) }
      let digits = String(s[s.index(after: dot)..<end].prefix(3)).padding(toLength: 3, withPad: "0", startingAt: 0)
      s = String(s[..<dot]) + "." + digits + String(s[end...])
    }
    // "+00" → "+00:00"
    if let r = s.range(of: #"[+-]\d{2}$"#, options: .regularExpression) { s.replaceSubrange(r, with: s[r] + ":00") }
    if !s.hasSuffix("Z"), s.range(of: #"[+-]\d{2}:\d{2}$"#, options: .regularExpression) == nil { s += "Z" }
    let f = ISO8601DateFormatter()
    f.formatOptions = s.contains(".") ? [.withInternetDateTime, .withFractionalSeconds] : [.withInternetDateTime]
    return f.date(from: s)
  }

  /// "2026-12-29T01:00:00.000Z": what the database functions take.
  public static func isoString(_ d: Date) -> String {
    let f = ISO8601DateFormatter()
    f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    return f.string(from: d)
  }
}
