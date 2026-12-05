package com.lingomanhinh.accessibility;

import android.accessibilityservice.AccessibilityService;
import android.accessibilityservice.AccessibilityButtonController;
import android.content.SharedPreferences;
import android.graphics.PixelFormat;
import android.os.Build;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import com.google.mlkit.nl.translate.TranslateLanguage;
import com.google.mlkit.nl.translate.Translation;
import com.google.mlkit.nl.translate.Translator;
import com.google.mlkit.nl.translate.TranslatorOptions;
import java.util.LinkedHashSet;

public class TranslateService extends AccessibilityService {
  private WindowManager windows;
  private View overlay;
  private boolean translating = false;
  private final AccessibilityButtonController.AccessibilityButtonCallback callback = new AccessibilityButtonController.AccessibilityButtonCallback() {
    @Override public void onClicked(AccessibilityButtonController controller) { translateScreen(); }
  };
  @Override protected void onServiceConnected() {
    super.onServiceConnected();
    windows = (WindowManager) getSystemService(WINDOW_SERVICE);
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) getAccessibilityButtonController().registerAccessibilityButtonCallback(callback);
  }
  @Override public void onAccessibilityEvent(AccessibilityEvent event) { /* No collection until the user presses the button. */ }
  @Override public void onInterrupt() { closeOverlay(); }
  @Override public void onDestroy() { if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) getAccessibilityButtonController().unregisterAccessibilityButtonCallback(callback); closeOverlay(); super.onDestroy(); }
  private void collect(AccessibilityNodeInfo node, LinkedHashSet<String> texts, int depth) {
    if (node == null || depth > 40 || texts.size() >= 100 || !node.isVisibleToUser() || node.isPassword()) return;
    // Do not transmit editable fields, which may contain private input.
    if (!node.isEditable()) {
      CharSequence text = node.getText();
      if (text != null && text.toString().trim().length() > 0) texts.add(text.toString().trim());
    }
    for (int i = 0; i < node.getChildCount() && texts.size() < 100; i++) {
      AccessibilityNodeInfo child = node.getChild(i);
      if (child != null) { collect(child, texts, depth + 1); child.recycle(); }
    }
  }
  private void translateScreen() {
    if (translating) return;
    closeOverlay();
    SharedPreferences pref = getSharedPreferences("lingo", 0);
    String source = pref.getString("source", ""), target = pref.getString("target", "");
    if (TranslateLanguage.fromLanguageTag(source) == null || TranslateLanguage.fromLanguageTag(target) == null) { show("Hãy chọn ngôn ngữ và bật trợ năng trong ứng dụng trước."); return; }
    AccessibilityNodeInfo root = getRootInActiveWindow();
    if (root == null) { show("Không thể đọc nội dung màn hình này."); return; }
    LinkedHashSet<String> texts = new LinkedHashSet<>(); collect(root, texts, 0); root.recycle();
    StringBuilder input = new StringBuilder();
    for (String text : texts) { if (input.length() + text.length() > 5000) break; if (input.length() > 0) input.append('\n'); input.append(text); }
    if (input.length() == 0) { show("Không tìm thấy văn bản trợ năng trên màn hình này."); return; }
    try {
      Translator translator = Translation.getClient(new TranslatorOptions.Builder().setSourceLanguage(source).setTargetLanguage(target).build());
      translating = true;
      show("Đang dịch nội dung màn hình…");
      translator.translate(input.toString()).addOnSuccessListener(result -> { translator.close(); translating = false; show(result); })
        .addOnFailureListener(error -> { translator.close(); translating = false; show("Không thể dịch. Hãy tải gói cho cả hai ngôn ngữ trong ứng dụng trước. " + error.getMessage()); });
    } catch (Exception e) { translating = false; show("Không thể dịch: " + e.getMessage()); }
  }
  private void closeOverlay() { if (overlay != null && windows != null) { try { windows.removeView(overlay); } catch (Exception ignored) {} overlay = null; } }
  private void show(String text) {
    closeOverlay();
    if (windows == null) return;
    LinearLayout panel = new LinearLayout(this); panel.setOrientation(LinearLayout.VERTICAL); panel.setPadding(24, 20, 24, 20); panel.setBackgroundColor(0xfff7f7ff);
    TextView title = new TextView(this); title.setText("Lingo · Bản dịch màn hình"); title.setTextColor(0xff343279); title.setTextSize(18); panel.addView(title);
    ScrollView scroll = new ScrollView(this); TextView content = new TextView(this); content.setText(text); content.setTextColor(0xff24243b); content.setTextSize(16); content.setPadding(0, 16, 0, 16); scroll.addView(content); panel.addView(scroll, new LinearLayout.LayoutParams(-1, 0, 1));
    Button close = new Button(this); close.setText("Đóng"); close.setOnClickListener(v -> closeOverlay()); panel.addView(close);
    WindowManager.LayoutParams params = new WindowManager.LayoutParams(-1, (int)(getResources().getDisplayMetrics().heightPixels * 0.5), WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY, WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE, PixelFormat.TRANSLUCENT); params.gravity = Gravity.BOTTOM;
    try { windows.addView(panel, params); overlay = panel; } catch (Exception ignored) { }
  }
}
