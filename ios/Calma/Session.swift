import Foundation
import FamilyControls
import DeviceActivity
import ManagedSettings
import SwiftUI

struct Session: Codable {
    let id: String
    let start: Date
    let end: Date
    let minutes: Int
}

@MainActor
final class Focus: ObservableObject {
    @Published var selection = FamilyActivitySelection()
    @Published private(set) var session: Session?
    @Published private(set) var authorized = false
    @Published var error: String?
    @Published private(set) var history: [Session] = []
    private let defaults = UserDefaults.standard
    private let center = DeviceActivityCenter()

    init() {
        let decoder = JSONDecoder()
        if let data = defaults.data(forKey: "apps"),
           let apps = try? decoder.decode(FamilyActivitySelection.self, from: data) {
            selection = apps
        }
        if let data = defaults.data(forKey: "active") {
            session = try? decoder.decode(Session.self, from: data)
        }
        if let data = defaults.data(forKey: "history") {
            history = (try? decoder.decode([Session].self, from: data)) ?? []
        }
        refresh()
    }

    func request() async {
        do {
            try await AuthorizationCenter.shared.requestAuthorization(for: .individual)
        } catch {
            self.error = "Activa Tiempo de uso para Calma en Ajustes. " + error.localizedDescription
        }
        refresh()
    }

    func refresh() {
        authorized = AuthorizationCenter.shared.authorizationStatus == .approved
        guard let current = session else { return }
        if !authorized || current.end <= Date() {
            stop()
        } else if !center.activities.contains(.init(current.id)) {
            stop()
            error = "El sistema interrumpió la sesión. Puedes iniciar otra."
        }
    }

    func start(_ minutes: Int) {
        refresh()
        guard authorized, session == nil, (15...180).contains(minutes),
              !selection.applicationTokens.isEmpty else { return }
        let now = Date()
        let end = now.addingTimeInterval(Double(minutes * 60))
        let item = Session(id: UUID().uuidString, start: now, end: end, minutes: minutes)
        let fields: Set<Calendar.Component> = [.year,.month,.day,.hour,.minute,.second]
        let schedule = DeviceActivitySchedule(
            intervalStart: Calendar.current.dateComponents(fields, from: now),
            intervalEnd: Calendar.current.dateComponents(fields, from: end),
            repeats: false)
        do {
            let data = try JSONEncoder().encode(item)
            try center.startMonitoring(.init(item.id), during: schedule)
            defaults.set(data, forKey: "active")
            defaults.set(try? JSONEncoder().encode(selection), forKey: "apps")
            ManagedSettingsStore(named: .init(item.id)).shield.applications = selection.applicationTokens
            session = item
        } catch {
            self.error = "No se pudo programar el bloqueo. " + error.localizedDescription
        }
    }

    func stop() {
        guard let current = session else { return }
        ManagedSettingsStore(named: .init(current.id)).clearAllSettings()
        center.stopMonitoring([.init(current.id)])
        if authorized && current.end <= Date() && !history.contains(where: { $0.id == current.id }) {
            history = Array(([current] + history).prefix(300))
            defaults.set(try? JSONEncoder().encode(history), forKey: "history")
        }
        defaults.removeObject(forKey: "active")
        session = nil
    }
}
