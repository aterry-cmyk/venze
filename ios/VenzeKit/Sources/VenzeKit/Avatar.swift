import Foundation

/// The block avatar a player builds (lib/avatar.ts). Saved as profiles.avatar_cfg; the same rules as the website,
/// so an avatar made in the app shows the same on the web and the other way round.
public struct AvatarConfig: Codable, Sendable, Hashable {
  public static let skins = ["#F6D7C3", "#EAC0A0", "#D49A6A", "#B07A4F", "#8A5634", "#5C3A22"]
  public static let hairs = ["none", "buzz", "short", "curly", "long", "mohawk", "afro"]
  public static let hairColors = ["#121212", "#3B2416", "#6B4226", "#B98B52", "#E3C27A", "#C0392B", "#9E9E9E", "#F2F2F2"]
  public static let patterns = ["plain", "stripes", "hoops", "half", "sash", "sleeves"]
  public static let kitColors = ["#FFFFFF", "#111111", "#C8102E", "#0B1F4B", "#1E5BC6", "#5BC2E7", "#0E8A3A", "#F2C200", "#F47A00", "#6A1B9A", "#8B1E2D", "#B6FF3B"]
  public static let bootColors = ["#111111", "#FFFFFF", "#B6FF3B", "#FF3B6B", "#1E90FF", "#F2C200", "#FF7A00"]
  public static let eyeColors = ["#2B1B12", "#5A3A22", "#3E6B3A", "#3B6EA8", "#6B6B6B"]
  public static let faces = ["smile", "grin", "serious", "focused"]
  public static let beards = ["none", "stubble", "moustache", "goatee", "full"]
  public static let collars = ["crew", "v", "polo"]
  public static let extraColors = ["#FFFFFF", "#111111", "#B6FF3B", "#FF3B6B", "#1E90FF", "#F2C200"]

  public static let hairNames = ["none": "Sin pelo", "buzz": "Rapado", "short": "Corto", "curly": "Rizado", "long": "Largo", "mohawk": "Cresta", "afro": "Afro"]
  public static let patternNames = ["plain": "Liso", "stripes": "Rayas", "hoops": "Franjas", "half": "Mitades", "sash": "Banda", "sleeves": "Mangas"]
  public static let faceNames = ["smile": "Sonrisa", "grin": "Feliz", "serious": "Serio", "focused": "Concentrado"]
  public static let beardNames = ["none": "Sin barba", "stubble": "Barba corta", "moustache": "Bigote", "goatee": "Candado", "full": "Barba"]
  public static let collarNames = ["crew": "Cuello redondo", "v": "Cuello en V", "polo": "Cuello polo"]

  public var skin: String, hair: String, hairColor: String
  public var shirt: String, shirt2: String, pattern: String
  public var shorts: String, socks: String, boots: String
  public var number: Int
  public var face: String, beard: String, eyes: String, collar: String, longSleeves: Bool
  public var headband: String?, wrist: String?, armband: Bool, gloves: Bool

  public init(skin: String, hair: String, hairColor: String, shirt: String, shirt2: String, pattern: String, shorts: String, socks: String, boots: String,
              number: Int, face: String = "smile", beard: String = "none", eyes: String = "#2B1B12", collar: String = "crew", longSleeves: Bool = false,
              headband: String? = nil, wrist: String? = nil, armband: Bool = false, gloves: Bool = false) {
    self.skin = skin; self.hair = hair; self.hairColor = hairColor; self.shirt = shirt; self.shirt2 = shirt2; self.pattern = pattern
    self.shorts = shorts; self.socks = socks; self.boots = boots; self.number = number; self.face = face; self.beard = beard; self.eyes = eyes
    self.collar = collar; self.longSleeves = longSleeves; self.headband = headband; self.wrist = wrist; self.armband = armband; self.gloves = gloves
  }

  // the later fields are optional, like on the website, so avatars saved before keep working
  enum CodingKeys: String, CodingKey { case skin, hair, hairColor, shirt, shirt2, pattern, shorts, socks, boots, number, face, beard, eyes, collar, longSleeves, headband, wrist, armband, gloves }
  public init(from d: Decoder) throws {
    let c = try d.container(keyedBy: CodingKeys.self)
    self.init(skin: try c.decode(String.self, forKey: .skin), hair: try c.decode(String.self, forKey: .hair), hairColor: try c.decode(String.self, forKey: .hairColor),
              shirt: try c.decode(String.self, forKey: .shirt), shirt2: try c.decode(String.self, forKey: .shirt2), pattern: try c.decode(String.self, forKey: .pattern),
              shorts: try c.decode(String.self, forKey: .shorts), socks: try c.decode(String.self, forKey: .socks), boots: try c.decode(String.self, forKey: .boots),
              number: try c.decode(Int.self, forKey: .number),
              face: try c.decodeIfPresent(String.self, forKey: .face) ?? "smile", beard: try c.decodeIfPresent(String.self, forKey: .beard) ?? "none",
              eyes: try c.decodeIfPresent(String.self, forKey: .eyes) ?? "#2B1B12", collar: try c.decodeIfPresent(String.self, forKey: .collar) ?? "crew",
              longSleeves: try c.decodeIfPresent(Bool.self, forKey: .longSleeves) ?? false,
              headband: try c.decodeIfPresent(String.self, forKey: .headband), wrist: try c.decodeIfPresent(String.self, forKey: .wrist),
              armband: try c.decodeIfPresent(Bool.self, forKey: .armband) ?? false, gloves: try c.decodeIfPresent(Bool.self, forKey: .gloves) ?? false)
  }
  public func encode(to e: Encoder) throws {
    var c = e.container(keyedBy: CodingKeys.self)
    try c.encode(skin, forKey: .skin); try c.encode(hair, forKey: .hair); try c.encode(hairColor, forKey: .hairColor)
    try c.encode(shirt, forKey: .shirt); try c.encode(shirt2, forKey: .shirt2); try c.encode(pattern, forKey: .pattern)
    try c.encode(shorts, forKey: .shorts); try c.encode(socks, forKey: .socks); try c.encode(boots, forKey: .boots); try c.encode(number, forKey: .number)
    try c.encode(face, forKey: .face); try c.encode(beard, forKey: .beard); try c.encode(eyes, forKey: .eyes); try c.encode(collar, forKey: .collar)
    try c.encode(longSleeves, forKey: .longSleeves); try c.encode(headband, forKey: .headband); try c.encode(wrist, forKey: .wrist)
    try c.encode(armband, forKey: .armband); try c.encode(gloves, forKey: .gloves)
  }

  static func isHex(_ s: String) -> Bool { s.count == 7 && s.first == "#" && s.dropFirst().allSatisfy(\.isHexDigit) }

  /// The website's check (AvatarCfg in lib/avatar.ts): a saved avatar that fails it is ignored there, so the app refuses it too.
  public var isValid: Bool {
    [skin, hairColor, shirt, shirt2, shorts, socks, boots, eyes].allSatisfy(Self.isHex)
      && [headband, wrist].allSatisfy { $0 == nil || Self.isHex($0!) }
      && Self.hairs.contains(hair) && Self.patterns.contains(pattern) && Self.faces.contains(face) && Self.beards.contains(beard) && Self.collars.contains(collar)
      && (0...99).contains(number)
  }

  /// A starting avatar: the player's club colours when they follow one, else Venze's black and lime (defaultAvatar).
  public static func starting(club: (String?, String?)? = nil, seed: String = "") -> AvatarConfig {
    var h: UInt32 = 0
    for ch in seed.utf16 { h = h &* 31 &+ UInt32(ch) }
    let ok: (String?) -> String? = { c in c.flatMap { isHex($0) ? $0 : nil } }
    let c1 = ok(club?.0) ?? "#111111", c2 = ok(club?.1) ?? "#B6FF3B"
    let i = Int(h)
    return AvatarConfig(skin: skins[i % skins.count], hair: hairs[1 + i % (hairs.count - 1)], hairColor: hairColors[i % 3],
                        shirt: c1, shirt2: c2, pattern: "plain", shorts: c2 == "#FFFFFF" ? "#111111" : c1, socks: c1, boots: "#111111", number: 10,
                        eyes: eyeColors[i % 2])
  }
}

/// Black or white for text on a colour (inkOn).
public func inkOn(_ hex: String) -> String {
  let n = Int(hex.dropFirst(), radix: 16) ?? 0
  let r = Double(n >> 16), g = Double((n >> 8) & 255), b = Double(n & 255)
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? "#111111" : "#FFFFFF"
}

/// Reads an avatar if it's there and valid; anything else counts as no avatar (the website's readAvatar).
struct SafeAvatar: Decodable {
  let value: AvatarConfig?
  init(from d: Decoder) throws { value = (try? AvatarConfig(from: d)).flatMap { $0.isValid ? $0 : nil } }
}

public struct ClubColors: Decodable, Sendable, Equatable { public let name: String; public let color1: String?; public let color2: String? }

extension VenzeAPI {
  /// The player's saved avatar (nil if none or not valid) and their club's colours.
  public func avatar(_ uid: UUID) async throws -> (cfg: AvatarConfig?, club: ClubColors?) {
    struct R: Decodable { let avatar_cfg: SafeAvatar?; let fav_club: String? }
    do {
      let rows: [R] = try await decode(client.from("profiles").select("avatar_cfg,fav_club").eq("id", value: uid).limit(1))
      let r = rows.first
      var club: ClubColors?
      if let f = r?.fav_club {
        club = ((try? await decode(client.from("teams").select("name,color1,color2").eq("id", value: f).limit(1))) as [ClubColors]?)?.first
      }
      return (r?.avatar_cfg?.value, club)
    } catch { throw VenzeError.from(error) }
  }

  /// Saves the player's own avatar (the profiles update policy only allows their own row).
  public func saveAvatar(_ cfg: AvatarConfig, uid: UUID) async throws {
    guard cfg.isValid else { throw VenzeError("Ese avatar no se pudo guardar.") }
    struct U: Encodable { let avatar_cfg: AvatarConfig }
    do { try await client.from("profiles").update(U(avatar_cfg: cfg)).eq("id", value: uid).execute() } catch { throw VenzeError.from(error) }
  }
}
