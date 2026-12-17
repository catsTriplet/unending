package app.unending.weiyang;

import android.net.Uri;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.chinese.ChineseTextRecognizerOptions;
import java.io.File;
import java.io.IOException;

@CapacitorPlugin(name = "ExpiryText")
public class ExpiryTextPlugin extends Plugin {
    @PluginMethod
    public void recognize(PluginCall call) {
        String value = call.getString("uri");
        if (value == null) {
            call.reject("Missing image", "IMAGE_UNAVAILABLE");
            return;
        }
        // Android camera may return a bare absolute path for an app-local capture.
        Uri uri = value.startsWith("/") ? Uri.fromFile(new File(value)) : Uri.parse(value);
        if (!"content".equals(uri.getScheme()) && !"file".equals(uri.getScheme())) {
            call.reject("Only local images can be read", "IMAGE_UNAVAILABLE");
            return;
        }
        TextRecognizer recognizer = TextRecognition.getClient(
            new ChineseTextRecognizerOptions.Builder().build()
        );
        try {
            InputImage image = InputImage.fromFilePath(getContext(), uri);
            recognizer.process(image)
                .addOnSuccessListener(result -> {
                    JSObject output = new JSObject();
                    output.put("text", result.getText());
                    call.resolve(output);
                })
                .addOnFailureListener(error -> call.reject("Cannot recognize image", "OCR_FAILED"))
                .addOnCanceledListener(() -> call.reject("Recognition cancelled", "OCR_FAILED"))
                .addOnCompleteListener(task -> recognizer.close());
        } catch (IOException | RuntimeException error) {
            recognizer.close();
            call.reject("Cannot open image", "IMAGE_UNAVAILABLE");
        }
    }
}
