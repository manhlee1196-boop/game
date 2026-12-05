import * as ImagePicker from 'expo-image-picker';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, Modal, NativeModules, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

const languages = [
  ['vi','Tiếng Việt'],['en','Tiếng Anh'],['zh','Tiếng Trung'],['ja','Tiếng Nhật'],['ko','Tiếng Hàn'],['fr','Tiếng Pháp'],['de','Tiếng Đức'],['es','Tiếng Tây Ban Nha'],['th','Tiếng Thái'],['id','Tiếng Indonesia'],['ms','Tiếng Mã Lai'],['pt','Tiếng Bồ Đào Nha'],['it','Tiếng Ý'],['ru','Tiếng Nga'],['uk','Tiếng Ukraina'],['ar','Tiếng Ả Rập'],['hi','Tiếng Hindi'],['bn','Tiếng Bengal'],['tr','Tiếng Thổ Nhĩ Kỳ'],['nl','Tiếng Hà Lan'],['pl','Tiếng Ba Lan'],['sv','Tiếng Thụy Điển'],['da','Tiếng Đan Mạch'],['fi','Tiếng Phần Lan'],['cs','Tiếng Séc'],['el','Tiếng Hy Lạp'],['he','Tiếng Hebrew'],['fa','Tiếng Ba Tư'],['ur','Tiếng Urdu'],['ta','Tiếng Tamil'],['tl','Tiếng Tagalog'],['ro','Tiếng Romania'],['af','Afrikaans'],['be','Belarusian'],['bg','Bulgarian'],['ca','Catalan'],['cy','Welsh'],['eo','Esperanto'],['et','Estonian'],['ga','Irish'],['gl','Galician'],['gu','Gujarati'],['hr','Croatian'],['ht','Haitian'],['hu','Hungarian'],['is','Icelandic'],['ka','Georgian'],['kn','Kannada'],['lt','Lithuanian'],['lv','Latvian'],['mk','Macedonian'],['mr','Marathi'],['mt','Maltese'],['no','Norwegian'],['sk','Slovak'],['sl','Slovenian'],['sq','Albanian'],['sw','Swahili'],['te','Telugu'],
];
const latinLanguages = new Set('af ca cs cy da de en eo es et fi fr ga gl hr ht hu id is it lt lv ms mt nl no pl pt ro sk sl sq sv sw tl tr vi'.split(' '));
const scriptFor = (code: string) => code === 'zh' ? 'chinese' : code === 'ja' ? 'japanese' : code === 'ko' ? 'korean' : ['hi', 'mr'].includes(code) ? 'devanagari' : latinLanguages.has(code) ? 'latin' : null;
const native = Platform.OS === 'android' ? NativeModules.LingoAccessibility : null;
const label = (code: string) => languages.find(x => x[0] === code)?.[1] || code;

export default function Index() {
  const [source, setSource] = useState('en');
  const [target, setTarget] = useState('vi');
  const [picker, setPicker] = useState<'source'|'target'|null>(null);
  const [manager, setManager] = useState(false);
  const [search, setSearch] = useState('');
  const [downloaded, setDownloaded] = useState<string[]>([]);
  const [input, setInput] = useState('');
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [result, setResult] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const available = !!native;
  const refresh = useCallback(async () => { if (native) { try { setDownloaded(await native.downloaded()); } catch { setMessage('Không thể đọc danh sách gói đã tải.'); } } }, []);
  useEffect(() => { refresh(); }, [refresh]);
  const run = async (fn: () => Promise<void>) => {
    setMessage('');
    if (!available) { setMessage('Cần bản cài Android riêng; chức năng offline không chạy trên web hoặc Expo Go.'); return; }
    setBusy(true);
    try { await fn(); } catch (e) { setMessage(e instanceof Error ? e.message : 'Thao tác thất bại. Vui lòng thử lại.'); }
    finally { setBusy(false); }
  };
  const ready = downloaded.includes(source) && downloaded.includes(target);
  const download = () => run(async () => { await native.download(source, target); await refresh(); setMessage('Đã tải các gói cần thiết. Bạn có thể dịch không cần mạng.'); });
  const translate = () => run(async () => {
    if (!input.trim()) throw new Error('Hãy nhập nội dung cần dịch.');
    if (!ready) throw new Error('Hãy tải gói cho cả hai ngôn ngữ trước khi dịch.');
    setResult(await native.translate(input.trim(), source, target));
  });
  const pickImage = (camera: boolean) => run(async () => {
    const script = scriptFor(source);
    if (!script) throw new Error('Chưa hỗ trợ nhận dạng chữ trong ảnh cho ngôn ngữ nguồn này. Hỗ trợ chữ Latin, Trung, Nhật, Hàn và Devanagari.');
    if (camera) {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) throw new Error('Cần cấp quyền máy ảnh để chụp ảnh.');
    }
    const picked = camera
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    if (picked.canceled) return;
    setImageUri(picked.assets[0].uri); setInput(''); setResult('');
    const text: string = await native.recognizeImage(picked.assets[0].uri, script);
    if (!text.trim()) throw new Error('Không tìm thấy chữ trong ảnh. Hãy thử ảnh rõ hơn hoặc kiểm tra ngôn ngữ nguồn.');
    setInput(text);
    if (!ready) { setMessage('Đã nhận dạng chữ. Hãy tải gói ngôn ngữ rồi nhấn Dịch văn bản.'); return; }
    try { setResult(await native.translate(text, source, target)); setMessage('Đã nhận dạng và dịch ảnh. Bạn có thể sửa chữ rồi dịch lại.'); }
    catch (e) { throw new Error('Đã nhận dạng chữ nhưng chưa dịch được. Hãy kiểm tra gói ngôn ngữ rồi nhấn Dịch văn bản.'); }
  });
  const startScreen = () => run(async () => {
    if (!ready) throw new Error('Hãy tải gói cho cả hai ngôn ngữ trước.');
    const script = scriptFor(source);
    if (!script) throw new Error('Chưa hỗ trợ OCR màn hình cho ngôn ngữ nguồn này.');
    await native.startScreen(source, target, script);
    setMessage('Đã yêu cầu bắt đầu. Chuyển sang ứng dụng cần dịch và nhấn Dịch màn hình trên bảng nổi.');
  });
  const overlaySettings = () => run(async () => { await native.openOverlaySettings(); setMessage('Hãy cấp quyền hiển thị trên ứng dụng khác, rồi quay lại để bắt đầu.'); });
  const stopScreen = () => run(async () => { await native.stopScreen(); setMessage('Đã dừng phiên chia sẻ màn hình.'); });
  const setup = () => run(async () => {
    if (typeof Platform.Version === 'number' && Platform.Version < 26) throw new Error('Phím trợ năng cần Android 8.0 trở lên.');
    if (!ready) throw new Error('Hãy tải gói cho cả hai ngôn ngữ trước.');
    await native.configure(source, target); await native.openSettings();
  });
  return <SafeAreaView style={s.safe}><ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
    <View style={s.header}><View style={s.brandIcon}><Ionicons name="language" size={23} color="white" /></View><View style={s.flex}><Text style={s.brand}>Lingo màn hình</Text><Text style={s.brandSub}>DỊCH NGOẠI TUYẾN</Text></View><Pressable onPress={() => { setManager(true); refresh(); }} style={s.iconButton} accessibilityLabel="Quản lý gói ngôn ngữ"><Ionicons name="settings-outline" size={22} color="#343755" /></Pressable></View>
    <View style={s.hero}><Text style={s.eyebrow}>✦  NGÔN NGỮ KHÔNG GIỚI HẠN KẾT NỐI</Text><Text style={s.title}>Dịch mọi lúc,{ '\n' }<Text style={s.accent}>ngay trên máy.</Text></Text><Text style={s.subtitle}>Tải gói ngôn ngữ một lần, sau đó dịch ngay cả khi không có internet.</Text><Ionicons style={s.heroArt} name="globe-outline" size={80} color="#d3d2ff" /></View>
    <View style={s.heading}><Text style={s.headingTitle}>Chọn ngôn ngữ</Text><Text style={s.headingSub}>Chọn ngôn ngữ nguồn và ngôn ngữ đích</Text></View>
    <View style={s.languageCard}><Pressable style={s.flex} disabled={busy} onPress={() => setPicker('source')}><Text style={s.smallLabel}>NGÔN NGỮ NGUỒN</Text><Text style={s.choice}>{label(source)}  ⌄</Text></Pressable><Pressable accessibilityLabel="Đổi chiều ngôn ngữ" disabled={busy} onPress={() => { setSource(target); setTarget(source); setResult(''); }} style={s.swap}><Ionicons name="swap-horizontal" size={20} color="#5755df" /></Pressable><Pressable style={s.flex} disabled={busy} onPress={() => setPicker('target')}><Text style={s.smallLabel}>DỊCH SANG</Text><Text style={s.choice}>{label(target)}  ⌄</Text></Pressable></View>
    <View style={s.downloadCard}><View style={s.row}><Ionicons name={ready ? 'checkmark-circle' : 'cloud-download-outline'} size={22} color="#5957dd" /><Text style={s.cardTitle}>{ready ? 'Sẵn sàng dịch offline' : 'Chuẩn bị gói ngôn ngữ'}</Text></View><Text style={s.body}>Tải gói cho cả hai ngôn ngữ qua Wi-Fi. Mỗi gói khoảng 30 MB; cần internet khi tải lần đầu.</Text><Pressable style={s.primary} onPress={download} disabled={busy}><Text style={s.primaryText}>{busy ? 'Đang xử lý…' : 'Tải gói cho cặp ngôn ngữ'}</Text></Pressable><Pressable onPress={() => { setManager(true); refresh(); }}><Text style={s.link}>Quản lý các gói đã tải →</Text></Pressable></View>
    <View style={s.heading}><Text style={s.headingTitle}>Dịch hình ảnh</Text><Text style={s.headingSub}>Chọn ảnh hoặc chụp ảnh để nhận dạng và dịch offline</Text></View><View style={s.card}><Text style={s.body}>Chọn đúng ngôn ngữ nguồn trước khi nhận dạng. Hỗ trợ chữ Latin, Trung, Nhật, Hàn và Devanagari; không phải mọi ngôn ngữ dịch đều hỗ trợ OCR.</Text>{imageUri && <Image source={{ uri: imageUri }} style={s.imagePreview} resizeMode="contain" />}<View style={s.imageActions}><Pressable onPress={() => pickImage(false)} disabled={busy} style={[s.primary, s.flex]}><Text style={s.primaryText}>Chọn ảnh</Text></Pressable><Pressable onPress={() => pickImage(true)} disabled={busy} style={[s.primary, s.flex]}><Text style={s.primaryText}>Chụp ảnh</Text></Pressable></View><Text style={s.body}>Chữ nhận dạng và bản dịch xuất hiện bên dưới để bạn kiểm tra, chỉnh sửa. Ảnh được xử lý trên thiết bị.</Text></View>
    <View style={s.heading}><Text style={s.headingTitle}>Dịch văn bản</Text><Text style={s.headingSub}>Chọn đúng ngôn ngữ nguồn để có kết quả tốt hơn</Text></View><View style={s.card}><TextInput multiline editable={!busy} value={input} onChangeText={setInput} placeholder="Nhập hoặc dán văn bản cần dịch..." placeholderTextColor="#a6a8b9" style={s.input} textAlignVertical="top" /><View style={s.inputFooter}><Text style={s.muted}>{input.length} ký tự</Text><Pressable style={s.primarySmall} onPress={translate} disabled={busy}>{busy ? <ActivityIndicator color="white" /> : <Text style={s.primaryText}>Dịch văn bản  →</Text>}</Pressable></View>{!!result && <View style={s.result}><Text style={s.smallLabel}>BẢN DỊCH · {label(target).toUpperCase()}</Text><Text selectable style={s.resultText}>{result}</Text></View>}</View>
    <View style={s.heading}><Text style={s.headingTitle}>Dịch trực tiếp màn hình</Text><Text style={s.headingSub}>Đọc chữ từ luồng màn hình, không lưu ảnh</Text></View><View style={s.card}><Text style={s.body}>Tải gói ngôn ngữ, cấp quyền hiển thị nổi rồi bắt đầu chia sẻ màn hình. Mỗi khi nhấn “Dịch màn hình” trên bảng nổi, ứng dụng nhận dạng khung hình hiện tại và dịch trên thiết bị. Phiên chia sẻ tiếp tục cho đến khi bạn nhấn Dừng.</Text><Text style={s.body}>Hỗ trợ chữ Latin, Trung, Nhật, Hàn và Devanagari. Không nhận dạng được màn hình bảo vệ. Nội dung nhạy cảm có thể xuất hiện trong khung hình; chỉ bật khi bạn đồng ý.</Text><Pressable onPress={overlaySettings} disabled={busy} style={s.primary}><Text style={s.primaryText}>1. Cấp quyền hiển thị nổi</Text></Pressable><Pressable onPress={startScreen} disabled={busy} style={s.primary}><Text style={s.primaryText}>2. Bắt đầu chia sẻ màn hình</Text></Pressable><Pressable onPress={stopScreen} disabled={busy}><Text style={s.link}>Dừng phiên chia sẻ</Text></Pressable><Text style={s.body}>Android sẽ hỏi quyền chia sẻ cho mỗi phiên và hiển thị thông báo khi đang hoạt động. Chọn toàn màn hình nếu muốn chuyển giữa ứng dụng. Đóng bảng hoặc thông báo để dừng.</Text></View>
    <View style={s.heading}><Text style={s.headingTitle}>Dịch bằng trợ năng</Text><Text style={s.headingSub}>Sử dụng phím trợ năng Android</Text></View><View style={s.card}><View style={s.row}><View style={s.iconTile}><Ionicons name="phone-portrait-outline" size={21} color="#5957dd" /></View><View style={s.flex}><Text style={s.cardTitle}>Phím trợ năng dịch</Text><Text style={s.muted}>Không cần lưu ảnh chụp màn hình</Text></View></View><Text style={s.body}>Nhấn phím trợ năng để dịch chữ do ứng dụng đang mở cung cấp. Không đọc được chữ trong ảnh, video hoặc một số ứng dụng.</Text><Pressable onPress={setup} disabled={busy} style={s.primary}><Text style={s.primaryText}>Cấu hình & bật phím trợ năng</Text></Pressable><Text style={s.body}>Sau khi bật dịch vụ Lingo trong Trợ năng, chọn lối tắt của hệ thống. Cấu hình lại sau mỗi lần đổi ngôn ngữ.</Text></View>
    {!!message && <Text accessibilityRole="alert" style={s.message}>{message}</Text>}<View style={s.privacy}><Ionicons name="shield-checkmark-outline" size={18} color="#6e7194" /><Text style={s.privacyText}>Bản dịch được xử lý trên thiết bị. Chỉ tải mô hình cần internet. Hãy tránh dùng trợ năng trên màn hình chứa thông tin nhạy cảm.</Text></View><Text style={s.footer}>DỊCH NGOẠI TUYẾN · HỖ TRỢ BỞI GOOGLE ML KIT</Text>
  </ScrollView>
  <Modal visible={!!picker} animationType="slide" onRequestClose={() => setPicker(null)}><SafeAreaView style={s.modal}><View style={s.modalHead}><Text style={s.modalTitle}>Chọn ngôn ngữ</Text><Pressable accessibilityLabel="Đóng" onPress={() => {setPicker(null);setSearch('');}}><Ionicons name="close" size={26} color="#272946" /></Pressable></View><TextInput style={s.field} placeholder="Tìm ngôn ngữ hoặc mã" value={search} onChangeText={setSearch} /><ScrollView keyboardShouldPersistTaps="handled">{languages.filter(l => l.join(' ').toLowerCase().includes(search.toLowerCase())).map(([code,name]) => <Pressable key={code} style={s.option} onPress={() => { if (picker === 'source') setSource(code); else setTarget(code); setResult(''); setPicker(null); setSearch(''); }}><Text style={s.optionText}>{name}</Text><Text style={s.muted}>{downloaded.includes(code) ? 'Đã tải · ' : ''}{code}</Text></Pressable>)}</ScrollView></SafeAreaView></Modal>
  <Modal visible={manager} animationType="slide" onRequestClose={() => setManager(false)}><SafeAreaView style={s.modal}><View style={s.modalHead}><Text style={s.modalTitle}>Gói ngôn ngữ</Text><Pressable accessibilityLabel="Đóng" onPress={() => setManager(false)}><Ionicons name="close" size={26} color="#272946" /></Pressable></View><Text style={s.body}>Các mô hình đã tải trên thiết bị. Xóa gói để giải phóng bộ nhớ; bạn cần tải lại để dùng offline.</Text><ScrollView>{downloaded.length === 0 ? <Text style={s.muted}>{available ? 'Chưa có gói nào được tải.' : 'Chỉ khả dụng trong bản cài Android riêng.'}</Text> : downloaded.map(code => <View key={code} style={s.option}><Text style={s.optionText}>{label(code)} ({code})</Text>{code === 'en' ? <Text style={s.muted}>Tích hợp sẵn</Text> : <Pressable disabled={busy} onPress={() => run(async () => { await native.deleteModel(code); await refresh(); setMessage('Đã xóa gói ' + label(code)); })}><Text style={s.delete}>Xóa</Text></Pressable>}</View>)}</ScrollView>{!!message && <Text style={s.message}>{message}</Text>}</SafeAreaView></Modal>
  </SafeAreaView>;
}
const s = StyleSheet.create({
 safe:{flex:1,backgroundColor:'#f7f8fc'},page:{paddingHorizontal:20,paddingBottom:35,maxWidth:650,width:'100%',alignSelf:'center'},header:{flexDirection:'row',alignItems:'center',gap:10,paddingVertical:19},flex:{flex:1},brandIcon:{width:42,height:42,borderRadius:14,backgroundColor:'#5755df',alignItems:'center',justifyContent:'center'},brand:{fontSize:16,fontWeight:'800',color:'#22243d'},brandSub:{fontSize:9,letterSpacing:1.1,fontWeight:'700',color:'#a0a2b5',marginTop:3},iconButton:{width:42,height:42,borderRadius:14,backgroundColor:'white',alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:'#edecf4'},hero:{backgroundColor:'#eeedff',borderRadius:22,padding:22,overflow:'hidden',minHeight:190},eyebrow:{fontSize:10,fontWeight:'800',letterSpacing:.7,color:'#6867ca'},title:{fontSize:29,lineHeight:37,fontWeight:'800',color:'#242642',marginTop:13,letterSpacing:-.7},accent:{color:'#5957dd'},subtitle:{fontSize:13,lineHeight:20,color:'#777991',marginTop:8,maxWidth:250},heroArt:{position:'absolute',right:15,bottom:16},heading:{marginTop:27,marginBottom:12},headingTitle:{fontWeight:'800',fontSize:17,color:'#242642'},headingSub:{fontSize:12,color:'#999bae',marginTop:4},languageCard:{backgroundColor:'white',borderRadius:18,borderWidth:1,borderColor:'#eeedf4',padding:17,flexDirection:'row',alignItems:'center',gap:10},smallLabel:{fontSize:10,fontWeight:'800',letterSpacing:.5,color:'#a2a3b5'},choice:{fontSize:14,fontWeight:'700',color:'#292b45',marginTop:9},swap:{width:34,height:34,borderRadius:12,backgroundColor:'#f2f1ff',alignItems:'center',justifyContent:'center'},downloadCard:{backgroundColor:'#f0efff',borderRadius:18,padding:17,marginTop:14},card:{backgroundColor:'white',borderRadius:18,padding:17,borderWidth:1,borderColor:'#eeedf4'},row:{flexDirection:'row',alignItems:'center',gap:10},cardTitle:{fontSize:15,fontWeight:'800',color:'#292b45'},body:{fontSize:12,lineHeight:19,color:'#7d8094',marginTop:12},primary:{marginTop:15,backgroundColor:'#5856df',borderRadius:12,padding:15,alignItems:'center'},primarySmall:{backgroundColor:'#5856df',borderRadius:12,padding:13,minWidth:135,alignItems:'center'},primaryText:{color:'white',fontWeight:'700',fontSize:13},link:{fontSize:12,fontWeight:'700',color:'#5957dd',marginTop:14,textAlign:'center'},iconTile:{width:40,height:40,borderRadius:13,alignItems:'center',justifyContent:'center',backgroundColor:'#eeedff'},input:{minHeight:95,fontSize:14,color:'#282a43',padding:0},inputFooter:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},muted:{color:'#999bae',fontSize:12,marginTop:4},result:{borderTopWidth:1,borderColor:'#eeeef4',paddingTop:16,marginTop:16},resultText:{fontSize:15,lineHeight:23,color:'#30324d',marginTop:10},message:{color:'#7052aa',fontSize:13,lineHeight:20,marginTop:12},privacy:{flexDirection:'row',gap:9,marginTop:22},privacyText:{flex:1,fontSize:11,lineHeight:17,color:'#898ba0'},footer:{textAlign:'center',fontSize:9,fontWeight:'700',letterSpacing:1,color:'#b5b6c5',marginTop:28},imagePreview:{width:'100%',height:180,backgroundColor:'#f5f5fa',borderRadius:12,marginTop:14},imageActions:{flexDirection:'row',gap:10},modal:{flex:1,backgroundColor:'#f9f9fd',padding:20},modalHead:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:22},modalTitle:{fontSize:22,fontWeight:'800',color:'#242642'},field:{backgroundColor:'white',borderWidth:1,borderColor:'#e7e7f0',borderRadius:12,padding:14,fontSize:14,color:'#292b45',marginBottom:12},option:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',paddingVertical:16,borderBottomWidth:1,borderBottomColor:'#ececf3'},optionText:{fontSize:15,color:'#30324d',fontWeight:'600'},delete:{fontSize:13,color:'#c3434c',fontWeight:'700'},
});
