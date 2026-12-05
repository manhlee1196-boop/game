const { withAndroidManifest, withDangerousMod, withMainApplication, withAppBuildGradle } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

module.exports = function withScreenTranslate(config) {
  config = withAndroidManifest(config, config => {
    const manifest = config.modResults.manifest;
    manifest['uses-permission'] = manifest['uses-permission'] || [];
    if (!manifest['uses-permission'].some(p => p.$['android:name'] === 'android.permission.INTERNET')) manifest['uses-permission'].push({ $: { 'android:name': 'android.permission.INTERNET' } });
    for (const name of ['android.permission.SYSTEM_ALERT_WINDOW', 'android.permission.FOREGROUND_SERVICE', 'android.permission.FOREGROUND_SERVICE_MEDIA_PROJECTION']) {
      if (!manifest['uses-permission'].some(p => p.$['android:name'] === name)) manifest['uses-permission'].push({ $: { 'android:name': name } });
    }
    const app = manifest.application[0];
    app.service = (app.service || []).filter(s => s.$['android:name'] !== 'com.lingomanhinh.accessibility.ScreenProjectionService');
    app.service.push({ $: { 'android:name': 'com.lingomanhinh.accessibility.ScreenProjectionService', 'android:exported': 'false', 'android:foregroundServiceType': 'mediaProjection' } });
    app.service = (app.service || []).filter(s => s.$['android:name'] !== 'com.lingomanhinh.accessibility.TranslateService');
    app.service.push({ $: { 'android:name': 'com.lingomanhinh.accessibility.TranslateService', 'android:permission': 'android.permission.BIND_ACCESSIBILITY_SERVICE', 'android:exported': 'true', 'android:label': 'Lingo - dịch màn hình' }, 'intent-filter': [{ action: [{ $: { 'android:name': 'android.accessibilityservice.AccessibilityService' } }] }], 'meta-data': [{ $: { 'android:name': 'android.accessibilityservice', 'android:resource': '@xml/lingo_accessibility' } }] });
    return config;
  });
  config = withMainApplication(config, config => {
    let source = config.modResults.contents;
    if (!source.includes('LingoPackage()')) {
      const marker = 'PackageList(this).packages.apply {';
      if (!source.includes(marker)) throw new Error('Cannot register LingoPackage: MainApplication format changed');
      source = source.replace(marker, marker + '\n              add(com.lingomanhinh.accessibility.LingoPackage())');
    }
    config.modResults.contents = source;
    return config;
  });
  config = withAppBuildGradle(config, config => {
    if (!config.modResults.contents.includes('com.google.mlkit:translate:17.0.3')) {
      config.modResults.contents = config.modResults.contents.replace(/dependencies\s*\{/, "dependencies {\n    implementation 'com.google.mlkit:translate:17.0.3'");
    }
    const ocrDependencies = ['text-recognition', 'text-recognition-chinese', 'text-recognition-devanagari', 'text-recognition-japanese', 'text-recognition-korean'];
    for (const artifact of ocrDependencies) {
      const dependency = `com.google.mlkit:${artifact}:16.0.1`;
      if (!config.modResults.contents.includes(dependency)) {
        config.modResults.contents = config.modResults.contents.replace(/dependencies\s*\{/, `dependencies {\n    implementation '${dependency}'`);
      }
    }
    return config;
  });
  return withDangerousMod(config, ['android', async config => {
    const main = path.join(config.modRequest.platformProjectRoot, 'app/src/main');
    const java = path.join(main, 'java/com/lingomanhinh/accessibility');
    fs.mkdirSync(java, { recursive: true });
    for (const name of ['LingoPackage.java', 'LingoModule.java', 'TranslateService.java', 'ScreenProjectionService.java']) fs.copyFileSync(path.join(__dirname, 'accessibility', name), path.join(java, name));
    fs.mkdirSync(path.join(main, 'res/xml'), { recursive: true });
    fs.copyFileSync(path.join(__dirname, 'accessibility/lingo_accessibility.xml'), path.join(main, 'res/xml/lingo_accessibility.xml'));
    fs.mkdirSync(path.join(main, 'res/values'), { recursive: true });
    fs.writeFileSync(path.join(main, 'res/values/lingo_accessibility.xml'), '<resources><string name="lingo_accessibility_description">Đọc văn bản hiển thị khi bạn nhấn nút trợ năng để dịch trên thiết bị.</string></resources>');
    return config;
  }]);
};
