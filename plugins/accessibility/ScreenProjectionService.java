package com.lingomanhinh.accessibility;

import android.app.*;
import android.content.*;
import android.graphics.Bitmap;
import android.graphics.PixelFormat;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.media.Image;
import android.media.ImageReader;
import android.media.projection.MediaProjection;
import android.media.projection.MediaProjectionManager;
import android.os.*;
import android.util.DisplayMetrics;
import android.view.*;
import android.widget.*;
import com.google.mlkit.nl.translate.*;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.*;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;
import com.google.mlkit.vision.text.chinese.ChineseTextRecognizerOptions;
import com.google.mlkit.vision.text.japanese.JapaneseTextRecognizerOptions;
import com.google.mlkit.vision.text.korean.KoreanTextRecognizerOptions;
import com.google.mlkit.vision.text.devanagari.DevanagariTextRecognizerOptions;

public class ScreenProjectionService extends Service {
  public static final String START = "lingo.projection.START", STOP = "lingo.projection.STOP";
  private final Handler handler = new Handler(Looper.getMainLooper());
  private MediaProjection projection;
  private VirtualDisplay display;
  private ImageReader reader;
  private WindowManager windows;
  private View overlay;
  private TextRecognizer recognizer;
  private Translator translator;
  private boolean active = false, busy = false;
  private final MediaProjection.Callback callback = new MediaProjection.Callback() {
    @Override public void onStop() { stopSelf(); }
    @Override public void onCapturedContentResize(int width, int height) {
      if (Build.VERSION.SDK_INT >= 34 && active && width > 0 && height > 0) resize(width, height);
    }
  };
  @Override public IBinder onBind(Intent intent) { return null; }
  @Override public int onStartCommand(Intent intent, int flags, int startId) {
    if (intent == null || STOP.equals(intent.getAction())) { stopSelf(); return START_NOT_STICKY; }
    if (active) { stopSelf(); return START_NOT_STICKY; }
    try {
      String channel = "lingo_screen";
      if (Build.VERSION.SDK_INT >= 26) ((NotificationManager)getSystemService(NOTIFICATION_SERVICE)).createNotificationChannel(new NotificationChannel(channel, "Dịch màn hình", NotificationManager.IMPORTANCE_LOW));
      Intent stop = new Intent(this, ScreenProjectionService.class).setAction(STOP);
      PendingIntent pending = PendingIntent.getService(this, 0, stop, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
      Notification notification = new Notification.Builder(this, channel).setContentTitle("Lingo đang chia sẻ màn hình").setContentText("Chạm Dừng để kết thúc phiên dịch").setSmallIcon(android.R.drawable.ic_menu_view).setOngoing(true).addAction(new Notification.Action.Builder(null, "Dừng", pending).build()).build();
      startForeground(7341, notification);
      Intent data = intent.getParcelableExtra("data");
      MediaProjectionManager manager = (MediaProjectionManager)getSystemService(MEDIA_PROJECTION_SERVICE);
      projection = manager.getMediaProjection(intent.getIntExtra("resultCode", Activity.RESULT_CANCELED), data);
      if (projection == null) throw new IllegalStateException("Không nhận được quyền chia sẻ màn hình");
      String script = intent.getStringExtra("script");
      if ("chinese".equals(script)) recognizer = TextRecognition.getClient(new ChineseTextRecognizerOptions.Builder().build());
      else if ("japanese".equals(script)) recognizer = TextRecognition.getClient(new JapaneseTextRecognizerOptions.Builder().build());
      else if ("korean".equals(script)) recognizer = TextRecognition.getClient(new KoreanTextRecognizerOptions.Builder().build());
      else if ("devanagari".equals(script)) recognizer = TextRecognition.getClient(new DevanagariTextRecognizerOptions.Builder().build());
      else if ("latin".equals(script)) recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
      else throw new IllegalArgumentException("Chữ viết chưa hỗ trợ");
      translator = Translation.getClient(new TranslatorOptions.Builder().setSourceLanguage(intent.getStringExtra("source")).setTargetLanguage(intent.getStringExtra("target")).build());
      windows = (WindowManager)getSystemService(WINDOW_SERVICE);
      DisplayMetrics metrics = new DisplayMetrics(); windows.getDefaultDisplay().getRealMetrics(metrics);
      reader = ImageReader.newInstance(metrics.widthPixels, metrics.heightPixels, PixelFormat.RGBA_8888, 2);
      projection.registerCallback(callback, handler);
      display = projection.createVirtualDisplay("Lingo", metrics.widthPixels, metrics.heightPixels, metrics.densityDpi, DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR, reader.getSurface(), null, handler);
      active = true;
      show("Nhấn Dịch để đọc màn hình hiện tại.");
    } catch (Exception e) { Toast.makeText(this, "Không thể bắt đầu dịch màn hình: " + e.getMessage(), Toast.LENGTH_LONG).show(); stopSelf(); }
    return START_NOT_STICKY;
  }
  private void resize(int width, int height) {
    if (display == null || width > 10000 || height > 10000) return;
    try {
      ImageReader next = ImageReader.newInstance(width, height, PixelFormat.RGBA_8888, 2);
      DisplayMetrics metrics = getResources().getDisplayMetrics();
      display.resize(width, height, metrics.densityDpi); display.setSurface(next.getSurface());
      ImageReader old = reader; reader = next; if (old != null) old.close();
    } catch (Exception ignored) { }
  }
  private void show(String message) {
    if (!active) return;
    if (overlay != null) { try { windows.removeView(overlay); } catch (Exception ignored) {} overlay = null; }
    LinearLayout panel = new LinearLayout(this); panel.setOrientation(LinearLayout.VERTICAL); panel.setPadding(18, 12, 18, 12); panel.setBackgroundColor(0xfff7f7ff);
    TextView content = new TextView(this); content.setText(message); content.setTextColor(0xff24243b); content.setTextSize(14);
    ScrollView scroll = new ScrollView(this); scroll.addView(content); panel.addView(scroll, new LinearLayout.LayoutParams(-1, 0, 1));
    LinearLayout buttons = new LinearLayout(this); Button scan = new Button(this); scan.setText("Dịch màn hình"); scan.setOnClickListener(v -> scan()); buttons.addView(scan, new LinearLayout.LayoutParams(0, -2, 1)); Button close = new Button(this); close.setText("Dừng"); close.setOnClickListener(v -> stopSelf()); buttons.addView(close, new LinearLayout.LayoutParams(0, -2, 1)); panel.addView(buttons);
    WindowManager.LayoutParams params = new WindowManager.LayoutParams(-1, (int)(getResources().getDisplayMetrics().heightPixels * .28), WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY, WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_SECURE, PixelFormat.TRANSLUCENT); params.gravity = Gravity.BOTTOM;
    try { windows.addView(panel, params); overlay = panel; } catch (Exception e) { Toast.makeText(this, "Không hiển thị được bảng dịch", Toast.LENGTH_LONG).show(); stopSelf(); }
  }
  private void scan() {
    if (!active || busy || reader == null) return;
    busy = true;
    if (overlay != null) overlay.setVisibility(View.GONE);
    // Discard old frames, then wait for a frame without the translation overlay.
    try { Image stale = reader.acquireLatestImage(); if (stale != null) stale.close(); } catch (Exception ignored) {}
    handler.postDelayed(() -> {
      if (!active) return;
      Image frame = null;
      try {
        frame = reader.acquireLatestImage();
        if (frame == null) throw new IllegalStateException("Chưa có khung hình, hãy thử lại.");
        int w = frame.getWidth(), h = frame.getHeight(); Image.Plane plane = frame.getPlanes()[0];
        int pixel = plane.getPixelStride(), row = plane.getRowStride();
        Bitmap padded = Bitmap.createBitmap(w + (row - pixel * w) / pixel, h, Bitmap.Config.ARGB_8888);
        padded.copyPixelsFromBuffer(plane.getBuffer());
        Bitmap bitmap = Bitmap.createBitmap(padded, 0, 0, w, h); if (bitmap != padded) padded.recycle();
        frame.close(); frame = null;
        recognizer.process(InputImage.fromBitmap(bitmap, 0)).addOnSuccessListener(text -> {
          bitmap.recycle();
          if (!active) return;
          String value = text.getText().trim();
          if (value.isEmpty()) { busy = false; show("Không tìm thấy chữ. Một số màn hình được bảo vệ hoặc không hỗ trợ nhận dạng."); return; }
          if (value.length() > 5000) value = value.substring(0, 5000);
          translator.translate(value).addOnSuccessListener(result -> { if (active) { busy = false; show(result); } })
            .addOnFailureListener(error -> { if (active) { busy = false; show("Không dịch được. Hãy kiểm tra gói ngôn ngữ đã tải."); } });
        }).addOnFailureListener(error -> { bitmap.recycle(); if (active) { busy = false; show("Không nhận dạng được chữ: " + error.getMessage()); } });
      } catch (Exception e) { if (frame != null) frame.close(); busy = false; show("Không đọc được màn hình: " + e.getMessage()); }
    }, 500);
  }
  @Override public void onDestroy() {
    active = false; handler.removeCallbacksAndMessages(null);
    if (overlay != null && windows != null) { try { windows.removeView(overlay); } catch (Exception ignored) {} overlay = null; }
    if (display != null) display.release(); if (reader != null) reader.close();
    if (projection != null) { projection.unregisterCallback(callback); projection.stop(); }
    if (recognizer != null) recognizer.close(); if (translator != null) translator.close();
    super.onDestroy();
  }
}
