import Foundation
import UserNotifications

/// Local notifications only: nothing leaves the device.
enum NotificationManager {
    private static let center = UNUserNotificationCenter.current()
    private static let fastPrefix = "fast."
    private static let dailyReminderID = "daily.reminder"

    @discardableResult
    static func requestAuthorization() async -> Bool {
        (try? await center.requestAuthorization(options: [.alert, .sound, .badge])) ?? false
    }

    /// Asks only if the user has never answered; never re-prompts after a "Don't Allow".
    @discardableResult
    static func requestAuthorizationIfUndetermined() async -> Bool {
        let settings = await center.notificationSettings()
        switch settings.authorizationStatus {
        case .notDetermined: return await requestAuthorization()
        case .denied: return false
        default: return true
        }
    }

    /// Schedules the goal notification, a halfway nudge and (premium) stage alerts.
    static func scheduleFast(_ record: FastRecord, planName: String, includeStages: Bool) {
        cancelFast()
        let now = Date()

        schedule(id: fastPrefix + "goal", at: record.goalDate, now: now,
                 title: String(localized: "Goal reached!"),
                 body: String(localized: "You completed your \(planName) fast. Open Bloomfast to log it."))

        schedule(id: fastPrefix + "half", at: record.start.addingTimeInterval(record.goalDuration / 2), now: now,
                 title: String(localized: "Halfway there"),
                 body: String(localized: "Keep going. A glass of water helps."))

        guard includeStages else { return }
        for stage in FastingStage.allCases where stage.startHour > 0 && stage.startHour < record.goalHours {
            schedule(id: fastPrefix + "stage.\(stage.rawValue)", at: record.start.addingTimeInterval(stage.startHour * 3600), now: now,
                     title: String(localized: String.LocalizationValue(stage.title)),
                     body: String(localized: String.LocalizationValue(stage.detail)))
        }
    }

    /// Every ID `scheduleFast` can use. Removing them by name (not by looking up pending
    /// requests first) keeps the removal in order with the adds that follow it, so
    /// rescheduling after a start-time edit can't delete the new alerts.
    private static var fastIDs: [String] {
        [fastPrefix + "goal", fastPrefix + "half"] + FastingStage.allCases.map { fastPrefix + "stage.\($0.rawValue)" }
    }

    static func cancelFast() {
        center.removePendingNotificationRequests(withIdentifiers: fastIDs)
    }

    /// Daily "time to start your fast" reminder at the end of the eating window.
    static func scheduleDailyReminder(minutesAfterMidnight: Int) {
        let content = UNMutableNotificationContent()
        content.title = String(localized: "Time to start your fast")
        content.body = String(localized: "Finish your last meal and tap Start when you're ready.")
        content.sound = .default
        let components = DateComponents(hour: minutesAfterMidnight / 60, minute: minutesAfterMidnight % 60)
        let trigger = UNCalendarNotificationTrigger(dateMatching: components, repeats: true)
        center.add(UNNotificationRequest(identifier: dailyReminderID, content: content, trigger: trigger))
    }

    static func cancelDailyReminder() {
        center.removePendingNotificationRequests(withIdentifiers: [dailyReminderID])
    }

    private static func schedule(id: String, at date: Date, now: Date, title: String, body: String) {
        let interval = date.timeIntervalSince(now)
        guard interval > 1 else { return }
        let content = UNMutableNotificationContent()
        content.title = title
        content.body = body
        content.sound = .default
        let trigger = UNTimeIntervalNotificationTrigger(timeInterval: interval, repeats: false)
        center.add(UNNotificationRequest(identifier: id, content: content, trigger: trigger))
    }
}
