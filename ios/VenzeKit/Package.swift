// swift-tools-version: 5.9
// Venze's shared core: settings, data shapes, every call to the database, and the web session cookie.
// No screens here, so it also builds and tests on Linux (the app's screens are in ../Venze).
import PackageDescription

let package = Package(
  name: "VenzeKit",
  platforms: [.iOS(.v17), .macOS(.v14)],
  products: [.library(name: "VenzeKit", targets: ["VenzeKit"])],
  dependencies: [.package(url: "https://github.com/supabase/supabase-swift.git", from: "2.56.0")],
  targets: [
    .target(name: "VenzeKit", dependencies: [.product(name: "Supabase", package: "supabase-swift")], resources: [.copy("Resources/i18n.json")]),
    .testTarget(name: "VenzeKitTests", dependencies: ["VenzeKit"], resources: [.copy("web-session-golden.json"), .copy("i18n-golden.json")]),
  ]
)
