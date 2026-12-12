import SwiftUI
import WebKit
import UniformTypeIdentifiers
import UserNotifications
import FirebaseCore
import FirebaseMessaging

@main
struct RUOSSApp: App {
    @UIApplicationDelegateAdaptor(NotificationDelegate.self) var notifications

    var body: some Scene {
        WindowGroup { TrainingView().ignoresSafeArea(.keyboard, edges: .bottom) }
    }
}

final class NotificationDelegate: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate {
    func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        let center = UNUserNotificationCenter.current()
        center.delegate = self
        let config = Bundle.main.path(forResource: "GoogleService-Info", ofType: "plist")
        if let config, let options = FirebaseOptions(contentsOfFile: config),
           options.bundleID == Bundle.main.bundleIdentifier {
            FirebaseApp.configure(options: options)
        }
        center.requestAuthorization(options: [.alert, .sound, .badge]) { granted, _ in
            guard granted else { return }
            DispatchQueue.main.async {
                if FirebaseApp.app() != nil {
                    application.registerForRemoteNotifications()
                }
            }
        }
        return true
    }

    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken token: Data) {
        if FirebaseApp.app() != nil {
            Messaging.messaging().apnsToken = token
        }
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification,
                                withCompletionHandler completion: @escaping (UNNotificationPresentationOptions) -> Void) {
        // The workout page already plays its own foreground recovery sound.
        completion(notification.request.identifier == "rest" ? [] : [.banner, .list, .sound])
    }
}

struct TrainingView: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> TrainingController { TrainingController() }
    func updateUIViewController(_ controller: TrainingController, context: Context) {}
}

final class TrainingController: UIViewController, WKScriptMessageHandler, UIDocumentPickerDelegate {
    private var web: WKWebView!
    private weak var progressPicker: UIDocumentPickerViewController?

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 0.06, green: 0.10, blue: 0.15, alpha: 1)
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        let bridge = """
        (() => {
          const send = (action, data = {}) => window.webkit.messageHandlers.native.postMessage({ action, ...data });
          window.Android = {
            donate: () => send('donate'),
            shareText: text => send('shareText', { text: text.replace('https://play.google.com/store/apps/details?id=com.mytraining', 'https://apps.apple.com/app/id6846416744') }),
            cancelRest: () => send('cancel'),
            scheduleRest: (end, name) => send('rest', { end, name }),
            pickFile: () => send('pick'),
            pickProgress: () => send('pickProgress'),
            saveFile: (name, mime, data) => send('save', { name, data }),
            shareFile: (name, mime, data) => send('share', { name, data })
          };
        })();
        """
        config.userContentController.addUserScript(WKUserScript(source: bridge, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        config.userContentController.add(self, name: "native")
        web = WKWebView(frame: .zero, configuration: config)
        web.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(web)
        let safe = view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([
            web.topAnchor.constraint(equalTo: safe.topAnchor),
            web.bottomAnchor.constraint(equalTo: safe.bottomAnchor),
            web.leadingAnchor.constraint(equalTo: safe.leadingAnchor),
            web.trailingAnchor.constraint(equalTo: safe.trailingAnchor)
        ])
        if let url = Bundle.main.url(forResource: "index", withExtension: "html") {
            web.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
        }
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        UIApplication.shared.isIdleTimerDisabled = true
    }

    override func viewDidDisappear(_ animated: Bool) {
        super.viewDidDisappear(animated)
        UIApplication.shared.isIdleTimerDisabled = false
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, let payload = message.body as? [String: Any],
              let action = payload["action"] as? String else { return }
        let notifications = UNUserNotificationCenter.current()
        switch action {
        case "donate":
            if let url = URL(string: "https://www.paypal.com/paypalme/APPRUOSS") {
                UIApplication.shared.open(url)
            }
        case "shareText":
            if let text = payload["text"] as? String { share(text) }
        case "cancel":
            notifications.removePendingNotificationRequests(withIdentifiers: ["rest"])
        case "rest":
            notifications.removePendingNotificationRequests(withIdentifiers: ["rest"])
            guard let end = payload["end"] as? Double else { return }
            let content = UNMutableNotificationContent()
            content.title = "RUOSS"
            content.body = "Recupero terminato: " + (payload["name"] as? String ?? "")
            content.sound = .default
            let delay = max(1, end / 1000 - Date().timeIntervalSince1970)
            notifications.add(UNNotificationRequest(identifier: "rest", content: content,
                trigger: UNTimeIntervalNotificationTrigger(timeInterval: delay, repeats: false)))
        case "pick", "pickProgress":
            let isProgress = action == "pickProgress"
            let picker = UIDocumentPickerViewController(forOpeningContentTypes: isProgress ? [.commaSeparatedText, .plainText] : [.json], asCopy: true)
            picker.delegate = self
            if isProgress { progressPicker = picker }
            present(picker, animated: true)
        case "save", "share":
            guard let name = payload["name"] as? String, let data = payload["data"] as? String,
                  ["RUOSS-template.json", "RUOSS-schede.json", "RUOSS-progressi.csv"].contains(name) else { return }
            do {
                let url = FileManager.default.temporaryDirectory.appendingPathComponent(name)
                try data.write(to: url, atomically: true, encoding: .utf8)
                if action == "save" {
                    present(UIDocumentPickerViewController(forExporting: [url], asCopy: true), animated: true)
                } else {
                    share(url)
                }
            } catch {
                showError(error.localizedDescription)
            }
        default:
            break
        }
    }

    private func share(_ item: Any) {
        let activity = UIActivityViewController(activityItems: [item], applicationActivities: nil)
        activity.popoverPresentationController?.sourceView = view
        activity.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
        present(activity, animated: true)
    }

    private func showError(_ message: String) {
        let alert = UIAlertController(title: "RUOSS", message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "OK", style: .default))
        present(alert, animated: true)
    }

    func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        guard let url = urls.first else { return }
        let isProgress = controller === progressPicker
        let limit = isProgress ? 10_000_000 : 1_000_000
        do {
            let file = try FileHandle(forReadingFrom: url)
            defer { try? file.close() }
            let data = try file.read(upToCount: limit + 1) ?? Data()
            guard data.count <= limit, let raw = String(data: data, encoding: .utf8) else {
                showError("Il file supera il limite consentito oppure non è in formato UTF-8.")
                return
            }
            let operation = isProgress ? "importProgress" : "importPlan"
            web.callAsyncJavaScript("return \(operation)(text)", arguments: ["text": raw], in: nil, in: .page, completionHandler: nil)
        } catch {
            showError(error.localizedDescription)
        }
    }
}
