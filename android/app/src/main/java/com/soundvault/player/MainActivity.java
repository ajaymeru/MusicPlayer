package com.soundvault.player;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(LocalAudioScannerPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        // Route hardware back button and gesture edge-swipe to the JS navigation stack
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (!LocalAudioScannerPlugin.dispatchBackPressed()) {
                    // Fallback only if plugin hasn't loaded yet
                    moveTaskToBack(true);
                }
            }
        });
    }
}
