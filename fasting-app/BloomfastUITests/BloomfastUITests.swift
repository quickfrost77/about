import XCTest

/// End-to-end flows, tapped through on the iPhone simulator the way a person would.
/// Every step saves a screenshot in the test results (CI uploads them) so a person
/// can check what the robot saw.
///
/// The app is launched with `-screenshot fresh` (a brand-new install) or
/// `-screenshot home` (an onboarded free user on cycle day 25, no fast running).
/// See ScreenshotMode.swift. Purchases use sample prices and are not made here.
final class BloomfastUITests: XCTestCase {
    override func setUpWithError() throws {
        continueAfterFailure = false
    }

    // MARK: Onboarding

    /// A woman with a regular cycle goes through every onboarding step, tries Back,
    /// closes the paywall and lands on the Timer with today's cycle suggestion.
    @MainActor
    func testOnboardingWithCycle() throws {
        let app = launch("fresh")
        snap("onboarding-01-welcome")
        tap(app.buttons["Get started"])

        XCTAssertTrue(app.staticTexts["Where are you in life right now?"].waitForExistence(timeout: 5))
        XCTAssertFalse(app.buttons["Continue"].isEnabled, "Continue should wait for an answer")
        tap(app.buttons["I have a regular cycle"])
        snap("onboarding-02-life-stage")
        tap(app.buttons["Continue"])

        XCTAssertTrue(app.staticTexts["When did your last period start?"].waitForExistence(timeout: 5))
        snap("onboarding-03-cycle")
        // Back returns to the previous question with the answer kept.
        tap(app.buttons["onboarding.back"])
        XCTAssertTrue(app.staticTexts["Where are you in life right now?"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.buttons["Continue"].isEnabled, "The earlier answer should be kept")
        tap(app.buttons["Continue"])
        XCTAssertTrue(app.staticTexts["When did your last period start?"].waitForExistence(timeout: 5))
        // The date picker defaults to 10 days ago, so today is cycle day 11.
        tap(app.buttons["Continue"])

        XCTAssertTrue(app.staticTexts["What's your main goal?"].waitForExistence(timeout: 5))
        tap(app.buttons["Lose weight"])
        tap(app.buttons["Continue"])

        XCTAssertTrue(app.staticTexts["How familiar are you with fasting?"].waitForExistence(timeout: 5))
        tap(app.buttons["I'm new to fasting"])
        tap(app.buttons["Continue"])

        XCTAssertTrue(app.staticTexts["Does any of this apply to you?"].waitForExistence(timeout: 5))
        snap("onboarding-04-safety")
        tap(app.buttons["Continue"])

        XCTAssertTrue(app.staticTexts["Your recommended plan"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.staticTexts["14:10"].exists, "New + lose weight should recommend 14:10")
        snap("onboarding-05-plan")
        tap(app.buttons["Use this plan"])

        XCTAssertTrue(app.staticTexts["Stay on track with reminders"].waitForExistence(timeout: 5))
        tap(app.buttons["Not now"])

        // The paywall speaks to her answers, shows the yearly saving and the trial end date.
        waitForPaywall(app, headline: "Plan your fasts around your cycle")
        XCTAssertTrue(hasText(app, "Save 58%"), "Yearly should show its saving")
        XCTAssertTrue(hasText(app, "No payment today. Free until"), "The trial end date should be next to the button")
        XCTAssertTrue(hasExactText(app, "7-day cycle forecast"), "A cycling user sees the cycle features first")
        snap("onboarding-06-paywall")
        tap(app.buttons["Close"])

        XCTAssertTrue(app.navigationBars["Ready to fast"].waitForExistence(timeout: 5))
        XCTAssertTrue(hasText(app, "Day 11"), "The Timer should show today's cycle day")
        XCTAssertTrue(app.buttons["Start 14:10 fast"].exists, "Day 11 keeps her own plan")
        snap("onboarding-07-timer")
    }

    /// Someone who doesn't track her cycle is never asked for period dates,
    /// and turning on reminders shows the system permission prompt.
    @MainActor
    func testOnboardingWithoutCycleSkipsPeriodQuestion() throws {
        let app = launch("fresh")
        tap(app.buttons["Get started"])
        XCTAssertTrue(app.staticTexts["Where are you in life right now?"].waitForExistence(timeout: 5))
        tap(app.buttons["I'd rather not track this"])
        tap(app.buttons["Continue"])

        XCTAssertTrue(app.staticTexts["What's your main goal?"].waitForExistence(timeout: 5), "Cycle question should be skipped")
        tap(app.buttons["onboarding.back"])
        XCTAssertTrue(app.staticTexts["Where are you in life right now?"].waitForExistence(timeout: 5),
                      "Back should skip the cycle question too")
        tap(app.buttons["Continue"])

        XCTAssertTrue(app.staticTexts["What's your main goal?"].waitForExistence(timeout: 5))
        tap(app.buttons["Lose weight"])
        tap(app.buttons["Continue"])
        tap(app.buttons["I fast regularly"])
        tap(app.buttons["Continue"])
        XCTAssertTrue(app.staticTexts["Does any of this apply to you?"].waitForExistence(timeout: 5))
        tap(app.buttons["Continue"])

        // Experienced + lose weight is 18:6, a Premium plan: the screen must say so.
        XCTAssertTrue(app.staticTexts["Your recommended plan"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.staticTexts["18:6"].exists)
        XCTAssertTrue(hasText(app, "part of Premium"), "Premium plan should be labelled")
        snap("no-cycle-01-plan-premium-note")
        tap(app.buttons["Use this plan"])

        XCTAssertTrue(app.staticTexts["Stay on track with reminders"].waitForExistence(timeout: 5))
        tap(app.buttons["Turn on reminders"])
        allowSystemAlertIfShown(timeout: 10)

        waitForPaywall(app, headline: "Unlock your 18:6 plan")
        // Exact match: the Timer behind onboarding mentions the forecast inside a longer sentence.
        XCTAssertFalse(hasExactText(app, "7-day cycle forecast", timeout: 1), "Cycle features don't lead without a cycle")
        tap(element(app.buttons, beginsWith: "Monthly"))
        XCTAssertTrue(element(app.buttons, beginsWith: "Subscribe for").waitForExistence(timeout: 5),
                      "Monthly says what it costs on the button")
        snap("no-cycle-02-paywall-monthly")
        tap(app.buttons["Close"])

        XCTAssertTrue(app.navigationBars["Ready to fast"].waitForExistence(timeout: 5))
        XCTAssertFalse(hasText(app, "Today · Day", timeout: 1), "No cycle card without cycle tracking")
        XCTAssertTrue(app.buttons["Start 16:8 fast"].exists, "A free user falls back to 16:8")
        XCTAssertTrue(app.staticTexts["Go further with Premium"].exists)
        snap("no-cycle-03-timer")
    }

    /// Someone who reports a health condition gets the gentlest plan, no trial offer,
    /// and a doctor check before choosing a longer fast.
    @MainActor
    func testHealthCautionSkipsPaywall() throws {
        let app = launch("fresh")
        tap(app.buttons["Get started"])
        tap(app.buttons["I'd rather not track this"])
        tap(app.buttons["Continue"])
        tap(app.buttons["Lose weight"])
        tap(app.buttons["Continue"])
        tap(app.buttons["I fast regularly"])
        tap(app.buttons["Continue"])
        XCTAssertTrue(app.staticTexts["Does any of this apply to you?"].waitForExistence(timeout: 5))
        tap(app.buttons["I have or had an eating disorder"])
        XCTAssertTrue(hasText(app, "Please talk to your doctor before fasting"))
        snap("caution-01-safety")
        tap(app.buttons["Continue"])

        XCTAssertTrue(app.staticTexts["Your recommended plan"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.staticTexts["12:12"].exists, "A health caution means the gentlest plan")
        tap(app.buttons["Use this plan"])
        tap(app.buttons["Not now"])

        XCTAssertTrue(app.navigationBars["Ready to fast"].waitForExistence(timeout: 5), "No paywall after a health caution")
        XCTAssertFalse(app.staticTexts["paywall.headline"].exists)
        XCTAssertTrue(app.buttons["Start 12:12 fast"].exists)

        // A longer plan asks her to check with her doctor first; Cancel keeps 12:12.
        tap(app.buttons["timer.planCard"])
        tap(element(app.buttons, beginsWith: "16:8"))
        XCTAssertTrue(app.staticTexts["Check with your doctor first"].waitForExistence(timeout: 5))
        snap("caution-02-doctor-check")
        tap(app.buttons["Cancel"].firstMatch)
        tap(app.buttons["Done"])
        XCTAssertTrue(app.buttons["Start 12:12 fast"].waitForExistence(timeout: 5))
    }

    // MARK: Fasting

    /// Start the suggested fast, end it early, rate it and return to the Timer.
    @MainActor
    func testStartAndEndFast() throws {
        let app = launch("home")
        XCTAssertTrue(app.navigationBars["Ready to fast"].waitForExistence(timeout: 10))
        XCTAssertTrue(hasText(app, "Day 25"))
        snap("fast-01-idle")

        let start = element(app.buttons, beginsWith: "Start ")
        XCTAssertTrue(start.exists)
        XCTAssertNotEqual(start.label, "Start 16:8 fast", "Day 25 should suggest a gentler fast")
        tap(start)
        allowSystemAlertIfShown(timeout: 5)

        XCTAssertTrue(app.navigationBars["Fasting"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.staticTexts["Elapsed"].exists)
        // The main action stays fully visible above the tab bar.
        let endEarly = app.buttons["End fast early"]
        XCTAssertTrue(endEarly.waitForExistence(timeout: 5) && endEarly.isHittable)
        XCTAssertLessThanOrEqual(endEarly.frame.maxY, app.tabBars.firstMatch.frame.minY + 1,
                                 "End fast early should sit above the tab bar")
        snap("fast-02-running")

        tap(app.buttons["End fast early"])
        XCTAssertTrue(app.buttons["Keep going"].waitForExistence(timeout: 5))
        snap("fast-03-end-early-dialog")
        tap(app.buttons["End fast"].firstMatch)

        XCTAssertTrue(app.staticTexts["Fast saved"].waitForExistence(timeout: 5))
        tap(app.buttons["Feeling 4 of 5"])
        snap("fast-04-summary")
        tap(app.buttons["Done"])

        XCTAssertTrue(app.navigationBars["Ready to fast"].waitForExistence(timeout: 5))
        XCTAssertTrue(hasText(app, "Eating for"))
    }

    /// Discarding a fast removes it and returns to the idle Timer.
    @MainActor
    func testDiscardFast() throws {
        let app = launch("home")
        tap(element(app.buttons, beginsWith: "Start "))
        allowSystemAlertIfShown(timeout: 5)
        XCTAssertTrue(app.navigationBars["Fasting"].waitForExistence(timeout: 5))
        tap(app.buttons["End fast early"])
        tap(app.buttons["Discard this fast"])
        XCTAssertTrue(app.navigationBars["Ready to fast"].waitForExistence(timeout: 5))
        XCTAssertFalse(app.staticTexts["Fast saved"].exists, "Discarding shouldn't show a summary")
    }

    /// "Keep 16:8" overrides today's gentler suggestion, and "Use …" brings it back.
    @MainActor
    func testKeepPlanOverridesSuggestion() throws {
        let app = launch("home")
        XCTAssertTrue(app.buttons["Keep 16:8"].waitForExistence(timeout: 10))
        tap(app.buttons["Keep 16:8"])
        XCTAssertTrue(app.staticTexts["Keeping 16:8 today"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.buttons["Start 16:8 fast"].exists)
        snap("suggestion-01-kept-plan")

        tap(element(app.buttons, beginsWith: "Use "))
        XCTAssertTrue(app.buttons["Keep 16:8"].waitForExistence(timeout: 5))
        XCTAssertFalse(app.buttons["Start 16:8 fast"].exists)
    }

    // MARK: Premium gates

    /// A free user tapping a Premium plan sees the paywall (after the plan list closes).
    @MainActor
    func testLockedPlanOpensPaywall() throws {
        let app = launch("home")
        tap(app.buttons["timer.planCard"])
        XCTAssertTrue(app.navigationBars["Choose a plan"].waitForExistence(timeout: 5))
        snap("plans-01-list")
        tap(element(app.buttons, beginsWith: "20:4"))

        waitForPaywall(app, headline: "Unlock your 20:4 plan")
        snap("plans-02-paywall")
        tap(app.buttons["Close"])
        XCTAssertTrue(app.navigationBars["Ready to fast"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.buttons["Keep 16:8"].exists, "The free plan should be unchanged")

        // A free plan can be picked without a paywall.
        tap(app.buttons["timer.planCard"])
        tap(element(app.buttons, beginsWith: "14:10"))
        XCTAssertTrue(app.navigationBars["Ready to fast"].waitForExistence(timeout: 5))
        XCTAssertFalse(app.staticTexts["paywall.headline"].exists)
        XCTAssertTrue(app.buttons["Keep 14:10"].waitForExistence(timeout: 5))
    }

    /// The locked cycle forecast opens the paywall.
    @MainActor
    func testLockedForecastOpensPaywall() throws {
        let app = launch("home")
        let unlock = app.buttons["Unlock your cycle forecast"]
        if !unlock.waitForExistence(timeout: 5) { app.swipeUp() }
        tap(unlock)
        waitForPaywall(app, headline: "See your next 7 days")
        tap(app.buttons["Close"])
    }

    // MARK: Me, Learn, Progress

    /// Cycle settings open from Me, and the Premium-only Health sync opens the paywall.
    @MainActor
    func testCycleSettings() throws {
        let app = launch("home")
        tap(app.tabBars.buttons["Me"])
        tapRow(app, containing: "Cycle & life stage")
        XCTAssertTrue(hasText(app, "Last period started"))
        XCTAssertTrue(hasText(app, "Pre-period week"), "Day 25 of 28 is the pre-period week")
        snap("settings-01-cycle")

        let sync = element(app.switches, containing: "Sync period dates")
        if !sync.waitForExistence(timeout: 2) { app.swipeUp() }
        XCTAssertTrue(sync.waitForExistence(timeout: 5))
        if !sync.isHittable { app.swipeUp() }
        // Tap the switch control itself (a child of the row), not a point computed from the row.
        let control = sync.switches.firstMatch
        if control.waitForExistence(timeout: 2) { control.tap() } else {
            sync.coordinate(withNormalizedOffset: CGVector(dx: 0.95, dy: 0.5)).tap()
        }
        waitForPaywall(app, headline: "Plan your fasts around your cycle")
        tap(app.buttons["Close"])
    }

    @MainActor
    func testLearnAndProgressTabs() throws {
        let app = launch("home")
        tap(app.tabBars.buttons["Learn"])
        tapRow(app, containing: "Fasting and your cycle")
        XCTAssertTrue(hasText(app, "Your hormones change across your cycle"), "The article should open")
        snap("learn-01-article")
        // Every guide ends with its sources (App Review guideline 1.4.1).
        app.swipeUp()
        XCTAssertTrue(hasText(app, "Office on Women's Health"), "The article should list its sources")
        snap("learn-02-sources")

        tap(app.tabBars.buttons["Progress"])
        _ = app.navigationBars["Progress"].waitForExistence(timeout: 5)
        snap("progress-01-free")
        // The history limit card is at the end of the list.
        for _ in 0..<3 { app.swipeUp() }
        XCTAssertTrue(hasText(app, "older fasts"), "Free users should see the history limit")
    }

    /// A Premium user logs a weight: the typed value (not the pre-filled one) is saved.
    @MainActor
    func testLogWeight() throws {
        let app = launch("progress")
        XCTAssertTrue(app.navigationBars["Progress"].waitForExistence(timeout: 10))
        tapRow(app, containing: "Weight")
        XCTAssertTrue(app.navigationBars["Weight"].waitForExistence(timeout: 5))
        tap(app.buttons["Add weight"])
        let field = app.textFields["weight.field"]
        tap(field)
        field.typeText(String(repeating: XCUIKeyboardKey.delete.rawValue, count: 8) + "78.4")
        snap("weight-01-typed")
        // Save straight from the keypad, without pressing Return first.
        tap(app.buttons["Save"])
        XCTAssertTrue(hasText(app, "78.4 kg"), "The typed weight should be saved")
        snap("weight-02-saved")
    }

    /// Someone who already pays and restarts onboarding is not shown the paywall again.
    @MainActor
    func testPremiumRestartSkipsPaywall() throws {
        let app = launch("today")
        tap(app.tabBars.buttons["Me"])
        let restart = app.buttons["Restart onboarding"]
        for _ in 0..<4 where !restart.isHittable { app.swipeUp() }
        tap(restart)
        // Restarting asks first.
        tap(app.buttons["Restart"])

        tap(app.buttons["Get started"])
        tap(app.buttons["I'm in perimenopause"])
        tap(app.buttons["Continue"])
        tap(app.buttons["Lose weight"])
        tap(app.buttons["Continue"])
        tap(app.buttons["I fast regularly"])
        tap(app.buttons["Continue"])
        tap(app.buttons["Continue"])

        // Experienced + lose weight is 18:6, capped to 16:8 in perimenopause.
        XCTAssertTrue(app.staticTexts["Your recommended plan"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.staticTexts["16:8"].exists, "Perimenopause caps daily fasts at 16 hours")
        tap(app.buttons["Use this plan"])
        tap(app.buttons["Not now"])

        XCTAssertTrue(app.navigationBars["Ready to fast"].waitForExistence(timeout: 5), "Premium users skip the paywall")
        XCTAssertFalse(app.staticTexts["paywall.headline"].exists)
        snap("premium-restart-01-timer")
    }

    /// A restarted onboarding can be cancelled from its first screen.
    @MainActor
    func testRestartOnboardingCanBeCancelled() throws {
        let app = launch("home")
        tap(app.tabBars.buttons["Me"])
        let restart = app.buttons["Restart onboarding"]
        for _ in 0..<4 where !restart.isHittable { app.swipeUp() }
        tap(restart)
        tap(app.buttons["Restart"])
        XCTAssertTrue(app.buttons["Get started"].waitForExistence(timeout: 5))
        snap("restart-01-welcome-with-cancel")
        tap(app.buttons["Cancel"])
        XCTAssertTrue(app.navigationBars["Me"].waitForExistence(timeout: 5), "Cancel returns to where she was")
    }

    // MARK: Helpers

    /// Waits for the paywall and checks its headline, which follows where it was opened
    /// and what she answered in onboarding.
    @MainActor
    private func waitForPaywall(_ app: XCUIApplication, headline: String, file: StaticString = #filePath, line: UInt = #line) {
        let title = app.staticTexts["paywall.headline"]
        XCTAssertTrue(title.waitForExistence(timeout: 10), "The paywall should open", file: file, line: line)
        XCTAssertEqual(title.label, headline, file: file, line: line)
    }

    @MainActor
    private func launch(_ scene: String) -> XCUIApplication {
        let app = XCUIApplication()
        app.launchArguments = ["-screenshot", scene, "-AppleLanguages", "(en)", "-AppleLocale", "en_US"]
        app.launch()
        return app
    }

    @MainActor
    private func tap(_ element: XCUIElement, file: StaticString = #filePath, line: UInt = #line) {
        XCTAssertTrue(element.waitForExistence(timeout: 10), "Missing: \(element)", file: file, line: line)
        element.tap()
    }

    /// Taps a list row by its text, whether SwiftUI exposes it as a button or a cell.
    /// Scrolls down (up to three times) if the row isn't on screen yet: lists only create visible rows.
    @MainActor
    private func tapRow(_ app: XCUIApplication, containing text: String, file: StaticString = #filePath, line: UInt = #line) {
        let button = element(app.buttons, containing: text)
        let cell = element(app.cells, containing: text)
        // A row under the translucent tab bar reports hittable, but a tap would hit the tab bar.
        let tabBar = app.tabBars.firstMatch
        func onScreen(_ row: XCUIElement) -> Bool {
            row.exists && row.isHittable && (!tabBar.exists || row.frame.maxY < tabBar.frame.minY)
        }
        for attempt in 0...3 {
            _ = button.waitForExistence(timeout: attempt == 0 ? 5 : 2)
            if onScreen(button) { button.tap(); return }
            if onScreen(cell) { cell.tap(); return }
            if attempt < 3 { app.swipeUp() }
        }
        XCTFail("Missing row: \(text)", file: file, line: line)
    }

    @MainActor
    private func element(_ query: XCUIElementQuery, containing text: String) -> XCUIElement {
        query.matching(NSPredicate(format: "label CONTAINS %@", text)).firstMatch
    }

    @MainActor
    private func element(_ query: XCUIElementQuery, beginsWith text: String) -> XCUIElement {
        query.matching(NSPredicate(format: "label BEGINSWITH %@", text)).firstMatch
    }

    /// Whether any element shows `text`, in its label or (for text) its value.
    /// SwiftUI sometimes merges a row's label and value into one element.
    @MainActor
    private func hasText(_ app: XCUIApplication, _ text: String, timeout: TimeInterval = 5) -> Bool {
        let byLabel = app.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", text)).firstMatch
        if byLabel.waitForExistence(timeout: timeout) { return true }
        return app.staticTexts.matching(NSPredicate(format: "value CONTAINS %@", text)).firstMatch.exists
    }

    /// Whether an element's whole label is exactly `text`.
    @MainActor
    private func hasExactText(_ app: XCUIApplication, _ text: String, timeout: TimeInterval = 5) -> Bool {
        app.descendants(matching: .any).matching(NSPredicate(format: "label == %@", text)).firstMatch.waitForExistence(timeout: timeout)
    }

    /// Taps "Allow" on a system permission alert, if one appears.
    @MainActor
    private func allowSystemAlertIfShown(timeout: TimeInterval) {
        let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        let allow = springboard.buttons["Allow"]
        if allow.waitForExistence(timeout: timeout) { allow.tap() }
    }

    @MainActor
    private func snap(_ name: String) {
        let attachment = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
    }
}
