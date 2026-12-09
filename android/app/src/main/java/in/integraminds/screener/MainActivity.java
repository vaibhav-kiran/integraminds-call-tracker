package in.integraminds.screener;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;
import integraminds.screener.plugins.CallPlugin;
import integraminds.screener.plugins.RecorderPlugin;
import integraminds.screener.plugins.WhisperPlugin;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(CallPlugin.class);
        registerPlugin(RecorderPlugin.class);
        registerPlugin(WhisperPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
