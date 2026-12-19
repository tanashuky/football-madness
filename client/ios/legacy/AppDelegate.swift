import UIKit
import WebKit
import CoreMotion
import Capacitor

// Football Madness - iOS uygulama temsilcisi. Capacitor'in hazir dosyasinin yerine gecer (.github/workflows/ios.yml kopyalar).
// Eklenen iki sey:
//  1) Yon: arayuz yalniz yataydir ve telefon hangi yana cevrilirse o yone doner. Kontrol Merkezi'ndeki donme kilidi acikken iOS
//     arayuzu kendiliginden cevirmez; bu yuzden telefonun durusu ivmeolcerden okunur ve donus uygulamadan istenir.
//  2) Kopru: web tarafi window.webkit.messageHandlers.fmNative.postMessage({cmd:"exit"}) gonderince uygulama ana ekrana gonderilir
//     (ana menudeki "Cikis"). iOS'ta uygulama kendini sonlandirmaz; arka planda kalir, yeniden acilinca kaldigi yerden surer.
@UIApplicationMain
class AppDelegate: UIResponder, UIApplicationDelegate, WKScriptMessageHandler {

    var window: UIWindow?

    private let motion = CMMotionManager()
    private var timer: Timer?
    private var candidate: UIInterfaceOrientation = .unknown
    private var candidateCount = 0
    private var lastRequest = Date.distantPast
    private var bridgeReady = false

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        return true
    }

    func applicationDidBecomeActive(_ application: UIApplication) {
        attachBridge()
        startFollowingRotation()
    }

    func applicationWillResignActive(_ application: UIApplication) {
        stopFollowingRotation()
    }

    func applicationDidEnterBackground(_ application: UIApplication) {
    }

    func applicationWillEnterForeground(_ application: UIApplication) {
    }

    func applicationWillTerminate(_ application: UIApplication) {
    }

    func application(_ app: UIApplication, open url: URL, options: [UIApplication.OpenURLOptionsKey: Any] = [:]) -> Bool {
        return ApplicationDelegateProxy.shared.application(app, open: url, options: options)
    }

    func application(_ application: UIApplication, continue userActivity: NSUserActivity, restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void) -> Bool {
        return ApplicationDelegateProxy.shared.application(application, continue: userActivity, restorationHandler: restorationHandler)
    }

    // MARK: - Pencere ve web gorunumu

    private var mainWindow: UIWindow? {
        if let w = window { return w }
        for scene in UIApplication.shared.connectedScenes {
            if let ws = scene as? UIWindowScene {
                if let w = ws.windows.first(where: { $0.isKeyWindow }) ?? ws.windows.first { return w }
            }
        }
        return nil
    }

    private var bridgeController: CAPBridgeViewController? {
        return mainWindow?.rootViewController as? CAPBridgeViewController
    }

    // MARK: - Kopru (web -> uygulama)

    private func attachBridge(_ triesLeft: Int = 10) {
        if bridgeReady { return }
        guard let webView = bridgeController?.webView else {
            // web gorunumu henuz kurulmadiysa kisa araliklarla yeniden denenir
            if triesLeft > 0 {
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { [weak self] in self?.attachBridge(triesLeft - 1) }
            }
            return
        }
        webView.configuration.userContentController.add(self, name: "fmNative")
        bridgeReady = true
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == "fmNative" else { return }
        guard let body = message.body as? [String: Any], let cmd = body["cmd"] as? String else { return }
        if cmd == "exit" {
            // Ana ekrana don (Ana Ekran hareketiyle ayni sonuc): uygulama arka plana gecer.
            let goHome = #selector(URLSessionTask.suspend)
            if UIApplication.shared.responds(to: goHome) {
                UIControl().sendAction(goHome, to: UIApplication.shared, for: nil)
            } else {
                exit(0) // bu yol kapaliysa (ileride bir iOS surumu) dugme tepkisiz kalmasin: uygulama kapanir
            }
        }
    }

    // MARK: - Yon: telefonun tutuldugu yatay yone don

    private func startFollowingRotation() {
        guard UIDevice.current.userInterfaceIdiom == .phone else { return } // iPad: sistem kendi cevirir (coklu gorev dort yonu ister)
        guard motion.isAccelerometerAvailable else { return }
        if !motion.isAccelerometerActive {
            motion.accelerometerUpdateInterval = 0.2
            motion.startAccelerometerUpdates()
        }
        if timer == nil {
            timer = Timer.scheduledTimer(timeInterval: 0.25, target: self, selector: #selector(checkRotation), userInfo: nil, repeats: true)
        }
    }

    private func stopFollowingRotation() {
        timer?.invalidate()
        timer = nil
        if motion.isAccelerometerActive { motion.stopAccelerometerUpdates() }
        candidateCount = 0
    }

    @objc private func checkRotation() {
        guard let a = motion.accelerometerData?.acceleration else { return }
        // Yalniz telefon belirgin bicimde yan tutulurken karar verilir; masada duz yatarken ya da dik tutulurken son yon korunur.
        guard abs(a.x) > 0.55, abs(a.x) > abs(a.y) * 1.3 else { candidateCount = 0; return }
        // Yercekimi cihazin -x yonundeyse ust kenar soldadir: arayuz "landscapeRight" (ana ekran cizgisi sagda). Tersi "landscapeLeft".
        let want: UIInterfaceOrientation = a.x < 0 ? .landscapeRight : .landscapeLeft
        if want == candidate { candidateCount += 1 } else { candidate = want; candidateCount = 1 }
        guard candidateCount >= 2 else { return } // titreme ve anlik sarsinti icin: iki ardisik olcum (yarim saniye)
        apply(want)
    }

    private func apply(_ want: UIInterfaceOrientation) {
        guard let vc = bridgeController else { return }
        let scene = mainWindow?.windowScene
        let single = [want.rawValue]
        let current = scene?.interfaceOrientation ?? .unknown
        if current == want && vc.supportedOrientations == single { return }
        if current != want {
            // donus istegi surerken (animasyon) yeniden istenmez
            if Date().timeIntervalSince(lastRequest) < 1.5 { return }
            lastRequest = Date()
        }
        // Capacitor gorunum denetleyicisi desteklenen yonleri bu listeden okur: tek yon birakilir ki sistem geri cevirmesin.
        vc.supportedOrientations = single
        let mask: UIInterfaceOrientationMask = want == .landscapeLeft ? .landscapeLeft : .landscapeRight
        if #available(iOS 16.0, *) {
            vc.setNeedsUpdateOfSupportedInterfaceOrientations()
            if current != want, let scene = scene {
                scene.requestGeometryUpdate(.iOS(interfaceOrientations: mask), errorHandler: { _ in })
            }
        } else {
            if current != want {
                UIDevice.current.setValue(want.rawValue, forKey: "orientation")
            }
            UIViewController.attemptRotationToDeviceOrientation()
        }
    }
}
