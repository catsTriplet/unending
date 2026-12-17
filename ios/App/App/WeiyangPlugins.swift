import Capacitor
import Foundation
import ImageIO
import Security
import UniformTypeIdentifiers
import Vision

@objc(AiCredentialPlugin)
final class AiCredentialPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "AiCredentialPlugin"
    let jsName = "AiCredential"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "read", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "save", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "clear", returnType: CAPPluginReturnPromise)
    ]

    private let query: [String: Any] = [
        kSecClass as String: kSecClassGenericPassword,
        kSecAttrService as String: "app.unending.weiyang.ai",
        kSecAttrAccount as String: "model-credential"
    ]

    @objc func read(_ call: CAPPluginCall) {
        var request = query
        request[kSecReturnData as String] = true
        request[kSecMatchLimit as String] = kSecMatchLimitOne
        var result: CFTypeRef?
        switch SecItemCopyMatching(request as CFDictionary, &result) {
        case errSecSuccess:
            guard let data = result as? Data, let credential = String(data: data, encoding: .utf8) else {
                call.reject("无法读取模型密钥。")
                return
            }
            call.resolve(["credential": credential])
        case errSecItemNotFound:
            call.resolve(["credential": ""])
        default:
            call.reject("无法读取模型密钥。")
        }
    }

    @objc func save(_ call: CAPPluginCall) {
        guard let value = call.getString("credential"), !value.isEmpty else {
            call.reject("请填写 API Key。")
            return
        }
        let data = Data(value.utf8)
        let update = [kSecValueData as String: data]
        let status = SecItemUpdate(query as CFDictionary, update as CFDictionary)
        if status == errSecItemNotFound {
            var entry = query
            entry[kSecValueData as String] = data
            entry[kSecAttrAccessible as String] = kSecAttrAccessibleWhenUnlockedThisDeviceOnly
            finish(SecItemAdd(entry as CFDictionary, nil), call)
        } else {
            finish(status, call)
        }
    }

    @objc func clear(_ call: CAPPluginCall) {
        let status = SecItemDelete(query as CFDictionary)
        finish(status == errSecItemNotFound ? errSecSuccess : status, call)
    }

    private func finish(_ status: OSStatus, _ call: CAPPluginCall) {
        if status == errSecSuccess { call.resolve() }
        else { call.reject("无法更新模型密钥。") }
    }
}

@objc(FoodTextPlugin)
final class FoodTextPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "FoodTextPlugin"
    let jsName = "FoodText"
    let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "read", returnType: CAPPluginReturnPromise)]
    private let worker = DispatchQueue(label: "app.unending.weiyang.ocr", qos: .userInitiated)

    @objc func read(_ call: CAPPluginCall) {
        guard let image = call.getString("image"), !image.isEmpty, image.utf8.count <= 4_000_000,
              let bytes = Data(base64Encoded: image) else {
            call.reject("照片为空、过大或无法读取。")
            return
        }

        worker.async {
            let request = VNRecognizeTextRequest()
            request.recognitionLevel = .accurate
            request.usesLanguageCorrection = false
            do {
                let supported = try request.supportedRecognitionLanguages()
                let languages = ["zh-Hans", "zh-Hant", "en-US"].filter { supported.contains($0) }
                if !languages.isEmpty { request.recognitionLanguages = languages }
                try VNImageRequestHandler(data: bytes).perform([request])
                let lines = (request.results ?? []).compactMap { $0.topCandidates(1).first?.string }
                call.resolve(["text": lines.joined(separator: "\n")])
            } catch {
                call.reject("本机无法识别这张照片。")
            }
        }
    }
}

@objc(PhotoDecodePlugin)
final class PhotoDecodePlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "PhotoDecodePlugin"
    let jsName = "PhotoDecode"
    let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "jpeg", returnType: CAPPluginReturnPromise)]
    private let worker = DispatchQueue(label: "app.unending.weiyang.decode", qos: .userInitiated)

    @objc func jpeg(_ call: CAPPluginCall) {
        guard let image = call.getString("image"), !image.isEmpty, image.utf8.count <= 16 * 1024 * 1024,
              let bytes = Data(base64Encoded: image) else {
            call.reject("照片为空、过大或无法读取。")
            return
        }
        let maxEdge = min(3072, max(1, call.getInt("maxEdge") ?? 1280))
        worker.async {
            let options = [
                kCGImageSourceCreateThumbnailFromImageAlways: true,
                kCGImageSourceCreateThumbnailWithTransform: true,
                kCGImageSourceThumbnailMaxPixelSize: maxEdge
            ] as CFDictionary
            let output = NSMutableData()
            guard let source = CGImageSourceCreateWithData(bytes as CFData, nil),
                  let thumbnail = CGImageSourceCreateThumbnailAtIndex(source, 0, options),
                  let destination = CGImageDestinationCreateWithData(output, UTType.jpeg.identifier as CFString, 1, nil) else {
                call.reject("这张照片无法解码，请换一张 JPG 或 PNG。")
                return
            }
            CGImageDestinationAddImage(destination, thumbnail, [kCGImageDestinationLossyCompressionQuality: 0.88] as CFDictionary)
            guard CGImageDestinationFinalize(destination) else {
                call.reject("无法处理这张照片。")
                return
            }
            call.resolve(["image": output.base64EncodedString()])
        }
    }
}
