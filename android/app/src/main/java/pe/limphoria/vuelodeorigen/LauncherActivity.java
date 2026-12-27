package pe.limphoria.vuelodeorigen;

import android.content.pm.ActivityInfo;
import android.os.Build;
import android.os.Bundle;

public class LauncherActivity extends com.google.androidbrowserhelper.trusted.LauncherActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // En Android 8.0 fijar la orientación con fondo transparente cierra la app
        setRequestedOrientation(Build.VERSION.SDK_INT > Build.VERSION_CODES.O
                ? ActivityInfo.SCREEN_ORIENTATION_USER_LANDSCAPE : ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
    }
}
