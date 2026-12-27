import SwiftUI
import WebKit

private let host = "roxel-ashy.vercel.app"
private let home = URL(string: "https://\(host)/home")!

@main
struct RoxelApp: App {
    @StateObject private var state = SiteState()
    var body: some Scene {
        WindowGroup {
            ZStack {
                Color(red: 0.098, green: 0.106, blue: 0.114).ignoresSafeArea()
                SiteView(state: state).ignoresSafeArea()
                if state.offline {
                    VStack(spacing: 14) {
                        Text("Can't reach Roxel").font(.title2.bold())
                        Text("Check your internet and try again.")
                        Button("Try again") { state.offline = false; state.web?.load(URLRequest(url: home)) }.buttonStyle(.borderedProminent)
                    }.foregroundStyle(.white).frame(maxWidth: .infinity, maxHeight: .infinity).background(Color(red: 0.098, green: 0.106, blue: 0.114))
                }
            }
            .statusBarHidden(state.playing)
            .persistentSystemOverlays(state.playing ? .hidden : .automatic)
            .preferredColorScheme(.dark)
        }
    }
}

final class SiteState: ObservableObject {
    @Published var offline = false
    @Published var playing = false
    weak var web: WKWebView?
}

struct SiteView: UIViewRepresentable {
    let state: SiteState

    func makeCoordinator() -> Coordinator { Coordinator(state) }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.applicationNameForUserAgent = "RoxelApp/1.0"
        let web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = context.coordinator
        web.allowsBackForwardNavigationGestures = true
        web.isOpaque = false
        web.backgroundColor = .clear
        web.scrollView.bounces = false
        web.scrollView.contentInsetAdjustmentBehavior = .never
        context.coordinator.watch = web.observe(\.url) { [state] web, _ in
            // Games hide the status bar and keep the screen on.
            let playing = web.url?.path.hasPrefix("/play/") ?? false
            DispatchQueue.main.async { state.playing = playing; UIApplication.shared.isIdleTimerDisabled = playing }
        }
        state.web = web
        web.load(URLRequest(url: home))
        return web
    }

    func updateUIView(_ web: WKWebView, context: Context) {}

    final class Coordinator: NSObject, WKNavigationDelegate {
        let state: SiteState
        var watch: NSKeyValueObservation?
        init(_ state: SiteState) { self.state = state }

        func webView(_ web: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            guard let url = action.request.url, action.targetFrame?.isMainFrame ?? true else { return decisionHandler(.allow) }
            if url.host == host || url.scheme == "about" { return decisionHandler(.allow) }
            if url.scheme == "https" || url.scheme == "http" { UIApplication.shared.open(url) }
            decisionHandler(.cancel)
        }
        func webView(_ web: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
            if (error as NSError).code != NSURLErrorCancelled { state.offline = true }
        }
        func webViewWebContentProcessDidTerminate(_ web: WKWebView) { web.reload() }
    }
}
