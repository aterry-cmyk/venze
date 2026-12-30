import CoreLocation
import SwiftUI

/// The phone's location, asked for only when a screen needs it (the courts map, check-in).
@MainActor @Observable
final class Location: NSObject, CLLocationManagerDelegate {
  static let shared = Location()

  private let manager = CLLocationManager()
  private(set) var last: CLLocation?
  private(set) var status: CLAuthorizationStatus
  private var waiting: [CheckedContinuation<CLLocation?, Never>] = []

  override init() {
    status = manager.authorizationStatus
    super.init()
    manager.delegate = self
    manager.desiredAccuracy = kCLLocationAccuracyBest
  }

  var denied: Bool { status == .denied || status == .restricted }

  /// One fresh position (or nil when the player said no or it took too long).
  func current(timeout: Double = 15) async -> CLLocation? {
    if status == .notDetermined { manager.requestWhenInUseAuthorization() }
    if denied { return nil }
    if let l = last, -l.timestamp.timeIntervalSinceNow < 30, l.horizontalAccuracy < 100 { return l }
    return await withCheckedContinuation { c in
      waiting.append(c)
      manager.requestLocation()
      Task { [weak self] in
        try? await Task.sleep(for: .seconds(timeout))
        self?.finish(with: self?.last)
      }
    }
  }

  private func finish(with l: CLLocation?) {
    let w = waiting
    waiting = []
    w.forEach { $0.resume(returning: l) }
  }

  nonisolated func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
    let l = locations.last
    Task { @MainActor in
      self.last = l
      self.finish(with: l)
    }
  }

  nonisolated func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
    Task { @MainActor in self.finish(with: self.last) }
  }

  nonisolated func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
    let s = manager.authorizationStatus
    Task { @MainActor in
      self.status = s
      if s == .denied || s == .restricted { self.finish(with: nil) }
      else if s == .authorizedWhenInUse || s == .authorizedAlways, !self.waiting.isEmpty { manager.requestLocation() }
    }
  }
}
