import SwiftUI
import Capacitor

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        WeiyangBridgeViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

final class WeiyangBridgeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(AiCredentialPlugin())
        bridge?.registerPluginInstance(FoodTextPlugin())
        bridge?.registerPluginInstance(PhotoDecodePlugin())
    }
}
