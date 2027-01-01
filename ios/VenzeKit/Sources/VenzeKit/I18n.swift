import Foundation

/// Venze in three languages, the website's way (lib/i18n): every text is written in Spanish and looked up by that exact
/// text in the English and Portuguese dictionaries, which are the website's own (exported to Resources/i18n.json by
/// `npm run ios:i18n`). A text with no translation shows in Spanish, so nothing is ever blank.
public enum Lang: String, CaseIterable, Sendable {
  case es, en, pt

  public var label: String { ["es": "Español", "en": "English", "pt": "Português"][rawValue]! }
  /// Number and date formats per language (money keeps the region's currency), as on the website.
  public var locale: Locale { Locale(identifier: ["es": "es-PE", "en": "en-US", "pt": "pt-BR"][rawValue]!) }

  /// The phone's language when it's one of ours (iPhone Settings → Venze → Language changes it for the app alone), else Spanish.
  public static var current: Lang {
    if let forced = Store.shared.forced { return forced }
    for id in Locale.preferredLanguages {
      if let l = Lang(rawValue: String(id.prefix(2)).lowercased()) { return l }
    }
    return .es
  }

  /// For tests and previews.
  public static func force(_ l: Lang?) { Store.shared.forced = l }

  final class Store: @unchecked Sendable {
    static let shared = Store()
    private let lock = NSLock()
    private var _forced: Lang?
    var forced: Lang? { get { lock.lock(); defer { lock.unlock() }; return _forced } set { lock.lock(); _forced = newValue; lock.unlock() } }
  }
}

/// A Spanish text with its interpolated values kept apart, so `t("Inscribir a \(name)")` can be looked up as
/// "Inscribir a {…}" and the value put where that language wants it.
public struct L: ExpressibleByStringInterpolation, Sendable {
  public var key: String
  public var args: [String]
  public init(stringLiteral value: String) { key = value; args = [] }
  public init(stringInterpolation i: Interpolation) { key = i.key; args = i.args }
  public struct Interpolation: StringInterpolationProtocol, Sendable {
    var key = ""
    var args: [String] = []
    public init(literalCapacity: Int, interpolationCount: Int) {}
    public mutating func appendLiteral(_ s: String) { key += s }
    public mutating func appendInterpolation<T>(_ v: T) { key += "{}"; args.append("\(v)") }
  }
}

/// The text in the player's language.
public func t(_ l: L) -> String { I18n.shared.translate(l, in: Lang.current) }

/// A text that arrives at run time (a message from the database or the server): looked up exactly, then against keys
/// with placeholders, so "Este partido es para nivel 5 a 20." finds "Este partido es para nivel {a} a {b}.".
public func tr(_ s: String) -> String { I18n.shared.translate(L(stringLiteral: s), in: Lang.current) }

/// A database error in Spanish: a few older database functions still answer in English (lib/db-messages.ts toSpanish).
public func dbToSpanish(_ s: String) -> String { I18n.shared.convert(s, exact: \.dbExact, patterns: \.dbPatterns) }

/// A notification's title or body in Spanish, then in the player's language (lib/push.ts: t(noteToSpanish(s))).
public func trNote(_ s: String) -> String {
  s.isEmpty ? s : tr(I18n.shared.convert(s, exact: \.noteExact, patterns: \.notePatterns, then: dbToSpanish))
}

final class I18n: @unchecked Sendable {
  static let shared = I18n()

  private struct Entry { let names: [String]; let out: String }
  private struct Pattern { let re: NSRegularExpression; let names: [String]; let out: String }
  private let dict: [Lang: [String: String]]
  /// keys with their placeholders made anonymous ("Colores de {}") → the real key's names and the translation
  private let byShape: [Lang: [String: Entry]]
  private let patterns: [Lang: [Pattern]]
  /// older English database messages and notices → Spanish
  let dbExact: [String: String], noteExact: [String: String]
  let dbPatterns: [(NSRegularExpression, String)], notePatterns: [(NSRegularExpression, String)]

  init(json: Data? = nil) {
    let data = json ?? Bundle.module.url(forResource: "i18n", withExtension: "json").flatMap { try? Data(contentsOf: $0) } ?? Data("{}".utf8)
    let all = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] ?? [:]
    let raw: [String: [String: String]] = ["en": all["en"] as? [String: String] ?? [:], "pt": all["pt"] as? [String: String] ?? [:]]
    let db = all["db"] as? [String: Any] ?? [:]
    let pats = { (k: String) -> [(NSRegularExpression, String)] in
      (db[k] as? [[String]] ?? []).compactMap { p in p.count == 2 ? (try? NSRegularExpression(pattern: p[0])).map { ($0, p[1]) } : nil }
    }
    dbExact = db["exact"] as? [String: String] ?? [:]; noteExact = db["noteExact"] as? [String: String] ?? [:]
    dbPatterns = pats("patterns"); notePatterns = pats("notePatterns")
    var d: [Lang: [String: String]] = [:], s: [Lang: [String: Entry]] = [:], p: [Lang: [Pattern]] = [:]
    let ph = try! NSRegularExpression(pattern: "\\{(\\w+)\\}")
    let order = all["order"] as? [String: [String]] ?? [:]
    for lang in [Lang.en, .pt] {
      let words = raw[lang.rawValue] ?? [:]
      d[lang] = words
      var shapes: [String: Entry] = [:], pats: [Pattern] = []
      // the website's order, so the same key wins when several match
      for k in order[lang.rawValue] ?? words.keys.sorted() {
        guard let out = words[k] else { continue }
        let ns = k as NSString
        let matches = ph.matches(in: k, range: NSRange(location: 0, length: ns.length))
        guard !matches.isEmpty else { continue }
        let names = matches.map { ns.substring(with: $0.range(at: 1)) }
        let shape = ph.stringByReplacingMatches(in: k, range: NSRange(location: 0, length: ns.length), withTemplate: "{}")
        if shapes[shape] == nil { shapes[shape] = Entry(names: names, out: out) }
        // keys with little fixed text only match numbers: "¡Nivel 3!" yes, but "{n} equipos" must not turn "Mis equipos" into "Mis teams"
        let fixed = ph.stringByReplacingMatches(in: k, range: NSRange(location: 0, length: ns.length), withTemplate: "").trimmingCharacters(in: .whitespaces)
        let hole = fixed.count < 10 ? "(\\d+(?:[.,]\\d+)?)" : "(.+?)"
        var src = "", last = 0
        for m in matches {
          src += NSRegularExpression.escapedPattern(for: ns.substring(with: NSRange(location: last, length: m.range.location - last))) + hole
          last = m.range.location + m.range.length
        }
        src += NSRegularExpression.escapedPattern(for: ns.substring(from: last))
        if let re = try? NSRegularExpression(pattern: "^\(src)$") { pats.append(Pattern(re: re, names: names, out: out)) }
      }
      s[lang] = shapes; p[lang] = pats
    }
    dict = d; byShape = s; patterns = p
  }

  private func fill(_ text: String, _ vars: [(String, String)]) -> String {
    var out = text
    for (k, v) in vars { out = out.replacingOccurrences(of: "{\(k)}", with: v) }
    return out
  }

  /// Puts values into "{}" holes in order (the Spanish text, or a key with no translation).
  private func spanish(_ l: L) -> String {
    var out = "", i = 0, rest = Substring(l.key)
    while let r = rest.range(of: "{}") {
      out += rest[..<r.lowerBound]; out += i < l.args.count ? l.args[i] : "{}"; i += 1
      rest = rest[r.upperBound...]
    }
    return out + rest
  }

  func translate(_ l: L, in lang: Lang) -> String {
    guard lang != .es, !l.key.isEmpty, let d = dict[lang] else { return spanish(l) }
    if l.args.isEmpty {
      if let out = d[l.key] { return out }
      let ns = l.key as NSString
      for p in patterns[lang] ?? [] {
        if let m = p.re.firstMatch(in: l.key, range: NSRange(location: 0, length: ns.length)) {
          return fill(p.out, p.names.enumerated().map { ($1, ns.substring(with: m.range(at: $0 + 1))) })
        }
      }
      return l.key
    }
    if let e = byShape[lang]?[l.key], e.names.count == l.args.count { return fill(e.out, Array(zip(e.names, l.args))) }
    return spanish(l)
  }

  func convert(_ s: String, exact: KeyPath<I18n, [String: String]>, patterns: KeyPath<I18n, [(NSRegularExpression, String)]>,
               then rest: (String) -> String = { $0 }) -> String {
    if let e = self[keyPath: exact][s] { return e }
    let ns = s as NSString, range = NSRange(location: 0, length: ns.length)
    for (re, template) in self[keyPath: patterns] where re.firstMatch(in: s, range: range) != nil {
      return re.stringByReplacingMatches(in: s, range: range, withTemplate: template)
    }
    return rest(s)
  }

  func has(_ key: String, in lang: Lang) -> Bool {
    dict[lang]?[key] != nil || byShape[lang]?[key] != nil
  }
}
