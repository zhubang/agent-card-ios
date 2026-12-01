import UIKit

// 入口点放在 AppDelegate 上：@main 会调用 UIKit 提供的 static main()，
// 不用自己拼 UIApplicationMain 的参数，也不会因为新版 Swift 的 top-level code 规则翻车。
@main
final class AppDelegate: UIResponder, UIApplicationDelegate {

    var window: UIWindow?

    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        let win = UIWindow(frame: UIScreen.main.bounds)
        win.backgroundColor = UIColor.white
        win.rootViewController = ShellViewController()
        win.makeKeyAndVisible()
        window = win
        return true
    }
}
