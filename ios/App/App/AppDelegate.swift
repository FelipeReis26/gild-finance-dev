import UIKit
import Capacitor

@UIApplicationMain
class AppDelegate: UIResponder, UIApplicationDelegate {

    var window: UIWindow?

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        // Override point for customization after application launch.
        return true
    }

    func applicationWillResignActive(_ application: UIApplication) {
        // Sent when the application is about to move from active to inactive state. This can occur for certain types of temporary interruptions (such as an incoming phone call or SMS message) or when the user quits the application and it begins the transition to the background state.
        // Use this method to pause ongoing tasks, disable timers, and invalidate graphics rendering callbacks. Games should use this method to pause the game.
    }

    func applicationDidEnterBackground(_ application: UIApplication) {
        // Use this method to release shared resources, save user data, invalidate timers, and store enough application state information to restore your application to its current state in case it is terminated later.
        // If your application supports background execution, this method is called instead of applicationWillTerminate: when the user quits.
    }

    func applicationWillEnterForeground(_ application: UIApplication) {
        // Called as part of the transition from the background to the active state; here you can undo many of the changes made on entering the background.
    }

    func applicationDidBecomeActive(_ application: UIApplication) {
        // Restart any tasks that were paused (or not yet started) while the application was inactive. If the application was previously in the background, optionally refresh the user interface.
    }

    func applicationWillTerminate(_ application: UIApplication) {
        // Called when the application is about to terminate. Save data if appropriate. See also applicationDidEnterBackground:.
    }

    func application(_ application: UIApplication,
                     configurationForConnecting connectingSceneSession: UISceneSession,
                     options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let config = UISceneConfiguration(name: "Default Configuration",
                                          sessionRole: connectingSceneSession.role)
        config.delegateClass = SceneDelegate.self
        return config
    }
}

// MARK: - PDF text (Avant statements)
//
// Reads a PDF's text with iOS's own PDFKit and hands it back line by line
// with positions, so the web side (src/pdfText.js) rebuilds rows the same way
// it does from pdf.js. Done natively because pdf.js needs newer JavaScript
// than the iOS 26 web view has. Nothing leaves the phone.
import PDFKit

@objc(PdfTextPlugin)
public class PdfTextPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "PdfTextPlugin"
    public let jsName = "PdfText"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "extract", returnType: CAPPluginReturnPromise)
    ]

    @objc func extract(_ call: CAPPluginCall) {
        guard let base64 = call.getString("data"), let data = Data(base64Encoded: base64) else {
            call.reject("No PDF data")
            return
        }
        DispatchQueue.global(qos: .userInitiated).async {
            guard let doc = PDFDocument(data: data) else {
                call.reject("This file isn't a PDF Gild can open")
                return
            }
            var pages: [[[String: Any]]] = []
            for index in 0..<doc.pageCount {
                guard let page = doc.page(at: index) else { continue }
                var items: [[String: Any]] = []
                if let selection = page.selection(for: page.bounds(for: .mediaBox)) {
                    for line in selection.selectionsByLine() {
                        let text = line.string ?? ""
                        if text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { continue }
                        let box = line.bounds(for: page)
                        items.append(["str": text, "x": box.minX, "y": box.minY, "w": box.width])
                    }
                }
                pages.append(items)
            }
            call.resolve(["pages": pages])
        }
    }
}

// MARK: - Face ID
//
// Unlocking with Face ID (or Touch ID) instead of typing the passcode. The
// passcode stays as the fallback: this only answers "is it him?", it never
// sees or stores the passcode, and nothing leaves the phone.
import LocalAuthentication

@objc(BiometricPlugin)
public class BiometricPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "BiometricPlugin"
    public let jsName = "Biometric"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "authenticate", returnType: CAPPluginReturnPromise)
    ]

    // { available, kind: "faceID" | "touchID" | "opticID" | "none" }
    @objc func status(_ call: CAPPluginCall) {
        let context = LAContext()
        var error: NSError?
        let ok = context.canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: &error)
        var kind = "none"
        switch context.biometryType {
        case .faceID: kind = "faceID"
        case .touchID: kind = "touchID"
        default:
            if #available(iOS 17.0, *), context.biometryType == .opticID { kind = "opticID" }
        }
        call.resolve(["available": ok, "kind": kind])
    }

    // Resolves { ok: true } when it's him; { ok: false, reason } when it was
    // cancelled, failed or isn't set up, so the passcode can take over.
    @objc func authenticate(_ call: CAPPluginCall) {
        let context = LAContext()
        // no "Enter Password" button: the app's own passcode is the fallback
        context.localizedFallbackTitle = ""
        let reason = call.getString("reason") ?? "Unlock GILD"
        context.evaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, localizedReason: reason) { success, error in
            DispatchQueue.main.async {
                if success {
                    call.resolve(["ok": true])
                } else {
                    let code = (error as? LAError)?.code
                    let why: String
                    switch code {
                    case .userCancel?, .systemCancel?, .appCancel?: why = "cancelled"
                    case .biometryNotAvailable?, .biometryNotEnrolled?: why = "unavailable"
                    case .biometryLockout?: why = "locked"
                    default: why = "failed"
                    }
                    call.resolve(["ok": false, "reason": why])
                }
            }
        }
    }
}

// MARK: - Haptics on the PIN
//
// A light tap for each number, a soft double for the right PIN, a short buzz
// for a wrong one and a firm one when there have been too many. Nothing else
// in the app buzzes.
@objc(HapticsPlugin)
public class HapticsPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "HapticsPlugin"
    public let jsName = "Haptics"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "play", returnType: CAPPluginReturnPromise)
    ]

    @objc func play(_ call: CAPPluginCall) {
        let kind = call.getString("kind") ?? "tap"
        DispatchQueue.main.async {
            switch kind {
            case "right":
                let soft = UIImpactFeedbackGenerator(style: .soft)
                soft.prepare()
                soft.impactOccurred(intensity: 0.8)
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.11) { soft.impactOccurred(intensity: 0.8) }
            case "wrong":
                UINotificationFeedbackGenerator().notificationOccurred(.error)
            case "firm":
                UIImpactFeedbackGenerator(style: .heavy).impactOccurred(intensity: 1.0)
            default:
                UIImpactFeedbackGenerator(style: .light).impactOccurred(intensity: 0.7)
            }
            call.resolve()
        }
    }
}

// MARK: - Widgets
//
// The dashboard's figures for the Home Screen and Lock Screen widgets (the
// GildWidget extension). The app writes widget.json into the App Group the
// two share and asks WidgetKit to redraw. Only totals go in: what's left, the
// period's dates and the top three budgets.
import WidgetKit

@objc(WidgetsPlugin)
public class WidgetsPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "WidgetsPlugin"
    public let jsName = "Widgets"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "save", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "clear", returnType: CAPPluginReturnPromise)
    ]
    static let group = "group.com.felipe.financetracker"

    private func fileURL() -> URL? {
        FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: WidgetsPlugin.group)?.appendingPathComponent("widget.json")
    }

    // { available }: false until the app is signed with the App Group, so
    // Settings only offers the widget switch once there are widgets.
    @objc func status(_ call: CAPPluginCall) {
        call.resolve(["available": fileURL() != nil])
    }

    @objc func save(_ call: CAPPluginCall) {
        guard let json = call.getString("json"), let data = json.data(using: .utf8), let url = fileURL() else {
            call.reject("no app group")
            return
        }
        do {
            try data.write(to: url, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
            WidgetCenter.shared.reloadAllTimelines()
            call.resolve()
        } catch {
            call.reject(error.localizedDescription)
        }
    }

    // Signing out or clearing Gild empties the widgets too.
    @objc func clear(_ call: CAPPluginCall) {
        if let url = fileURL() { try? FileManager.default.removeItem(at: url) }
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve()
    }
}

// The app's web view controller, so the plugins above get registered.
class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(PdfTextPlugin())
        bridge?.registerPluginInstance(BiometricPlugin())
        bridge?.registerPluginInstance(HapticsPlugin())
        bridge?.registerPluginInstance(WidgetsPlugin())
    }
}

// MARK: - Apple Pay → GILD (Shortcuts)
//
// A Shortcuts action, "Log Apple Pay in GILD", meant for a personal
// automation on the Wallet "Transaction" trigger. It doesn't log anything by
// itself: it appends the payment to an inbox file in the app's own Library
// folder, and GILD shows it as a payment to check next time it opens (see
// src/applePay.js). Nothing leaves the phone.
import AppIntents

@available(iOS 16.0, *)
struct LogApplePayIntent: AppIntent {
    static var title: LocalizedStringResource = "Log Apple Pay in GILD"
    static var description = IntentDescription("Adds an Apple Pay payment to GILD for you to check.")
    static var openAppWhenRun: Bool = false

    @Parameter(title: "Amount") var amount: String
    @Parameter(title: "Merchant") var merchant: String
    @Parameter(title: "Card", default: "") var card: String

    // Shows the three fields in the action itself, so each can be set to the
    // Wallet trigger's Shortcut Input (Amount, Merchant, Card or Pass).
    static var parameterSummary: some ParameterSummary {
        Summary("Log \(\.$amount) at \(\.$merchant) on \(\.$card)")
    }

    func perform() async throws -> some IntentResult {
        try ApplePayInbox.append(amount: amount, merchant: merchant, card: card)
        return .result()
    }
}

// "Log expense in GILD": for Siri, the Action Button or a Home Screen
// shortcut. It asks how much and what for, and the expense lands in the same
// inbox as Apple Pay, waiting on the dashboard to be checked like those.
@available(iOS 16.0, *)
struct LogExpenseIntent: AppIntent {
    static var title: LocalizedStringResource = "Log expense in GILD"
    static var description = IntentDescription("Adds an expense to GILD for you to check. Use your voice or the Action Button.")
    static var openAppWhenRun: Bool = false

    @Parameter(title: "Amount", requestValueDialog: "How much was it?") var amount: Double
    @Parameter(title: "What for", requestValueDialog: "What was it for?") var note: String

    static var parameterSummary: some ParameterSummary {
        Summary("Log \(\.$amount) for \(\.$note)")
    }

    func perform() async throws -> some IntentResult & ProvidesDialog {
        try ApplePayInbox.append(amount: String(format: "%.2f", amount), merchant: note, card: "", via: "voice")
        return .result(dialog: "Added to GILD for you to check.")
    }
}

@available(iOS 16.0, *)
struct GildShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(intent: LogExpenseIntent(), phrases: ["Log an expense in \(.applicationName)", "Log expense in \(.applicationName)", "Add an expense to \(.applicationName)"], shortTitle: "Log expense", systemImageName: "plus.circle")
        AppShortcut(intent: LogApplePayIntent(), phrases: ["Log Apple Pay in \(.applicationName)"], shortTitle: "Log Apple Pay", systemImageName: "creditcard")
    }
}

enum ApplePayInbox {
    static let fileName = "gild-applepay-inbox.json"

    static func append(amount: String, merchant: String, card: String, via: String = "applepay") throws {
        let dir = try FileManager.default.url(for: .libraryDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
        let url = dir.appendingPathComponent(fileName)
        var items: [[String: String]] = []
        if let data = try? Data(contentsOf: url), let existing = try? JSONSerialization.jsonObject(with: data) as? [[String: String]] {
            items = existing
        }
        let iso = ISO8601DateFormatter()
        iso.formatOptions = [.withInternetDateTime]
        items.append([
            "id": UUID().uuidString,
            "at": iso.string(from: Date()),
            "amount": amount,
            "merchant": merchant,
            "card": card,
            "via": via
        ])
        let out = try JSONSerialization.data(withJSONObject: items)
        try out.write(to: url, options: .atomic)
    }
}
