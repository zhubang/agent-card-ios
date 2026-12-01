import UIKit
import WebKit

/// 一个壳：里面跑 Web/ 目录下的页面（页面 = 代理客户端 4.9.2 的界面复刻）。
/// 网络、剪贴板、偏好存储都在原生这边做，页面通过 window.webkit.messageHandlers.bridge 调用。
final class ShellViewController: UIViewController, WKScriptMessageHandler, WKNavigationDelegate {

    private var webView: WKWebView?

    private let prefsKey = "agentcard.prefs"
    private let webDirName = "Web"
    private let startPage = "index"

    // MARK: - 生命周期

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor.white

        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.defaultWebpagePreferences.allowsContentJavaScript = true

        let controller = WKUserContentController()
        controller.add(self, name: "bridge")

        // 把上次存的偏好（站点地址 / 账号 / token / 当前应用）先塞进页面，
        // 页面用 window.__PREFS 读，不需要 localStorage（file:// 下它不可靠）。
        let saved = UserDefaults.standard.dictionary(forKey: prefsKey) ?? [:]
        if let data = try? JSONSerialization.data(withJSONObject: saved, options: []),
           let json = String(data: data, encoding: .utf8) {
            let js = "window.__PREFS = \(json);"
            controller.addUserScript(WKUserScript(source: js,
                                                  injectionTime: .atDocumentStart,
                                                  forMainFrameOnly: true))
        }
        config.userContentController = controller

        let web = WKWebView(frame: view.bounds, configuration: config)
        web.navigationDelegate = self
        web.isOpaque = true
        web.backgroundColor = UIColor.white
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.scrollView.bounces = false
        web.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(web)

        NSLayoutConstraint.activate([
            web.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            web.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            web.topAnchor.constraint(equalTo: view.topAnchor),
            web.bottomAnchor.constraint(equalTo: view.bottomAnchor)
        ])
        webView = web

        loadPage()
    }

    override var preferredStatusBarStyle: UIStatusBarStyle {
        return .darkContent
    }

    // MARK: - 载入页面

    private func loadPage() {
        guard let web = webView else { return }
        guard let url = Bundle.main.url(forResource: startPage,
                                        withExtension: "html",
                                        subdirectory: webDirName) else {
            showFatal("包里缺 \(webDirName)/\(startPage).html\n构建脚本没把 Web 目录塞进去")
            return
        }
        let dir = url.deletingLastPathComponent()
        web.loadFileURL(url, allowingReadAccessTo: dir)
    }

    private func showFatal(_ text: String) {
        let label = UILabel()
        label.numberOfLines = 0
        label.textAlignment = .center
        label.font = UIFont.systemFont(ofSize: 14)
        label.textColor = UIColor(red: 0.42, green: 0.45, blue: 0.50, alpha: 1)
        label.text = text
        label.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(label)
        NSLayoutConstraint.activate([
            label.leadingAnchor.constraint(equalTo: view.leadingAnchor, constant: 24),
            label.trailingAnchor.constraint(equalTo: view.trailingAnchor, constant: -24),
            label.centerYAnchor.constraint(equalTo: view.centerYAnchor)
        ])
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        NSLog("[shell] 页面加载失败: %@", error.localizedDescription)
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        NSLog("[shell] 导航失败: %@", error.localizedDescription)
    }

    // MARK: - 页面调用原生

    func userContentController(_ userContentController: WKUserContentController,
                               didReceive message: WKScriptMessage) {
        guard message.name == "bridge" else { return }
        guard let body = message.body as? [String: Any] else { return }
        let id = (body["id"] as? NSNumber)?.intValue ?? 0
        let op = (body["op"] as? String) ?? ""

        switch op {
        case "http":
            handleHTTP(id: id, body: body)
        case "raw":
            handleRaw(id: id, body: body)
        case "copy":
            UIPasteboard.general.string = (body["text"] as? String) ?? ""
            reply(id, ["ok": true])
        case "paste":
            reply(id, ["text": UIPasteboard.general.string ?? ""])
        case "prefs":
            handlePrefs(id: id, body: body)
        case "log":
            NSLog("[web] %@", (body["msg"] as? String) ?? "")
            reply(id, ["ok": true])
        default:
            reply(id, ["error": "未知操作: \(op)"])
        }
    }

    // MARK: - HTTP

    /// 页面传过来的字典可能是 NSDictionary / 嵌套对象，统一转成 [String: Any]
    private func dict(_ any: Any?) -> [String: Any] {
        if let d = any as? [String: Any] { return d }
        if let ns = any as? NSDictionary {
            var out: [String: Any] = [:]
            for (k, v) in ns {
                if let key = k as? String { out[key] = v }
            }
            return out
        }
        return [:]
    }

    private func buildRequest(_ body: [String: Any], method fallback: String) -> URLRequest? {
        let base = (body["base"] as? String) ?? ""
        let path = (body["path"] as? String) ?? ""
        if base.isEmpty { return nil }
        guard let url = URL(string: base + path) else { return nil }

        var req = URLRequest(url: url)
        req.httpMethod = ((body["method"] as? String) ?? fallback).uppercased()
        req.timeoutInterval = 30
        req.setValue("application/json", forHTTPHeaderField: "Accept")
        req.setValue("ProxyAgent-iOS/4.9.2", forHTTPHeaderField: "User-Agent")

        let token = (body["token"] as? String) ?? ""
        if !token.isEmpty {
            req.setValue(token, forHTTPHeaderField: "agent-token")
            req.setValue((body["agentId"] as? String) ?? "", forHTTPHeaderField: "agent-id")
        }

        if req.httpMethod == "POST" {
            let payload = dict(body["body"])
            req.setValue("application/json; charset=utf-8", forHTTPHeaderField: "Content-Type")
            if let data = try? JSONSerialization.data(withJSONObject: payload, options: []) {
                req.httpBody = data
            } else {
                req.httpBody = Data("{}".utf8)
            }
        }
        return req
    }

    private func handleHTTP(id: Int, body: [String: Any]) {
        guard let req = buildRequest(body, method: "GET") else {
            reply(id, ["status": 0, "text": "", "error": "站点地址为空或接口地址不合法"])
            return
        }
        URLSession.shared.dataTask(with: req) { data, response, error in
            if let error = error {
                self.reply(id, ["status": 0, "text": "", "error": error.localizedDescription])
                return
            }
            let status = (response as? HTTPURLResponse)?.statusCode ?? 0
            let text = data.flatMap { String(data: $0, encoding: .utf8) } ?? ""
            self.reply(id, ["status": status, "text": text])
        }.resume()
    }

    /// 取原始字节（登录验证码图片），按 base64 交给页面
    private func handleRaw(id: Int, body: [String: Any]) {
        guard let req = buildRequest(body, method: "GET") else {
            reply(id, ["status": 0, "b64": ""])
            return
        }
        URLSession.shared.dataTask(with: req) { data, response, error in
            if let error = error {
                self.reply(id, ["status": 0, "b64": "", "error": error.localizedDescription])
                return
            }
            let status = (response as? HTTPURLResponse)?.statusCode ?? 0
            var b64 = ""
            if let data = data, data.count >= 100 {
                b64 = data.base64EncodedString()
            }
            self.reply(id, ["status": status, "b64": b64])
        }.resume()
    }

    // MARK: - 偏好存储

    private func handlePrefs(id: Int, body: [String: Any]) {
        let key = (body["key"] as? String) ?? ""
        if key.isEmpty {
            reply(id, ["ok": false])
            return
        }
        var store = UserDefaults.standard.dictionary(forKey: prefsKey) ?? [:]
        let value = body["value"]
        if let v = value, !(v is NSNull) {
            store[key] = v
        } else {
            store.removeValue(forKey: key)
        }
        UserDefaults.standard.set(store, forKey: prefsKey)
        reply(id, ["ok": true])
    }

    // MARK: - 回话给页面

    private func reply(_ id: Int, _ payload: [String: Any]) {
        if id <= 0 { return }
        guard let data = try? JSONSerialization.data(withJSONObject: payload, options: []),
              let json = String(data: data, encoding: .utf8) else { return }
        let js = "window.__brReply(\(id), \(json));"
        DispatchQueue.main.async {
            self.webView?.evaluateJavaScript(js, completionHandler: nil)
        }
    }
}
