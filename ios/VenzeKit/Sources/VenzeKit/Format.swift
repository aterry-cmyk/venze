import Foundation

/// Each country Venze runs in: its money, its language for dates, and its time zone (same as lib/areas/countries.ts).
public struct Region: Sendable, Equatable {
  public let code: String
  /// The country's name in Spanish, as stored; `name` is in the player's language.
  public let es: String
  public var name: String { tr(es) }
  public let locale: String
  public let currency: String
  public let timeZone: String

  init(code: String, name: String, locale: String, currency: String, timeZone: String) {
    self.code = code; es = name; self.locale = locale; self.currency = currency; self.timeZone = timeZone
  }

  public static let all: [String: Region] = [
    "PE": Region(code: "PE", name: "Perú", locale: "es-PE", currency: "PEN", timeZone: "America/Lima"),
    "US": Region(code: "US", name: "Estados Unidos", locale: "en-US", currency: "USD", timeZone: "America/New_York"),
    "CO": Region(code: "CO", name: "Colombia", locale: "es-CO", currency: "COP", timeZone: "America/Bogota"),
    "BR": Region(code: "BR", name: "Brasil", locale: "pt-BR", currency: "BRL", timeZone: "America/Sao_Paulo"),
    "SV": Region(code: "SV", name: "El Salvador", locale: "es-SV", currency: "USD", timeZone: "America/El_Salvador"),
  ]
  /// Unknown → Peru, like the website.
  public static func of(_ code: String?) -> Region { all[(code ?? "").uppercased()] ?? all["PE"]! }

  /// "S/ 120", "$15", "R$ 30", "$ 50.000"
  public func money(_ value: Double?) -> String? {
    guard let v = value, v.isFinite else { return nil }
    let f = NumberFormatter()
    f.numberStyle = .currency
    f.locale = Locale(identifier: locale)
    f.currencyCode = currency
    f.minimumFractionDigits = v.rounded() == v ? 0 : 2
    f.maximumFractionDigits = 2
    return f.string(from: NSNumber(value: v))?.replacingOccurrences(of: "\u{00a0}", with: " ")
  }

  /// "sáb 3 ene · 8:00 p. m." in the country's time zone, written in the player's language (as on the website).
  public func when(_ date: Date) -> String {
    let f = DateFormatter()
    f.locale = Lang.current.locale
    f.timeZone = TimeZone(identifier: timeZone)
    f.setLocalizedDateFormatFromTemplate("EEE d MMM")
    let day = f.string(from: date).replacingOccurrences(of: ".", with: "")
    f.setLocalizedDateFormatFromTemplate("h:mm a")
    return "\(day) · \(f.string(from: date))"
  }

  /// "Hoy", "Mañana" or the day, for headings.
  public func dayLabel(_ date: Date, now: Date = Date()) -> String {
    var cal = Calendar(identifier: .gregorian)
    cal.timeZone = TimeZone(identifier: timeZone) ?? .current
    if cal.isDate(date, inSameDayAs: now) { return tr("Hoy") }
    if let tomorrow = cal.date(byAdding: .day, value: 1, to: now), cal.isDate(date, inSameDayAs: tomorrow) { return tr("Mañana") }
    let f = DateFormatter()
    f.locale = Lang.current.locale
    f.timeZone = cal.timeZone
    f.setLocalizedDateFormatFromTemplate("EEEE d MMMM")
    return f.string(from: date).capitalizedFirst
  }
}

/// Game types (same list and sizes as lib/tiers.ts).
public enum Mode {
  public struct Option: Sendable, Identifiable, Hashable {
    public let id: String
    let esName: String, esSub: String
    public var name: String { tr(esName) }
    public var sub: String { tr(esSub) }
    init(id: String, name: String, sub: String) { self.id = id; esName = name; esSub = sub }
  }
  /// The ones a player can organize from the app.
  public static let pickup: [Option] = [
    Option(id: "5v5", name: "5 vs 5", sub: "Fútbol 5"),
    Option(id: "7v7", name: "7 vs 7", sub: "Fútbol 7"),
    Option(id: "11v11", name: "11 vs 11", sub: "Cancha grande"),
    Option(id: "3v3", name: "3 vs 3", sub: "Fútbol 3"),
    Option(id: "1v1", name: "1 vs 1", sub: "Duelo"),
    Option(id: "training", name: "Entrenamiento", sub: "+25 por hora"),
  ]
  static let names: [String: String] = [
    "1v1": "1 vs 1", "3v3": "3 vs 3", "5v5": "5 vs 5", "7v7": "7 vs 7", "11v11": "11 vs 11", "training": "Entrenamiento",
    "penalties": "Penales", "freestyle": "Freestyle", "championship": "Torneo", "championship_pro": "Torneo Pro",
  ]
  public static func name(_ id: String) -> String { tr(names[id] ?? id) }
  public static func sideSize(_ id: String) -> Int {
    ["1v1": 1, "freestyle": 1, "3v3": 3, "5v5": 5, "penalties": 5, "7v7": 7, "11v11": 11, "training": 30][id] ?? 7
  }
}

public enum Distance {
  /// "350 m", "1,2 km", "12 km"
  public static func text(meters: Double) -> String {
    if meters < 950 { return "\(Int((meters / 10).rounded() * 10)) m" }
    let km = meters / 1000
    if km < 10 { return String(format: "%.1f km", km).replacingOccurrences(of: ".", with: ",") }
    return "\(Int(km.rounded())) km"
  }
}

public enum Surface {
  public static func name(_ s: String?) -> String {
    tr(["grass": "Pasto natural", "turf": "Sintético", "futsal": "Losa / futsal", "concrete": "Cemento", "sand": "Arena"][s ?? ""] ?? "Cancha")
  }
}

extension String {
  var capitalizedFirst: String { prefix(1).uppercased() + dropFirst() }
}
