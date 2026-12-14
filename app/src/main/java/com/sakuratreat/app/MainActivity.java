package com.sakuratreat.app;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import java.io.ByteArrayInputStream;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.view.View;
import android.view.WindowInsets;
import org.json.JSONObject;

public final class MainActivity extends Activity {
    private static final String ASSETS = "file:///android_asset/";
    private static final String HOME = ASSETS + "index.html";
    private WebView page;

    private static boolean appDocument(String url) {
        return HOME.equals(url) || (url != null && url.startsWith(HOME + "#"));
    }

    @Override public void onCreate(Bundle savedState) {
        super.onCreate(savedState);
        page = new WebView(this);
        page.setBackgroundColor(0xfffcf6ed);
        page.getSettings().setJavaScriptEnabled(true);
        page.getSettings().setAllowContentAccess(false);
        page.getSettings().setAllowFileAccess(false);
        page.getSettings().setAllowFileAccessFromFileURLs(false);
        page.getSettings().setAllowUniversalAccessFromFileURLs(false);
        page.getSettings().setJavaScriptCanOpenWindowsAutomatically(false);
        page.getSettings().setSupportMultipleWindows(false);
        // Content is bundled; external AI calls are native and never run inside this WebView.
        page.getSettings().setBlockNetworkLoads(true);
        page.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !request.isForMainFrame() || !appDocument(request.getUrl().toString());
            }

            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                String url = request.getUrl().toString();
                if ("GET".equals(request.getMethod()) &&
                    (request.isForMainFrame() ? appDocument(url) :
                        (ASSETS + "app.js").equals(url) || (ASSETS + "style.css").equals(url)
                        || (ASSETS + "recommender.js").equals(url) || (ASSETS + "memory.js").equals(url) || (ASSETS + "xing.js").equals(url) || (ASSETS + "xing-atlas.png").equals(url))) return null;
                return new WebResourceResponse("text/plain", "UTF-8", 403, "Forbidden",
                    java.util.Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
            }
        });
        page.addJavascriptInterface(new Bridge(), "SakuraNative");
        if (Build.VERSION.SDK_INT >= 35) {
            page.setOnApplyWindowInsetsListener((view, insets) -> {
                android.graphics.Insets bars = insets.getInsets(WindowInsets.Type.systemBars());
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return insets;
            });
        } else {
            getWindow().setStatusBarColor(0xfffcf6ed);
            getWindow().setNavigationBarColor(0xfffcf6ed);
        }
        if (Build.VERSION.SDK_INT >= 26) {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        }
        setContentView(page);
        page.loadUrl(HOME + "#" + ReminderPolicy.arrival(getIntent().getAction()));
    }

    @Override public void onBackPressed() {
        if (page == null) {
            super.onBackPressed();
            return;
        }
        page.evaluateJavascript("typeof window.sakuraBack === 'function' && window.sakuraBack() === true",
            handled -> { if (!"true".equals(handled) && !isFinishing()) super.onBackPressed(); });
    }

    @Override protected void onResume() {
        super.onResume();
        Reminders.ensure(this);
        refresh();
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (page == null) return;
        String route = ReminderPolicy.arrival(intent.getAction());
        page.evaluateJavascript("location.hash = '" + route + "'; if (typeof window.sakuraRefresh === 'function') window.sakuraRefresh();", null);
    }

    @Override public void onRequestPermissionsResult(int request, String[] names, int[] results) {
        super.onRequestPermissionsResult(request, names, results);
        Reminders.ensure(this);
        refresh();
    }

    private void refresh() {
        if (page != null) page.evaluateJavascript("if (typeof window.sakuraRefresh === 'function') window.sakuraRefresh();", null);
    }

    public final class Bridge {
        @JavascriptInterface public String load() { return Reminders.state(MainActivity.this).toString(); }
        @JavascriptInterface public String letters() { return Reminders.letters(MainActivity.this); }
        @JavascriptInterface public boolean removeLetter(String id) { return Reminders.removeLetter(MainActivity.this, id); }
        @JavascriptInterface public long nextReminder() { return Reminders.next(MainActivity.this); }
        @JavascriptInterface public boolean notificationsEnabled() { return Reminders.enabled(MainActivity.this); }
        @JavascriptInterface public String reminderStatus() { return Reminders.status(MainActivity.this); }
        @JavascriptInterface public void save(String data) { Reminders.save(MainActivity.this, data); }
        @JavascriptInterface public String testReminder() { return Reminders.test(MainActivity.this); }

        private final java.util.concurrent.atomic.AtomicBoolean talking=new java.util.concurrent.atomic.AtomicBoolean();
        @JavascriptInterface public void talk(String ticket,String body) {
            if(ticket==null||!ticket.matches("[0-9]{1,18}")) return;
            if(!talking.compareAndSet(false,true)) { deliverTalk(ticket,null); return; }
            new Thread(()->{
                JSONObject result;
                try {result=DirectChat.chat(getApplicationContext(),body);}
                finally {talking.set(false);}
                deliverTalk(ticket,result);
            },"pianxin-chat").start();
        }
        private void deliverTalk(String ticket,JSONObject result) {
            String payload=result==null?"null":result.toString();
            runOnUiThread(()->{
                if(page!=null&&!isFinishing()&&!isDestroyed())
                    page.evaluateJavascript("window.pxChatResult&&window.pxChatResult("+JSONObject.quote(ticket)+","+payload+")",null);
            });
        }

        @JavascriptInterface public String directConfig() { return DirectChat.config(MainActivity.this).toString(); }
        @JavascriptInterface public String saveDirect(String mode,String endpoint,String model,String secret) {
            return DirectChat.save(MainActivity.this,mode,endpoint,model,secret);
        }
        @JavascriptInterface public String connection() {
            JSONObject result = new JSONObject();
            Reminders.put(result, "url", Reminders.store(MainActivity.this).getString("url", ""));
            return result.toString();
        }

        @JavascriptInterface public String setConnection(String url, String access) {
            return Reminders.connection(MainActivity.this, url, access);
        }

        @JavascriptInterface public void requestNotifications() {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                    if (!Reminders.store(MainActivity.this).getBoolean("permissionAsked", false) || shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS)) {
                        Reminders.store(MainActivity.this).edit().putBoolean("permissionAsked", true).apply();
                        requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 10);
                        return;
                    }
                }
                Intent settings = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
                settings.putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName());
                try { startActivity(settings); }
                catch (android.content.ActivityNotFoundException | SecurityException unavailable) {
                    android.widget.Toast.makeText(MainActivity.this, "请在系统设置中允许偏心一下发送通知。", android.widget.Toast.LENGTH_LONG).show();
                }
            });
        }
    }
}
