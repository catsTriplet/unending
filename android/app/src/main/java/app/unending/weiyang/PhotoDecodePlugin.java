package app.unending.weiyang;

import android.graphics.Bitmap;
import android.graphics.ImageDecoder;
import android.os.Build;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.ByteBuffer;

@CapacitorPlugin(name = "PhotoDecode")
public class PhotoDecodePlugin extends Plugin {
    private static final int MAX_EDGE = 3072;
    private static final int MAX_ENCODED_BYTES = 16 * 1024 * 1024;

    @PluginMethod
    public void jpeg(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P) {
            call.reject("这台设备无法解码照片，请换一张 JPG 或 PNG。");
            return;
        }
        String encoded = call.getString("image", "");
        if (encoded.isEmpty() || encoded.length() > MAX_ENCODED_BYTES) {
            call.reject("照片为空或过大。");
            return;
        }
        int maxEdge = Math.max(1, Math.min(MAX_EDGE, call.getInt("maxEdge", 1280)));
        Bitmap bitmap = null;
        try {
            byte[] bytes = Base64.decode(encoded, Base64.DEFAULT);
            bitmap = ImageDecoder.decodeBitmap(ImageDecoder.createSource(ByteBuffer.wrap(bytes)),
                (decoder, info, source) -> {
                    int width = info.getSize().getWidth();
                    int height = info.getSize().getHeight();
                    double scale = Math.min(1.0, (double) maxEdge / Math.max(width, height));
                    decoder.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
                    decoder.setTargetSize(Math.max(1, (int) Math.round(width * scale)),
                        Math.max(1, (int) Math.round(height * scale)));
                });
            ByteArrayOutputStream output = new ByteArrayOutputStream();
            if (!bitmap.compress(Bitmap.CompressFormat.JPEG, 88, output)) throw new IOException();
            JSObject result = new JSObject();
            result.put("image", Base64.encodeToString(output.toByteArray(), Base64.NO_WRAP));
            call.resolve(result);
        } catch (IllegalArgumentException | IOException ignored) {
            call.reject("这张照片无法解码，请换一张 JPG 或 PNG。");
        } finally {
            if (bitmap != null) bitmap.recycle();
        }
    }
}
