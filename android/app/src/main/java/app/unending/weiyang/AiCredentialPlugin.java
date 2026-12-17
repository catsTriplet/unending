package app.unending.weiyang;

import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.AtomicFile;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

@CapacitorPlugin(name = "AiCredential")
public class AiCredentialPlugin extends Plugin {
    private static final String STORE = "AndroidKeyStore";
    private static final String ALIAS = "weiyang.ai.credential";
    private static final String CIPHER = "AES/GCM/NoPadding";
    private static final int IV_LENGTH = 12;

    private AtomicFile credentialFile() {
        return new AtomicFile(new File(getContext().getNoBackupFilesDir(), "ai-credential"));
    }

    private KeyStore keyStore() throws Exception {
        KeyStore store = KeyStore.getInstance(STORE);
        store.load(null);
        return store;
    }

    private SecretKey encryptionKey() throws Exception {
        SecretKey key = (SecretKey) keyStore().getKey(ALIAS, null);
        if (key != null) return key;

        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, STORE);
        generator.init(new KeyGenParameterSpec.Builder(ALIAS,
            KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .build());
        return generator.generateKey();
    }

    @PluginMethod
    public synchronized void read(PluginCall call) {
        try {
            AtomicFile file = credentialFile();
            JSObject result = new JSObject();
            if (!file.getBaseFile().exists()) {
                result.put("credential", "");
                call.resolve(result);
                return;
            }
            byte[] data = file.readFully();
            SecretKey key = (SecretKey) keyStore().getKey(ALIAS, null);
            if (key == null || data.length <= IV_LENGTH) throw new IOException();
            Cipher cipher = Cipher.getInstance(CIPHER);
            cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(128, data, 0, IV_LENGTH));
            result.put("credential", new String(cipher.doFinal(data, IV_LENGTH, data.length - IV_LENGTH), StandardCharsets.UTF_8));
            call.resolve(result);
        } catch (Exception ignored) {
            call.reject("读取 API Key 失败，请重新填写。");
        }
    }

    @PluginMethod
    public synchronized void save(PluginCall call) {
        String credential = call.getString("credential", "");
        if (credential.trim().isEmpty() || credential.length() > 8192) {
            call.reject("API Key 为空或过长。");
            return;
        }

        AtomicFile file = credentialFile();
        FileOutputStream output = null;
        try {
            Cipher cipher = Cipher.getInstance(CIPHER);
            cipher.init(Cipher.ENCRYPT_MODE, encryptionKey());
            byte[] iv = cipher.getIV();
            if (iv.length != IV_LENGTH) throw new IOException();
            byte[] encrypted = cipher.doFinal(credential.getBytes(StandardCharsets.UTF_8));
            output = file.startWrite();
            output.write(iv);
            output.write(encrypted);
            file.finishWrite(output);
            call.resolve();
        } catch (Exception ignored) {
            if (output != null) file.failWrite(output);
            call.reject("无法保存 API Key。");
        }
    }

    @PluginMethod
    public synchronized void clear(PluginCall call) {
        try {
            keyStore().deleteEntry(ALIAS);
            credentialFile().delete();
            call.resolve();
        } catch (Exception ignored) {
            call.reject("无法清除 API Key，请重试。");
        }
    }
}
