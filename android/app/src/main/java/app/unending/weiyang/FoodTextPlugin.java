package app.unending.weiyang;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.chinese.ChineseTextRecognizerOptions;

@CapacitorPlugin(name = "FoodText")
public class FoodTextPlugin extends Plugin {
    @PluginMethod
    public void read(PluginCall call) {
        String input = call.getString("image", "");
        if (input.isEmpty() || input.length() > 4_000_000) {
            call.reject("照片为空或过大。");
            return;
        }
        Bitmap bitmap;
        try {
            byte[] bytes = Base64.decode(input, Base64.DEFAULT);
            bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
        } catch (IllegalArgumentException ignored) {
            call.reject("无法读取照片。");
            return;
        }
        if (bitmap == null) {
            call.reject("无法读取照片。");
            return;
        }
        TextRecognizer recognizer = TextRecognition.getClient(
            new ChineseTextRecognizerOptions.Builder().build()
        );
        recognizer.process(InputImage.fromBitmap(bitmap, 0))
            .addOnSuccessListener(text -> {
                JSObject result = new JSObject();
                result.put("text", text.getText());
                call.resolve(result);
            })
            .addOnFailureListener(error -> call.reject("本机无法识别这张照片。"))
            .addOnCompleteListener(task -> {
                recognizer.close();
                bitmap.recycle();
            });
    }
}
