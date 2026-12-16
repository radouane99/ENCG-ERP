package ma.usmba.encgfes.erp;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.Toast;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.core.content.FileProvider;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        // Paint root window Royal Navy ENCG Fès and enforce crisp white status/nav icons
        int encgNavy = Color.parseColor("#0c2340");
        getWindow().setStatusBarColor(encgNavy);
        getWindow().setNavigationBarColor(encgNavy);
        getWindow().getDecorView().setBackgroundColor(encgNavy);

        WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView())
            .setAppearanceLightStatusBars(false);
        WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView())
            .setAppearanceLightNavigationBars(false);

        // Apply exact system bar insets so status bar (clock/battery) and gesture nav bar
        // NEVER overlap the app header/footer on Android 10–16, while adjustResize handles keyboard cleanly
        View contentView = findViewById(android.R.id.content);
        if (contentView != null) {
            contentView.setBackgroundColor(encgNavy);
            ViewCompat.setOnApplyWindowInsetsListener(contentView, (view, windowInsets) -> {
                Insets bars = windowInsets.getInsets(WindowInsetsCompat.Type.systemBars());
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return windowInsets;
            });
            ViewCompat.requestApplyInsets(contentView);
        }

        // Expose native bridge for Chrome OAuth + native PDF/CSV/ZIP downloads from WebView blobs
        WebView.setWebContentsDebuggingEnabled(false);
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().addJavascriptInterface(new Object() {
                @JavascriptInterface
                public void openExternalUrl(String url) {
                    if (url == null || !url.startsWith("https://")) {
                        return;
                    }
                    runOnUiThread(() -> {
                        try {
                            Intent browserIntent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                            startActivity(browserIntent);
                        } catch (Exception ignored) {
                            // Ignore if no browser available
                        }
                    });
                }

                @JavascriptInterface
                public void saveAndOpenBase64File(String base64Data, String filename, String mimeType) {
                    if (base64Data == null || base64Data.isEmpty()) return;
                    final String safeMime = (mimeType != null && !mimeType.isEmpty()) ? mimeType : "application/pdf";
                    final String cleanName = sanitizeFilename(filename, safeMime);

                    new Thread(() -> {
                        try {
                            String rawB64 = base64Data;
                            int commaIdx = rawB64.indexOf(',');
                            if (commaIdx >= 0) {
                                rawB64 = rawB64.substring(commaIdx + 1);
                            }
                            byte[] bytes = Base64.decode(rawB64, Base64.DEFAULT);

                            // 1. Save a permanent copy to Android public Downloads folder (Android 10+)
                            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                                try {
                                    ContentValues values = new ContentValues();
                                    values.put(MediaStore.Downloads.DISPLAY_NAME, cleanName);
                                    values.put(MediaStore.Downloads.MIME_TYPE, safeMime);
                                    values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/ENCG-Fes");
                                    ContentResolver resolver = getContentResolver();
                                    Uri downloadUri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                                    if (downloadUri != null) {
                                        try (OutputStream os = resolver.openOutputStream(downloadUri)) {
                                            if (os != null) os.write(bytes);
                                        }
                                    }
                                } catch (Exception ignored) {
                                    // Continue to cache + viewer below
                                }
                            }

                            // 2. Write to cache dir & open immediately via FileProvider
                            File cacheDir = new File(getCacheDir(), "encg_docs");
                            if (!cacheDir.exists()) cacheDir.mkdirs();
                            File outFile = new File(cacheDir, cleanName);
                            try (FileOutputStream fos = new FileOutputStream(outFile)) {
                                fos.write(bytes);
                            }

                            Uri contentUri = FileProvider.getUriForFile(
                                MainActivity.this,
                                getPackageName() + ".fileprovider",
                                outFile
                            );

                            runOnUiThread(() -> {
                                Toast.makeText(
                                    MainActivity.this,
                                    "Document enregistré dans Téléchargements/ENCG-Fes",
                                    Toast.LENGTH_SHORT
                                ).show();
                                try {
                                    Intent viewIntent = new Intent(Intent.ACTION_VIEW);
                                    viewIntent.setDataAndType(contentUri, safeMime);
                                    viewIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                                    viewIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                                    startActivity(Intent.createChooser(viewIntent, "Ouvrir " + cleanName));
                                } catch (Exception ignored) {
                                    // Fallback if no viewer installed
                                }
                            });
                        } catch (Exception e) {
                            runOnUiThread(() ->
                                Toast.makeText(
                                    MainActivity.this,
                                    "Erreur lors du téléchargement du fichier.",
                                    Toast.LENGTH_SHORT
                                ).show()
                            );
                        }
                    }).start();
                }
            }, "EncgNative");
        }

        // Native Android hardware/gesture back button navigates cleanly inside the WebView
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView webView = getBridge() != null ? getBridge().getWebView() : null;
                if (webView != null && webView.canGoBack()) {
                    webView.goBack();
                } else {
                    setEnabled(false);
                    getOnBackPressedDispatcher().onBackPressed();
                }
            }
        });

        handleDeepLinkIntent(getIntent(), true);
    }

    private String sanitizeFilename(String name, String mime) {
        String base = (name == null || name.trim().isEmpty()) ? ("Document_ENCG_" + System.currentTimeMillis()) : name.trim();
        base = base.replaceAll("[^a-zA-Z0-9._-]", "_");
        if (!base.contains(".")) {
            if (mime.contains("pdf")) base += ".pdf";
            else if (mime.contains("csv")) base += ".csv";
            else if (mime.contains("zip")) base += ".zip";
            else if (mime.contains("calendar")) base += ".ics";
            else if (mime.contains("png")) base += ".png";
            else if (mime.contains("jpeg") || mime.contains("jpg")) base += ".jpg";
        }
        return base;
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleDeepLinkIntent(intent, false);
    }

    private void handleDeepLinkIntent(Intent intent, boolean isColdStart) {
        if (intent == null) return;
        Uri data = intent.getData();
        if (data == null || !"encgfes".equalsIgnoreCase(data.getScheme())) return;

        String path = data.getPath() != null && !data.getPath().isEmpty() ? data.getPath() : "/callback";
        String query = data.getEncodedQuery();
        String target = "https://localhost/auth" + path + (query != null && !query.isEmpty() ? "?" + query : "");

        // Consume deep link data so config changes / rotations never replay a one-time OAuth code
        intent.setData(null);

        WebView webView = getBridge() != null ? getBridge().getWebView() : null;
        if (webView != null) {
            webView.postDelayed(() -> webView.loadUrl(target), isColdStart ? 450L : 50L);
        }
    }
}
