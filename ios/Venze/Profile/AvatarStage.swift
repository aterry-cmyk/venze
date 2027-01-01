import SwiftUI
import SceneKit
import VenzeKit

/// The block avatar in 3D, the same "designer toy" footballer the website draws with three.js (components/AvatarStage.tsx),
/// rebuilt with Apple's SceneKit: same parts, sizes, colours and pitch. Swipe to spin it; it idles, kicks a ball,
/// and jumps with confetti when `cheer` changes. `focus` brings the camera in to the face for face and hair choices.
struct AvatarStage: UIViewRepresentable {
  let cfg: AvatarConfig
  var name = ""
  var focus: Focus = .body
  var cheer = 0
  enum Focus { case body, face }

  func makeCoordinator() -> Stage { Stage() }

  func makeUIView(context: Context) -> SCNView {
    let v = SCNView()
    v.backgroundColor = .clear
    v.antialiasingMode = .multisampling4X
    v.preferredFramesPerSecond = 60
    v.rendersContinuously = true
    v.scene = context.coordinator.scene
    v.pointOfView = context.coordinator.camera
    v.delegate = context.coordinator
    v.isPlaying = true
    v.addGestureRecognizer(UIPanGestureRecognizer(target: context.coordinator, action: #selector(Stage.pan(_:))))
    v.accessibilityLabel = t("Tu avatar en 3D. Desliza para girarlo.")
    context.coordinator.build(cfg, name: name)
    context.coordinator.view = focus
    return v
  }

  func updateUIView(_ v: SCNView, context: Context) {
    let s = context.coordinator
    if s.built != cfg || s.builtName != name { s.build(cfg, name: name) }
    s.view = focus
    if cheer != s.lastCheer { s.lastCheer = cheer; if cheer > 0 { s.celebrate() } }
  }

  static func dismantleUIView(_ v: SCNView, coordinator: Stage) { v.isPlaying = false; v.delegate = nil }
}

/// Builds the scene and moves it every frame.
final class Stage: NSObject, SCNSceneRendererDelegate {
  let scene = SCNScene()
  let camera = SCNNode()
  private let root = SCNNode()
  private let ball: SCNNode
  private let lights = SCNNode()
  private var armL: SCNNode?, armR: SCNNode?, legL: SCNNode?, legR: SCNNode?, head: SCNNode?
  private var confetti: [SCNParticleSystem] = []
  private let reduce = UIAccessibility.isReduceMotionEnabled
  var built: AvatarConfig?
  var builtName = ""
  var lastCheer = 0
  var view: AvatarStage.Focus = .body

  // gestures and time are read and written on different threads: keep them behind a lock
  private let lock = NSLock()
  private var spin: Float = -0.4, vel: Float = 0, dragging = false
  private var cheerAt: TimeInterval = -10
  private var start: TimeInterval?
  private var look = SCNVector3(0, 1.45, 0)

  private static let accent = UIColor(red: 0xD4 / 255, green: 1, blue: 0x3A / 255, alpha: 1)
  private static let views: [AvatarStage.Focus: (pos: SCNVector3, at: SCNVector3)] = [
    .body: (SCNVector3(0, 1.8, 8.6), SCNVector3(0, 1.45, 0)), .face: (SCNVector3(0, 2.55, 3.1), SCNVector3(0, 2.45, 0)),
  ]

  override init() {
    ball = Stage.makeBall()
    super.init()
    let cam = SCNCamera(); cam.fieldOfView = 28; cam.zNear = 0.1; cam.zFar = 100
    cam.wantsHDR = true; cam.exposureOffset = 0.05; cam.bloomIntensity = 0.25
    camera.camera = cam
    camera.position = Self.views[.body]!.pos
    camera.look(at: look)
    scene.rootNode.addChildNode(camera)
    scene.lightingEnvironment.contents = Stage.environment()
    scene.lightingEnvironment.intensity = 0.55

    // sky and ground light, a key light with soft shadows, and two rim lights (the accent and a cool blue)
    let amb = SCNLight(); amb.type = .ambient; amb.color = UIColor(red: 0.6, green: 0.65, blue: 0.75, alpha: 1); amb.intensity = 450
    scene.rootNode.addChildNode(node(light: amb, at: SCNVector3(0, 5, 0)))
    let key = SCNLight(); key.type = .directional; key.intensity = 2200; key.castsShadow = true
    key.shadowMode = .deferred; key.shadowRadius = 6; key.shadowSampleCount = 16; key.shadowMapSize = CGSize(width: 1024, height: 1024)
    key.shadowColor = UIColor.black.withAlphaComponent(0.55); key.orthographicScale = 3.4; key.automaticallyAdjustsShadowProjection = false
    key.zNear = 0.5; key.zFar = 20
    let keyNode = node(light: key, at: SCNVector3(3, 7, 5)); keyNode.look(at: SCNVector3(0, 1.2, 0)); scene.rootNode.addChildNode(keyNode)
    let rimL = SCNLight(); rimL.type = .directional; rimL.color = Self.accent; rimL.intensity = 1700
    let rl = node(light: rimL, at: SCNVector3(-5, 3, -3)); rl.look(at: SCNVector3(0, 1.4, 0)); scene.rootNode.addChildNode(rl)
    let rimR = SCNLight(); rimR.type = .directional; rimR.color = UIColor(red: 0.53, green: 0.67, blue: 1, alpha: 1); rimR.intensity = 900
    let rr = node(light: rimR, at: SCNVector3(5, 2.5, -4)); rr.look(at: SCNVector3(0, 1.4, 0)); scene.rootNode.addChildNode(rr)

    // the pitch: mowing stripes, halfway line and centre circle, and a glowing ring
    let pitch = SCNCylinder(radius: 2.4, height: 0.02); pitch.radialSegmentCount = 96
    let pm = SCNMaterial(); pm.lightingModel = .physicallyBased; pm.diffuse.contents = Stage.grass(); pm.roughness.contents = 0.95
    let side = SCNMaterial(); side.diffuse.contents = UIColor(red: 0.05, green: 0.12, blue: 0.07, alpha: 1)
    pitch.materials = [side, pm, pm]
    let ground = SCNNode(geometry: pitch); ground.position = SCNVector3(0, -0.01, 0); scene.rootNode.addChildNode(ground)
    let ring = SCNTube(innerRadius: 2.36, outerRadius: 2.44, height: 0.006); ring.radialSegmentCount = 96
    let rm = SCNMaterial(); rm.lightingModel = .constant; rm.diffuse.contents = Self.accent; rm.emission.contents = Self.accent; rm.transparency = 0.9
    ring.materials = [rm]
    let rn = SCNNode(geometry: ring); rn.position = SCNVector3(0, 0.003, 0); scene.rootNode.addChildNode(rn)

    // floodlights far away: soft glowing points that always face the camera
    for (x, y) in [(-4.2, 5.2), (-3.2, 5.6), (3.2, 5.6), (4.2, 5.2)] as [(Float, Float)] {
      let p = SCNPlane(width: 1.6, height: 1.6)
      let m = SCNMaterial(); m.lightingModel = .constant; m.diffuse.contents = Stage.glow(); m.blendMode = .add; m.writesToDepthBuffer = false
      m.multiply.contents = UIColor(red: 1, green: 0.96, blue: 0.87, alpha: 1)
      p.materials = [m]
      let n = SCNNode(geometry: p); n.position = SCNVector3(x, y, -7); n.constraints = [SCNBillboardConstraint()]
      lights.addChildNode(n)
    }
    scene.rootNode.addChildNode(lights)
    scene.rootNode.addChildNode(root)
    scene.rootNode.addChildNode(ball)
  }

  private func node(light: SCNLight, at p: SCNVector3) -> SCNNode { let n = SCNNode(); n.light = light; n.position = p; return n }

  // MARK: Building the player

  func build(_ cfg: AvatarConfig, name: String) {
    built = cfg; builtName = name
    root.childNodes.forEach { $0.removeFromParentNode() }
    func mat(_ hex: String, _ rough: CGFloat = 0.55, metal: CGFloat = 0, alpha: CGFloat = 1) -> SCNMaterial {
      let m = SCNMaterial(); m.lightingModel = .physicallyBased
      m.diffuse.contents = UIColor(web: hex); m.roughness.contents = rough; m.metalness.contents = metal
      if alpha < 1 { m.transparency = alpha; m.blendMode = .alpha }
      return m
    }
    func rb(_ x: CGFloat, _ y: CGFloat, _ z: CGFloat, _ r: CGFloat = 0.06) -> SCNBox {
      SCNBox(width: x, height: y, length: z, chamferRadius: max(0.005, min(r, x / 2 - 0.002, y / 2 - 0.002, z / 2 - 0.002)))
    }
    func part(_ g: SCNGeometry, _ m: [SCNMaterial], _ x: Float, _ y: Float, _ z: Float, rotZ: Float = 0) -> SCNNode {
      g.materials = m
      let n = SCNNode(geometry: g); n.position = SCNVector3(x, y, z); n.eulerAngles.z = rotZ; n.castsShadow = true
      return n
    }
    func part(_ g: SCNGeometry, _ m: SCNMaterial, _ x: Float, _ y: Float, _ z: Float, rotZ: Float = 0) -> SCNNode { part(g, [m], x, y, z, rotZ: rotZ) }

    let skin = mat(cfg.skin, 0.62), skinDark = mat(Stage.shade(cfg.skin, -0.1), 0.7), hair = mat(cfg.hairColor, 0.8)
    let shirt = mat(cfg.pattern == "sleeves" ? cfg.shirt2 : cfg.shirt, 0.7), trim = mat(cfg.shirt2, 0.6)
    let shorts = mat(cfg.shorts, 0.7), socks = mat(cfg.socks, 0.75), boot = mat(cfg.boots, 0.3, metal: 0.15)
    let ink = mat("#121212", 0.4), white = mat("#FFFFFF", 0.35)

    // torso with printed faces (SceneKit's order: front, right, back, left, top, bottom)
    func tex(_ f: Stage.Face) -> SCNMaterial {
      let m = SCNMaterial(); m.lightingModel = .physicallyBased; m.diffuse.contents = Stage.shirtTexture(cfg, face: f, name: name); m.roughness.contents = 0.7; return m
    }
    let sideM = tex(.side)
    root.addChildNode(part(rb(1.02, 1.02, 0.6, 0.1), [tex(.front), sideM, tex(.back), sideM, shirt, shirt], 0, 1.49, 0))
    switch cfg.collar {
    case "polo": root.addChildNode(part(rb(0.5, 0.1, 0.5, 0.04), trim, 0, 2.02, 0)); root.addChildNode(part(rb(0.14, 0.18, 0.04, 0.02), trim, 0, 1.92, 0.31))
    case "v": for s in [-1, 1] as [Float] { root.addChildNode(part(rb(0.08, 0.26, 0.03, 0.015), trim, s * 0.07, 1.89, 0.305, rotZ: -s * 0.5)) }
    default: root.addChildNode(part(rb(0.46, 0.07, 0.46, 0.03), trim, 0, 2.0, 0))
    }
    root.addChildNode(part(rb(1.04, 0.42, 0.62, 0.08), shorts, 0, 0.8, 0)); root.addChildNode(part(rb(1.05, 0.06, 0.63, 0.03), trim, 0, 0.99, 0))
    for s in [-1, 1] as [Float] { root.addChildNode(part(rb(0.03, 0.4, 0.2, 0.01), trim, s * 0.525, 0.8, 0)) }

    // neck and head: ears, eyes (white, iris, highlight), brows in the hair colour, nose, mouth for the expression
    root.addChildNode(part(rb(0.34, 0.16, 0.32, 0.04), skin, 0, 2.06, 0))
    let h = SCNNode(); h.position = SCNVector3(0, 2.5, 0); root.addChildNode(h); head = h
    h.addChildNode(part(rb(0.86, 0.82, 0.8, 0.14), skin, 0, 0, 0))
    for s in [-1, 1] as [Float] { h.addChildNode(part(rb(0.08, 0.17, 0.14, 0.03), skinDark, s * 0.45, -0.02, 0)) }
    let fz: Float = 0.4
    for s in [-1, 1] as [Float] {
      h.addChildNode(part(rb(0.16, 0.14, 0.03, 0.03), white, s * 0.19, 0.04, fz))
      h.addChildNode(part(rb(0.08, 0.1, 0.03, 0.02), mat(cfg.eyes, 0.3), s * 0.17, 0.035, fz + 0.012))
      h.addChildNode(part(rb(0.025, 0.025, 0.012, 0.005), white, s * 0.15, 0.065, fz + 0.03))
      let tilt: Float = cfg.face == "focused" ? -s * 0.28 : cfg.face == "serious" ? -s * 0.08 : s * 0.08
      h.addChildNode(part(rb(0.18, 0.045, 0.03, 0.015), hair, s * 0.19, 0.17, fz + 0.005, rotZ: tilt))
    }
    h.addChildNode(part(rb(0.09, 0.12, 0.07, 0.03), skinDark, 0, -0.07, fz + 0.01))
    switch cfg.face {
    case "grin": h.addChildNode(part(rb(0.26, 0.1, 0.03, 0.03), ink, 0, -0.22, fz)); h.addChildNode(part(rb(0.22, 0.04, 0.035, 0.01), white, 0, -0.2, fz + 0.003))
    case "smile":
      h.addChildNode(part(rb(0.16, 0.04, 0.03, 0.015), ink, 0, -0.24, fz))
      for s in [-1, 1] as [Float] { h.addChildNode(part(rb(0.07, 0.035, 0.03, 0.012), ink, s * 0.1, -0.215, fz, rotZ: s * 0.6)) }
    default: h.addChildNode(part(rb(cfg.face == "focused" ? 0.12 : 0.2, 0.035, 0.03, 0.012), ink, 0, -0.23, fz))
    }
    let stubble = cfg.beard == "stubble"
    let fh = mat(cfg.hairColor, 0.85, alpha: stubble ? 0.4 : 1)
    if ["moustache", "full", "goatee"].contains(cfg.beard) { h.addChildNode(part(rb(0.26, 0.05, 0.03, 0.015), fh, 0, -0.15, fz + 0.012)) }
    if cfg.beard == "goatee" { h.addChildNode(part(rb(0.14, 0.12, 0.04, 0.02), fh, 0, -0.33, fz - 0.005)) }
    if cfg.beard == "full" || stubble {
      h.addChildNode(part(rb(0.9, 0.2, 0.06, 0.04), fh, 0, -0.33, 0.39))
      for s in [-1, 1] as [Float] { h.addChildNode(part(rb(0.06, 0.36, 0.5, 0.03), fh, s * 0.44, -0.2, 0.15)) }
    }
    let hg = SCNNode(); hg.scale = SCNVector3(1.1, 1.11, 1.11); h.addChildNode(hg)
    for b in Stage.hair3D[cfg.hair] ?? [] { hg.addChildNode(part(rb(CGFloat(b.3), CGFloat(b.4), CGFloat(b.5), 0.05), hair, b.0, b.1, b.2)) }
    if let band = cfg.headband { h.addChildNode(part(rb(0.92, 0.1, 0.86, 0.05), mat(band, 0.6), 0, 0.26, 0)) }

    // arms pivot at the shoulder: sleeve and cuff, skin or long sleeve, wristband, hand or glove
    func arm(_ s: Float) -> SCNNode {
      let g = SCNNode(); g.position = SCNVector3(s * 0.66, 1.9, 0)
      g.addChildNode(part(rb(0.32, 0.4, 0.38, 0.08), shirt, 0, -0.16, 0)); g.addChildNode(part(rb(0.33, 0.06, 0.39, 0.02), trim, 0, -0.35, 0))
      g.addChildNode(part(rb(0.26, 0.5, 0.3, 0.07), cfg.longSleeves ? shirt : skin, 0, -0.62, 0))
      if cfg.longSleeves { g.addChildNode(part(rb(0.27, 0.06, 0.31, 0.02), trim, 0, -0.85, 0)) }
      if let w = cfg.wrist, !cfg.longSleeves { g.addChildNode(part(rb(0.28, 0.1, 0.32, 0.03), mat(w, 0.7), 0, -0.8, 0)) }
      let gl = cfg.gloves
      g.addChildNode(part(rb(gl ? 0.32 : 0.24, gl ? 0.3 : 0.24, gl ? 0.32 : 0.26, 0.08), gl ? mat("#F2F2F2", 0.5) : skin, 0, -0.98, 0))
      if gl { let m = SCNMaterial(); m.lightingModel = .physicallyBased; m.diffuse.contents = Self.accent; m.roughness.contents = 0.5; g.addChildNode(part(rb(0.33, 0.07, 0.33, 0.02), m, 0, -0.88, 0)) }
      root.addChildNode(g); return g
    }
    armL = arm(-1); armR = arm(1)
    if cfg.armband, let a = armL {
      let y = mat("#F2C200", 0.5)
      let c = SCNMaterial(); c.lightingModel = .physicallyBased; c.diffuse.contents = Stage.captain(); c.roughness.contents = 0.5
      a.addChildNode(part(rb(0.34, 0.12, 0.4, 0.03), [y, c, y, y, y, y], 0, -0.2, 0))
    }
    // legs pivot at the hip: knee, sock with a band, boot with a sole and a stripe
    func leg(_ s: Float) -> SCNNode {
      let g = SCNNode(); g.position = SCNVector3(s * 0.26, 0.6, 0)
      g.addChildNode(part(rb(0.36, 0.16, 0.38, 0.06), skin, 0, -0.02, 0)); g.addChildNode(part(rb(0.36, 0.34, 0.38, 0.06), socks, 0, -0.27, 0))
      g.addChildNode(part(rb(0.37, 0.06, 0.39, 0.02), trim, 0, -0.12, 0))
      g.addChildNode(part(rb(0.39, 0.15, 0.58, 0.06), boot, 0, -0.5, 0.08))
      g.addChildNode(part(rb(0.4, 0.04, 0.6, 0.02), mat(inkOn(cfg.boots) == "#111111" ? "#222222" : "#F4F4F4", 0.5), 0, -0.575, 0.08))
      g.addChildNode(part(rb(0.02, 0.06, 0.3, 0.008), mat(cfg.boots == "#B6FF3B" ? "#111111" : "#B6FF3B", 0.4), s * 0.2, -0.49, 0.1))
      root.addChildNode(g); return g
    }
    legL = leg(-1); legR = leg(1)
  }

  // MARK: Moving

  @objc func pan(_ g: UIPanGestureRecognizer) {
    let dx = Float(g.translation(in: g.view).x); g.setTranslation(.zero, in: g.view)
    lock.lock(); defer { lock.unlock() }
    switch g.state {
    case .began: dragging = true
    case .changed: spin += dx * 0.012; vel = dx * 0.012
    default: dragging = false
    }
  }

  func celebrate() {
    lock.lock(); cheerAt = CACurrentMediaTime(); lock.unlock()
    Haptic.success()
    guard !reduce, let cfg = built else { return }
    confetti.forEach { scene.removeParticleSystem($0) }
    confetti = [cfg.shirt, cfg.shirt2, "#D4FF3A", "#FFFFFF"].map { c in
      let p = SCNParticleSystem()
      p.birthRate = 0; p.loops = false; p.emissionDuration = 0.05
      p.particleColor = UIColor(web: c); p.particleSize = 0.045; p.particleSizeVariation = 0.02
      p.particleLifeSpan = 2.4; p.particleVelocity = 4; p.particleVelocityVariation = 2
      p.emittingDirection = SCNVector3(0, 1, 0); p.spreadingAngle = 55
      p.acceleration = SCNVector3(0, -6, 0); p.dampingFactor = 0.6
      p.particleAngularVelocity = 360; p.particleAngularVelocityVariation = 360
      p.birthLocation = .volume; p.emitterShape = SCNSphere(radius: 0.3)
      p.isAffectedByPhysicsFields = false; p.blendMode = .alpha
      p.particleIntensity = 1; p.isLightingEnabled = false
      p.birthRate = 800
      return p
    }
    let tt = SCNMatrix4MakeTranslation(0, 2.4, 0)
    for p in confetti { scene.addParticleSystem(p, transform: tt) }
  }

  func renderer(_ r: SCNSceneRenderer, updateAtTime now: TimeInterval) {
    if start == nil { start = now }
    let tt = Float(now - start!)
    lock.lock()
    let close = view == .face
    if !dragging { vel *= 0.94; spin += vel + (reduce || close ? 0 : 0.003) }
    if close && !dragging { spin += ((spin / (2 * .pi)).rounded() * 2 * .pi - spin) * 0.06 }
    let sp = spin, c = CACurrentMediaTime() - cheerAt
    lock.unlock()

    let target = Self.views[view]!
    let k: Float = reduce ? 1 : 0.08
    camera.position = lerp(camera.position, target.pos, k); look = lerp(look, target.at, k); camera.look(at: look)
    root.eulerAngles.y = sp
    let cheering = c < 1.6
    if cheering {
      let p = Float(c / 1.6), jump = sin(min(1, p * 1.6) * .pi), up = min(1, p * 4) * (1 - max(0, p - 0.8) * 5)
      root.position.y = jump * 0.38
      armL?.eulerAngles = SCNVector3(0, 0, -2.6 * up); armR?.eulerAngles = SCNVector3(0, 0, 2.6 * up)
      head?.eulerAngles = SCNVector3(-0.25 * jump, 0, 0); legR?.eulerAngles.x = 0
    } else if !reduce {
      root.position.y = abs(sin(tt * 2.2)) * 0.03
      armL?.eulerAngles = SCNVector3(sin(tt * 2.2) * 0.16, 0, -0.06); armR?.eulerAngles = SCNVector3(-sin(tt * 2.2) * 0.16, 0, 0.06)
      head?.eulerAngles = SCNVector3(sin(tt * 1.3) * 0.03, close ? 0 : sin(tt * 0.7) * 0.12, 0)
      let q = tt.truncatingRemainder(dividingBy: 3.2) / 3.2, kick: Float = q < 0.12 ? sin((q / 0.12) * .pi) : 0
      legR?.eulerAngles.x = -kick * 0.9; legL?.eulerAngles.x = 0
      let air: Float = q < 0.55 ? sin((q / 0.55) * .pi) : 0, a = sp + 0.9
      ball.position = SCNVector3(sin(a) * 0.62, 0.19 + air * 1.15, cos(a) * 0.62)
      ball.eulerAngles.x += 0.03 + air * 0.08
    }
    if reduce || cheering { let a = sp + 0.9; ball.position = SCNVector3(sin(a) * 0.62, 0.19, cos(a) * 0.62) }
    for (i, n) in lights.childNodes.enumerated() { n.opacity = CGFloat(0.75 + sin(tt * 1.5 + Float(i)) * 0.08) }
  }

  private func lerp(_ a: SCNVector3, _ b: SCNVector3, _ k: Float) -> SCNVector3 { SCNVector3(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k) }

  // MARK: Drawn textures (same drawings as the website's canvases)

  enum Face { case front, back, side }

  static func shade(_ hex: String, _ by: Double) -> String {
    let n = Int(hex.dropFirst(), radix: 16) ?? 0
    let f = { (c: Int) in max(0, min(255, Int((Double(c) + 255 * by).rounded()))) }
    return String(format: "#%02X%02X%02X", f(n >> 16), f((n >> 8) & 255), f(n & 255))
  }

  /// The shirt's faces: the pattern and a fabric sheen; a plain badge and small number on the chest (no club crests);
  /// the player's surname and big number on the back.
  static func shirtTexture(_ cfg: AvatarConfig, face: Face, name: String) -> UIImage {
    UIGraphicsImageRenderer(size: CGSize(width: 512, height: 512), format: fmt()).image { r in
      let g = r.cgContext
      let side = face == .side, back = face == .back
      UIColor(web: cfg.shirt).setFill(); g.fill(CGRect(x: 0, y: 0, width: 512, height: 512))
      UIColor(web: cfg.shirt2).setFill()
      switch cfg.pattern {
      case "stripes": if side { g.fill(CGRect(x: 192, y: 0, width: 128, height: 512)) } else { for x in stride(from: 32, to: 512, by: 128) { g.fill(CGRect(x: x, y: 0, width: 64, height: 512)) } }
      case "hoops": for y in stride(from: 40, to: 512, by: 140) { g.fill(CGRect(x: 0, y: y, width: 512, height: 64)) }
      case "half": if !side { g.fill(back ? CGRect(x: 0, y: 0, width: 256, height: 512) : CGRect(x: 256, y: 0, width: 256, height: 512)) }
      case "sash":
        if !side && !back {
          g.beginPath(); g.move(to: CGPoint(x: 0, y: 0)); g.addLine(to: CGPoint(x: 120, y: 0)); g.addLine(to: CGPoint(x: 512, y: 420))
          g.addLine(to: CGPoint(x: 512, y: 512)); g.addLine(to: CGPoint(x: 400, y: 512)); g.addLine(to: CGPoint(x: 0, y: 92)); g.fillPath()
        }
      case "sleeves": if side { g.fill(CGRect(x: 0, y: 0, width: 512, height: 512)) }
      default: break
      }
      let sheen = CGGradient(colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: [UIColor.black.withAlphaComponent(0.18).cgColor, UIColor.white.withAlphaComponent(0.08).cgColor, UIColor.black.withAlphaComponent(0.18).cgColor] as CFArray, locations: [0, 0.5, 1])!
      g.drawLinearGradient(sheen, start: .zero, end: CGPoint(x: 512, y: 0), options: [])
      UIColor.white.withAlphaComponent(0.035).setFill()
      for y in stride(from: 0, to: 512, by: 6) { g.fill(CGRect(x: 0, y: y, width: 512, height: 2)) }
      let under = cfg.pattern == "half" && !side ? (back ? cfg.shirt2 : cfg.shirt) : cfg.shirt
      let ink = UIColor(web: inkOn(under))
      let num = "\(cfg.number)"
      if back {
        let line = inkOn(under) == "#FFFFFF" ? UIColor.black.withAlphaComponent(0.75) : UIColor.white.withAlphaComponent(0.8)
        let nm = String((name.split(separator: " ").last.map(String.init) ?? "").uppercased().prefix(11))
        if !nm.isEmpty { draw(nm, size: nm.count > 8 ? 58 : 70, center: CGPoint(x: 256, y: 108), fill: ink, outline: line, width: 14) }
        draw(num, size: 250, center: CGPoint(x: 256, y: 300), fill: ink, outline: line, width: 20)
      } else if !side {
        draw(num, size: 76, center: CGPoint(x: 380, y: 150), fill: ink, outline: nil, width: 0)
        (cfg.shirt2.lowercased() == under.lowercased() ? ink : UIColor(web: cfg.shirt2)).setFill()
        g.fillEllipse(in: CGRect(x: 132 - 34, y: 150 - 34, width: 68, height: 68))
        UIColor(web: under).setFill(); g.fillEllipse(in: CGRect(x: 132 - 22, y: 150 - 22, width: 44, height: 44))
      }
    }
  }

  /// Plain 8-bit sRGB: the default "extended range" format draws 16-bit float images, which SceneKit can't turn into
  /// a Metal texture on every device (it closed the app in the simulator).
  private static func fmt() -> UIGraphicsImageRendererFormat {
    let f = UIGraphicsImageRendererFormat(); f.scale = 1; f.opaque = true; f.preferredRange = .standard; return f
  }

  private static func draw(_ s: String, size: CGFloat, center: CGPoint, fill: UIColor, outline: UIColor?, width: CGFloat) {
    let font = UIFont.systemFont(ofSize: size, weight: .black)
    var attrs: [NSAttributedString.Key: Any] = [.font: font, .foregroundColor: fill]
    let box = (s as NSString).size(withAttributes: attrs)
    let at = CGPoint(x: center.x - box.width / 2, y: center.y - box.height / 2)
    if let outline {
      // a solid outline in the opposite tone so the name and number read on stripes and hoops
      attrs[.strokeColor] = outline; attrs[.strokeWidth] = width / size * 100
      (s as NSString).draw(at: at, withAttributes: attrs)
      attrs[.strokeWidth] = 0
    }
    (s as NSString).draw(at: at, withAttributes: attrs)
  }

  static func captain() -> UIImage {
    UIGraphicsImageRenderer(size: CGSize(width: 128, height: 64), format: fmt()).image { _ in
      UIColor(web: "#F2C200").setFill(); UIRectFill(CGRect(x: 0, y: 0, width: 128, height: 64))
      draw("C", size: 48, center: CGPoint(x: 64, y: 33), fill: UIColor(web: "#111111"), outline: nil, width: 0)
    }
  }

  static func grass() -> UIImage {
    UIGraphicsImageRenderer(size: CGSize(width: 512, height: 512), format: fmt()).image { r in
      let g = r.cgContext
      for i in 0..<8 { UIColor(web: i % 2 == 1 ? "#13401F" : "#185226").setFill(); g.fill(CGRect(x: i * 64, y: 0, width: 64, height: 512)) }
      UIColor.white.withAlphaComponent(0.85).setStroke(); g.setLineWidth(7)
      g.strokeEllipse(in: CGRect(x: 256 - 196, y: 256 - 196, width: 392, height: 392))
      g.move(to: CGPoint(x: 0, y: 256)); g.addLine(to: CGPoint(x: 512, y: 256)); g.strokePath()
      let vig = CGGradient(colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: [UIColor.clear.cgColor, UIColor.black.withAlphaComponent(0.85).cgColor] as CFArray, locations: [0, 1])!
      g.drawRadialGradient(vig, startCenter: CGPoint(x: 256, y: 256), startRadius: 120, endCenter: CGPoint(x: 256, y: 256), endRadius: 256, options: [.drawsAfterEndLocation])
    }
  }

  static func glow() -> UIImage {
    let f = fmt(); f.opaque = false
    return UIGraphicsImageRenderer(size: CGSize(width: 64, height: 64), format: f).image { r in
      let gr = CGGradient(colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: [UIColor.white.cgColor, UIColor(white: 1, alpha: 0.6).cgColor, UIColor(white: 1, alpha: 0).cgColor] as CFArray, locations: [0, 0.25, 1])!
      r.cgContext.drawRadialGradient(gr, startCenter: CGPoint(x: 32, y: 32), startRadius: 0, endCenter: CGPoint(x: 32, y: 32), endRadius: 32, options: [])
    }
  }

  /// A soft studio light for reflections (stands in for three.js's RoomEnvironment).
  static func environment() -> UIImage {
    UIGraphicsImageRenderer(size: CGSize(width: 256, height: 128), format: fmt()).image { r in
      let gr = CGGradient(colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: [UIColor(white: 0.95, alpha: 1).cgColor, UIColor(white: 0.45, alpha: 1).cgColor, UIColor(white: 0.08, alpha: 1).cgColor] as CFArray, locations: [0, 0.5, 1])!
      r.cgContext.drawLinearGradient(gr, start: .zero, end: CGPoint(x: 0, y: 128), options: [])
    }
  }

  /// A faceted low-poly ball with dark panels, to match the blocky player.
  static func makeBall() -> SCNNode {
    let s = SCNSphere(radius: 0.19); s.isGeodesic = true; s.segmentCount = 4
    let m = SCNMaterial(); m.lightingModel = .physicallyBased; m.roughness.contents = 0.4
    m.diffuse.contents = UIGraphicsImageRenderer(size: CGSize(width: 256, height: 128), format: fmt()).image { r in
      UIColor(white: 0.95, alpha: 1).setFill(); UIRectFill(CGRect(x: 0, y: 0, width: 256, height: 128))
      UIColor(white: 0.06, alpha: 1).setFill()
      for (x, y) in [(20, 20), (84, 20), (148, 20), (212, 20), (52, 64), (116, 64), (180, 64), (244, 64), (20, 108), (84, 108), (148, 108), (212, 108)] {
        let p = UIBezierPath(); for i in 0..<5 { let a = Double(i) * 2 * .pi / 5 - .pi / 2; let pt = CGPoint(x: Double(x) + cos(a) * 13, y: Double(y) + sin(a) * 13); i == 0 ? p.move(to: pt) : p.addLine(to: pt) }
        p.close(); p.fill()
      }
    }
    s.materials = [m]
    let n = SCNNode(geometry: s); n.castsShadow = true
    return n
  }

  // hair blocks on the head (x, y, z, w, h, d), the website's HAIR3D
  static let hair3D: [String: [(Float, Float, Float, Float, Float, Float)]] = [
    "none": [],
    "buzz": [(0, 0.38, -0.02, 0.8, 0.08, 0.74)],
    "short": [(0, 0.42, -0.03, 0.84, 0.16, 0.78), (-0.41, 0.2, -0.1, 0.07, 0.34, 0.56), (0.41, 0.2, -0.1, 0.07, 0.34, 0.56), (0, 0.12, -0.38, 0.84, 0.5, 0.09), (0.12, 0.36, 0.34, 0.4, 0.1, 0.1)],
    "curly": [(0, 0.46, 0, 0.9, 0.22, 0.84), (-0.44, 0.24, -0.06, 0.12, 0.36, 0.7), (0.44, 0.24, -0.06, 0.12, 0.36, 0.7), (0, 0.1, -0.4, 0.88, 0.56, 0.12), (-0.22, 0.6, 0.12, 0.22, 0.12, 0.22), (0.2, 0.6, -0.14, 0.22, 0.12, 0.22), (0.05, 0.58, 0.3, 0.2, 0.1, 0.16)],
    "long": [(0, 0.43, -0.02, 0.86, 0.16, 0.8), (-0.43, 0.0, -0.08, 0.1, 0.86, 0.6), (0.43, 0.0, -0.08, 0.1, 0.86, 0.6), (0, -0.05, -0.41, 0.86, 0.96, 0.1)],
    "mohawk": [(0, 0.52, -0.04, 0.18, 0.34, 0.74), (-0.38, 0.22, -0.06, 0.04, 0.2, 0.5), (0.38, 0.22, -0.06, 0.04, 0.2, 0.5)],
    "afro": [(0, 0.52, -0.04, 1.06, 0.42, 0.98), (-0.5, 0.18, -0.06, 0.18, 0.5, 0.86), (0.5, 0.18, -0.06, 0.18, 0.5, 0.86), (0, 0.14, -0.48, 1.06, 0.62, 0.16)],
  ]
}

extension UIColor {
  convenience init(web hex: String) {
    let n = Int(hex.dropFirst(), radix: 16) ?? 0
    self.init(red: CGFloat(n >> 16) / 255, green: CGFloat((n >> 8) & 255) / 255, blue: CGFloat(n & 255) / 255, alpha: 1)
  }
}
