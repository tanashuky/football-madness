import UIKit
import WebKit
import CoreMotion
import Capacitor

// Football Madness - iOS uygulama temsilcisi (Xcode 27 / iOS 27 SDK, Capacitor 8.5+; sahne yasam dongusu).
// Capacitor'in hazir AppDelegate dosyasinin yerine gecer; hazir SceneDelegate dosyasina dokunulmaz (pencereyi o kurar).
// iOS 27 SDK ile derlenen uygulama sahne yasam dongusunu kullanmak zorundadir, yoksa iOS 27'de acilmaz.
// Eklenen uc sey:
//  1) Yon: arayuz yalniz yataydir ve telefon hangi yana cevrilirse o yone doner. Kontrol Merkezi'ndeki donme kilidi acikken iOS
//     arayuzu kendiliginden cevirmez; bu yuzden telefonun durusu ivmeolcerden okunur ve donus uygulamadan istenir.
//  2) Kopru: web tarafi window.webkit.messageHandlers.fmNative.postMessage({cmd:"exit"}) gonderince uygulama ana ekrana gonderilir
//     (ana menudeki "Cikis"). iOS'ta uygulama kendini sonlandirmaz; arka planda kalir, yeniden acilinca kaldigi yerden surer.
//  3) Kenar efekti: iOS 26'dan beri kaydirma gorunumlerinin kenarina sistem bir bant cizebilir; iOS 27 SDK ile derlenince bu bant
//     web gorunumunun ustune duz renk olarak binebiliyor. Oyun tam ekran cizildigi icin dort kenarda da kapatilir.
@main
class AppDelegate: UIResponder, UIApplicationDelegate, WKScriptMessageHandler {

    private let motion = CMMotionManager()
    private var timer: Timer?
    private var candidate: UIInterfaceOrientation = .unknown
    private var candidateCount = 0
    private var lastRequest = Date.distantPast
    private var bridgeReady = false

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        // Sahne yasam dongusunde applicationDidBecomeActive / applicationWillResignActive cagrilmaz; bu bildirimler ise gelir.
        let center = NotificationCenter.default
        center.addObserver(self, selector: #selector(becameActive), name: UIApplication.didBecomeActiveNotification, object: nil)
        center.addObserver(self, selector: #selector(willResign), name: UIApplication.willResignActiveNotification, object: nil)
        return true
    }

    // Sahne ayari (Capacitor 8.5+ sablonundaki ile ayni): pencere sahnesini sablonun SceneDelegate sinifi yonetir.
    func application(_ application: UIApplication, configurationForConnecting connectingSceneSession: UISceneSession, options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let configuration = UISceneConfiguration(name: "Default Configuration", sessionRole: connectingSceneSession.role)
        if connectingSceneSession.role == .windowApplication {
            configuration.delegateClass = SceneDelegate.self
        }
        return configuration
    }

    @objc private func becameActive() {
        attachBridge()
        startFollowingRotation()
        #if targetEnvironment(simulator)
        selfTest()
        #endif
    }

    @objc private func willResign() {
        stopFollowingRotation()
    }

    // MARK: - Pencere ve web gorunumu

    private var mainWindow: UIWindow? {
        var fallback: UIWindow?
        for scene in UIApplication.shared.connectedScenes {
            guard let ws = scene as? UIWindowScene else { continue }
            guard let w = ws.windows.first(where: { $0.isKeyWindow }) ?? ws.windows.first else { continue }
            if ws.activationState == .foregroundActive { return w }
            if fallback == nil { fallback = w }
        }
        return fallback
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
        if #available(iOS 26.0, *) {
            let scroll = webView.scrollView
            scroll.topEdgeEffect.isHidden = true
            scroll.bottomEdgeEffect.isHidden = true
            scroll.leftEdgeEffect.isHidden = true
            scroll.rightEdgeEffect.isHidden = true
        }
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

    // MARK: - Simulator denemesi
    // Yalniz simulator derlemesinde bulunur (cihaz paketine girmez) ve yalniz FM_SELFTEST ortam degiskeni verilince calisir.
    // GitHub'daki deneme adimi (client/ios27/simtest.sh) uygulamayi bu degiskenle acar ve "FMTEST" satirlarini okur:
    //   rotate: arayuzu obur yatay yone cevirmeyi ister (ivmeolcer simulatorde yoktur, donus yolu dogrudan denenir)
    //   exit:   web tarafinin gonderdigi "Cikis" iletisini web gorunumunden gonderir (kopru ve ana ekrana donus)
    #if targetEnvironment(simulator)
    private var selfTestStarted = false

    private func countWebViews(_ view: UIView) -> Int {
        return (view is WKWebView ? 1 : 0) + view.subviews.reduce(0) { $0 + countWebViews($1) }
    }

    private var allWindows: [UIWindow] {
        return UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.flatMap { $0.windows }
    }

    private func webViewCount() -> Int {
        return allWindows.reduce(0) { $0 + countWebViews($1) }
    }

    private func describeWindows() -> String {
        let parts = allWindows.map { w -> String in
            let root = w.rootViewController.map { String(describing: type(of: $0)) } ?? "-"
            return "\(type(of: w))/\(root)/key=\(w.isKeyWindow ? 1 : 0)/hidden=\(w.isHidden ? 1 : 0)/web=\(countWebViews(w))"
        }
        return "scenes=\(UIApplication.shared.connectedScenes.count) [" + parts.joined(separator: " ; ") + "]"
    }

    private func selfTest() {
        guard !selfTestStarted, let mode = ProcessInfo.processInfo.environment["FM_SELFTEST"], !mode.isEmpty else { return }
        selfTestStarted = true
        NotificationCenter.default.addObserver(forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: .main) { _ in
            NSLog("FMTEST background")
        }
        NSLog("FMTEST start mode=%@", mode)
        DispatchQueue.main.asyncAfter(deadline: .now() + 12) { [weak self] in
            guard let self = self else { return }
            let current = self.mainWindow?.windowScene?.interfaceOrientation ?? .unknown
            let root = self.mainWindow?.rootViewController.map { String(describing: type(of: $0)) } ?? "yok"
            let url = self.bridgeController?.webView?.url?.absoluteString ?? "yok"
            NSLog("FMTEST state orientation=%d bridge=%d root=%@ url=%@", current.rawValue, self.bridgeReady ? 1 : 0, root, url)
            // pencereler: oyunun web gorunumu tek olmali (ikinci bir web gorunumu oyunu iki kez calistirir)
            NSLog("FMTEST windows %@ webviews=%d", self.describeWindows(), self.webViewCount())
            // sayfa: oyunun kodu basladi mi (window.FM acilisin sonunda kurulur), hangi ekranda, gorunum boyutu ne
            let probe = "JSON.stringify({ready: document.readyState, fm: typeof window.FM, screen: (window.FM && window.FM.R && window.FM.R.screen) || '', "
                + "w: window.innerWidth, h: window.innerHeight, text: ((document.body && document.body.innerText) || '').length})"
            self.bridgeController?.webView?.evaluateJavaScript(probe) { result, error in
                NSLog("FMTEST page %@ err=%@", String(describing: result ?? "yok"), String(describing: error))
            }
            if mode == "rotate" {
                let want: UIInterfaceOrientation = current == .landscapeLeft ? .landscapeRight : .landscapeLeft
                self.apply(want)
                DispatchQueue.main.asyncAfter(deadline: .now() + 4) {
                    let now = self.mainWindow?.windowScene?.interfaceOrientation ?? .unknown
                    NSLog("FMTEST rotate want=%d now=%d %@", want.rawValue, now.rawValue, now == want ? "OK" : "FAIL")
                }
            } else if mode == "exit" {
                guard let webView = self.bridgeController?.webView else { NSLog("FMTEST exit FAIL webview yok"); return }
                webView.evaluateJavaScript("window.webkit.messageHandlers.fmNative.postMessage({cmd:'exit'}); 'sent'") { result, error in
                    NSLog("FMTEST exit js=%@ err=%@", String(describing: result), String(describing: error))
                }
            }
        }
    }
    #endif
}
