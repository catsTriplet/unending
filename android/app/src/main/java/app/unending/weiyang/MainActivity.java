package app.unending.weiyang;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(AiCredentialPlugin.class);
        registerPlugin(FoodTextPlugin.class);
        registerPlugin(PhotoDecodePlugin.class);
        registerPlugin(MedicineAlarmsPlugin.class);
        super.onCreate(savedInstanceState);
        // Capacitor keeps DOM storage on. localStorage and IndexedDB live in this
        // app's WebView profile and survive restarts until the app is uninstalled.
        EdgeToEdge.enable(this);
    }
}
