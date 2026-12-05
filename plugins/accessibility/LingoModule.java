package com.lingomanhinh.accessibility;
import android.content.Intent;
import android.app.Activity;
import android.os.Build;
import android.media.projection.MediaProjectionManager;
import android.content.Context;
import android.provider.Settings;
import com.facebook.react.bridge.*;
import com.google.mlkit.common.model.DownloadConditions;
import com.google.mlkit.common.model.RemoteModelManager;
import com.google.mlkit.nl.translate.*;
import android.net.Uri;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;
import com.google.mlkit.vision.text.chinese.ChineseTextRecognizerOptions;
import com.google.mlkit.vision.text.devanagari.DevanagariTextRecognizerOptions;
import com.google.mlkit.vision.text.japanese.JapaneseTextRecognizerOptions;
import com.google.mlkit.vision.text.korean.KoreanTextRecognizerOptions;

public class LingoModule extends ReactContextBaseJavaModule {
  private static final int REQUEST_CAPTURE = 7312;
  private Promise capturePromise;
  private String pendingSource, pendingTarget, pendingScript;
  LingoModule(ReactApplicationContext context) {
    super(context);
    context.addActivityEventListener(new BaseActivityEventListener() {
      @Override public void onActivityResult(Activity activity, int requestCode, int resultCode, Intent data) {
        if (requestCode != REQUEST_CAPTURE || capturePromise == null) return;
        Promise pending = capturePromise; capturePromise = null;
        if (resultCode != Activity.RESULT_OK || data == null) { pending.reject("CANCELLED", "Bạn chưa cho phép chia sẻ màn hình."); return; }
        try {
          Intent service = new Intent(context, ScreenProjectionService.class).setAction(ScreenProjectionService.START).putExtra("resultCode", resultCode).putExtra("data", data).putExtra("source", pendingSource).putExtra("target", pendingTarget).putExtra("script", pendingScript);
          if (Build.VERSION.SDK_INT >= 26) context.startForegroundService(service); else context.startService(service);
          pending.resolve(null);
        } catch (Exception e) { pending.reject("CAPTURE", e); }
      }
    });
  }
  @Override public String getName() { return "LingoAccessibility"; }
  private Translator client(String source, String target) {
    String s = TranslateLanguage.fromLanguageTag(source), t = TranslateLanguage.fromLanguageTag(target);
    if (s == null || t == null) throw new IllegalArgumentException("Ngôn ngữ không được ML Kit hỗ trợ.");
    return Translation.getClient(new TranslatorOptions.Builder().setSourceLanguage(s).setTargetLanguage(t).build());
  }
  @ReactMethod public void configure(String source, String target, Promise promise) {
    if (TranslateLanguage.fromLanguageTag(source) == null || TranslateLanguage.fromLanguageTag(target) == null) { promise.reject("LANGUAGE", "Ngôn ngữ không được hỗ trợ."); return; }
    getReactApplicationContext().getSharedPreferences("lingo", 0).edit().clear().putString("source", source).putString("target", target).apply();
    promise.resolve(null);
  }
  @ReactMethod public void download(String source, String target, Promise promise) {
    try {
      Translator translator = client(source, target);
      translator.downloadModelIfNeeded(new DownloadConditions.Builder().requireWifi().build())
        .addOnSuccessListener(v -> { translator.close(); promise.resolve(null); })
        .addOnFailureListener(e -> { translator.close(); promise.reject("DOWNLOAD", e); });
    } catch (Exception e) { promise.reject("LANGUAGE", e); }
  }
  @ReactMethod public void translate(String text, String source, String target, Promise promise) {
    try {
      Translator translator = client(source, target);
      translator.translate(text).addOnSuccessListener(result -> { translator.close(); promise.resolve(result); })
        .addOnFailureListener(e -> { translator.close(); promise.reject("TRANSLATE", e); });
    } catch (Exception e) { promise.reject("TRANSLATE", e); }
  }
  @ReactMethod public void recognizeImage(String uri, String script, Promise promise) {
    TextRecognizer recognizer = null;
    try {
      Uri imageUri = Uri.parse(uri);
      if (!"file".equals(imageUri.getScheme()) && !"content".equals(imageUri.getScheme())) throw new IllegalArgumentException("Chỉ hỗ trợ ảnh trên thiết bị.");
      switch (script) {
        case "latin": recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS); break;
        case "chinese": recognizer = TextRecognition.getClient(new ChineseTextRecognizerOptions.Builder().build()); break;
        case "japanese": recognizer = TextRecognition.getClient(new JapaneseTextRecognizerOptions.Builder().build()); break;
        case "korean": recognizer = TextRecognition.getClient(new KoreanTextRecognizerOptions.Builder().build()); break;
        case "devanagari": recognizer = TextRecognition.getClient(new DevanagariTextRecognizerOptions.Builder().build()); break;
        default: throw new IllegalArgumentException("Chữ viết của ngôn ngữ này chưa được hỗ trợ nhận dạng trong ảnh.");
      }
      InputImage image = InputImage.fromFilePath(getReactApplicationContext(), imageUri);
      final TextRecognizer client = recognizer;
      client.process(image).addOnSuccessListener(text -> { client.close(); promise.resolve(text.getText()); })
        .addOnFailureListener(error -> { client.close(); promise.reject("OCR", error); });
    } catch (Exception e) { if (recognizer != null) recognizer.close(); promise.reject("OCR", e); }
  }
  @ReactMethod public void downloaded(Promise promise) {
    RemoteModelManager.getInstance().getDownloadedModels(TranslateRemoteModel.class)
      .addOnSuccessListener(models -> { WritableArray result = Arguments.createArray(); result.pushString("en"); for (TranslateRemoteModel model : models) if (!model.getLanguage().equals("en")) result.pushString(model.getLanguage()); promise.resolve(result); })
      .addOnFailureListener(e -> promise.reject("MODELS", e));
  }
  @ReactMethod public void deleteModel(String language, Promise promise) {
    try {
      String code = TranslateLanguage.fromLanguageTag(language);
      if (code == null || code.equals("en")) throw new IllegalArgumentException("Không thể xóa ngôn ngữ này.");
      RemoteModelManager.getInstance().deleteDownloadedModel(new TranslateRemoteModel.Builder(code).build()).addOnSuccessListener(v -> promise.resolve(null)).addOnFailureListener(e -> promise.reject("DELETE", e));
    } catch (Exception e) { promise.reject("DELETE", e); }
  }
  @ReactMethod public void openOverlaySettings(Promise promise) {
    try { Intent i = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getReactApplicationContext().getPackageName())); i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); getReactApplicationContext().startActivity(i); promise.resolve(null); }
    catch (Exception e) { promise.reject("OVERLAY", e); }
  }
  @ReactMethod public void startScreen(String source, String target, String script, Promise promise) {
    try {
      if (Build.VERSION.SDK_INT < 26) throw new IllegalStateException("Tính năng cần Android 8 trở lên.");
      if (!Settings.canDrawOverlays(getReactApplicationContext())) throw new IllegalStateException("Hãy cấp quyền hiển thị trên ứng dụng khác trước.");
      if (capturePromise != null) throw new IllegalStateException("Đang chờ cấp quyền chia sẻ màn hình.");
      Activity activity = getCurrentActivity();
      if (activity == null) throw new IllegalStateException("Không tìm thấy màn hình ứng dụng.");
      MediaProjectionManager manager = (MediaProjectionManager) getReactApplicationContext().getSystemService(Context.MEDIA_PROJECTION_SERVICE);
      pendingSource = source; pendingTarget = target; pendingScript = script; capturePromise = promise;
      activity.startActivityForResult(manager.createScreenCaptureIntent(), REQUEST_CAPTURE);
    } catch (Exception e) { capturePromise = null; promise.reject("CAPTURE", e); }
  }
  @ReactMethod public void stopScreen(Promise promise) {
    getReactApplicationContext().stopService(new Intent(getReactApplicationContext(), ScreenProjectionService.class)); promise.resolve(null);
  }
  @ReactMethod public void openSettings(Promise promise) {
    try { Intent intent = new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS); intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); getReactApplicationContext().startActivity(intent); promise.resolve(null); }
    catch (Exception e) { promise.reject("SETTINGS", e); }
  }
}
