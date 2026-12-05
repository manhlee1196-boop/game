# Lingo màn hình — dịch offline Android

Ứng dụng dùng Google ML Kit Translation trên thiết bị. Chọn ngôn ngữ nguồn và đích rồi bấm **Tải gói cho cặp ngôn ngữ** khi có Wi-Fi; cần internet lần đầu (mỗi mô hình khoảng 30 MB). Sau khi tải thành công có thể dịch văn bản offline. Quản lý và xóa gói trong biểu tượng cài đặt. Danh sách là các ngôn ngữ ML Kit hỗ trợ, không phải mọi ngôn ngữ; không tự nhận diện ngôn ngữ. Chất lượng dịch phụ thuộc mô hình. Xem https://developers.google.com/ml-kit/language/translation/android và các yêu cầu sử dụng/ghi nhận của Google ML Kit trước khi phát hành.

## Dịch từ ứng dụng khác

Sau khi tải hai gói, bấm **Cấu hình & bật phím trợ năng**. Trong cài đặt Android, bật dịch vụ **Lingo - dịch màn hình**, chọn lối tắt/nút trợ năng hệ thống, rồi nhấn phím đó ở màn hình cần dịch. Nhấn Đóng để đóng kết quả. Cấu hình lại sau khi đổi ngôn ngữ. Android 8 trở lên; tùy thiết bị thao tác bật lối tắt có thể khác nhau. Tắt dịch vụ trong cài đặt Android khi không dùng.

Dịch vụ chỉ đọc văn bản trợ năng hiển thị khi người dùng nhấn phím, bỏ qua ô nhập và mật khẩu. Nội dung được dịch trên thiết bị, không gửi đến máy chủ dịch. Tuy vậy các văn bản khác vẫn có thể nhạy cảm; tránh dùng trên màn hình riêng tư. Không thể đọc chữ trong hình ảnh/video/game hoặc ứng dụng không cung cấp cây trợ năng. Phím trợ năng không dùng luồng màn hình hoặc OCR; bản dịch hiển thị trong bảng, không đè đúng vị trí chữ gốc. Xem phần OCR luồng màn hình thử nghiệm bên dưới.

## Build và kiểm thử

Cần bản build Android riêng; không chạy offline trong Expo Go hoặc web. `npm install`, `npx expo prebuild --platform android`, rồi build bằng Android Studio/Gradle hoặc EAS (`npm run build:apk:eas`). SDK 57 cần Node 22.13 trở lên. Plugin tạo cấu hình native; không chỉnh trực tiếp thư mục android.

Chức năng native và tải mô hình chưa được build hoặc kiểm thử trên thiết bị thực trong môi trường này. Trước khi phát hành cần xác minh build, tải/xóa mô hình, dịch khi tắt mạng, phím trợ năng và quyền riêng tư trên các thiết bị Android. Gói ngôn ngữ không được đóng sẵn trong APK. Dự án quản lý kho cũ vẫn còn trong mã nguồn nhưng không còn là màn hình chính.

## Dịch ảnh offline

Chọn ngôn ngữ nguồn, tải gói dịch cho cặp ngôn ngữ, rồi chọn **Chọn ảnh** hoặc **Chụp ảnh**. Ứng dụng nhận dạng chữ trên thiết bị, đưa chữ vào ô văn bản và dịch; có thể sửa chữ và nhấn dịch lại. Ảnh không được gửi tới máy chủ dịch. Chụp ảnh cần cấp quyền máy ảnh. Hủy chọn ảnh không thay đổi văn bản hiện có.

Các mô hình OCR được đóng gói trong ứng dụng và nhận dạng chữ Latin (bao gồm tiếng Việt), Trung, Nhật, Hàn và Devanagari (Hindi, Marathi); những hệ chữ khác chưa được hỗ trợ OCR dù có thể dịch văn bản nhập tay. Kết quả tùy thuộc độ rõ, ánh sáng, ngôn ngữ nguồn và ảnh; bản dịch hiển thị dạng văn bản, không đè lên ảnh. Mục này xử lý ảnh được chọn/chụp; xem phần OCR luồng màn hình thử nghiệm bên dưới. Cần bản build Android mới, không chạy trong Expo Go hoặc web. Chức năng này chưa được build hoặc kiểm thử trên thiết bị thực.

## OCR từ luồng màn hình (thử nghiệm)

Bản Android riêng có thêm phiên chia sẻ màn hình dùng MediaProjection: tải gói dịch, chọn ngôn ngữ nguồn được OCR hỗ trợ, cấp quyền hiển thị trên ứng dụng khác, sau đó bấm bắt đầu và đồng ý hộp thoại của Android. Chuyển đến màn hình cần dịch và nhấn **Dịch màn hình** trên bảng nổi. Ứng dụng nhận một khung hình từ luồng đang chia sẻ, nhận dạng và dịch offline trên thiết bị, không ghi ảnh ra tệp; kết quả xuất hiện trong bảng riêng. Đây là thao tác theo yêu cầu mỗi lần nhấn, không tự động dịch liên tục hay phủ đè từng chữ. Nhấn **Dừng** ở bảng nổi, thông báo dịch vụ hoặc trong ứng dụng để dừng chia sẻ. Android 14 trở lên yêu cầu đồng ý lại cho mỗi phiên. Thông báo hệ thống cho biết phiên đang chạy.

Chỉ bật khi bạn đồng ý chia sẻ nội dung màn hình; tránh sử dụng với dữ liệu nhạy cảm. Màn hình bảo vệ có thể đen; ảnh động, chữ nhỏ, chữ viết chưa hỗ trợ và xoay/chia sẻ một ứng dụng có thể ảnh hưởng kết quả. Khung hình xử lý trong bộ nhớ. Tính năng này chưa được biên dịch hoặc kiểm thử trên thiết bị Android thực; cần xác minh quyền, dừng phiên, xoay màn hình, OCR và hoạt động trên Android 8–15 trước khi dùng hoặc phát hành.
