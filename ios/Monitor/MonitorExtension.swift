import DeviceActivity
import ManagedSettings

final class MonitorExtension: DeviceActivityMonitor {
    override func intervalDidEnd(for activity: DeviceActivityName) {
        super.intervalDidEnd(for: activity)
        // A delayed callback must never lift a newer session's shield.
        ManagedSettingsStore(named: .init(activity.rawValue)).clearAllSettings()
    }
}
