# Bánh Trôi Tàu Nhà Làm

Dự án quản lí cửa hàng Bánh Trôi Tàu Nhà Làm.

## Chạy thử

```powershell
npm install
npm start
```

Mở `http://localhost:3000`.

## Quản trị

Mở `http://localhost:3000/admin`. Khi chạy local, mật khẩu mặc định là `admin123`.

Để đổi mật khẩu khi chạy server:

```powershell
$env:ADMIN_PASSWORD="mat-khau-moi"; npm start
```

Trên Render, dùng `ADMIN_PASSWORD` được Render tạo trong Environment; không dùng mật khẩu mặc định local.

Dữ liệu local được lưu trong `data.json`. Trên production, ứng dụng dùng Supabase; lần khởi chạy đầu sẽ nhập cấu hình, sản phẩm và đơn trong `data.json` nếu các bảng Supabase còn trống.

## Đưa website lên Internet

Kiến trúc triển khai: **Vercel** phục vụ giao diện, **Render** chạy API Node.js và **Supabase** lưu dữ liệu bền vững. Cần có tài khoản ở cả ba nền tảng và một repository GitHub riêng tư. Dự án hiện chưa liên kết với các tài khoản đó, vì vậy URL công khai sẽ được tạo ở bước triển khai cuối cùng.

### 1. Tạo cơ sở dữ liệu Supabase

1. Tạo project mới tại Supabase.
2. Mở **SQL Editor**, chạy toàn bộ nội dung file `supabase/schema.sql`.
3. Vào **Project Settings → API** và lấy **Project URL** cùng **service_role key**. Đây là secret, chỉ nhập vào Render, tuyệt đối không đặt trong `public/config.js`, GitHub hoặc Vercel frontend.

### 2. Đưa source lên GitHub

Tạo repository **Private** rồi đưa source dự án lên đó. Không đưa thư mục `node_modules` hoặc file `.env` vào Git. `data.json` được dùng để nhập dữ liệu ban đầu vào Supabase nếu các bảng còn rỗng.

### 3. Tạo API trên Render

1. Trong Render chọn **New → Blueprint**, kết nối repository vừa tạo và triển khai file `render.yaml`.
2. Khi được hỏi, nhập `SUPABASE_URL` và `SUPABASE_SERVICE_ROLE_KEY` lấy từ bước 1. Render tạo `ADMIN_PASSWORD` riêng; lưu mật khẩu này ở nơi an toàn.
3. Sau khi deploy, sao chép URL service, ví dụ `https://banh-troi-tau-api.onrender.com`.

### 4. Kết nối giao diện Vercel tới API

Trong `public/config.js`, đặt `apiBase` bằng URL Render, không có dấu `/` ở cuối:

```js
window.APP_CONFIG = {
  apiBase: 'https://banh-troi-tau-api.onrender.com'
};
```

Commit và push thay đổi này lên GitHub.

### 5. Deploy giao diện trên Vercel

1. Trong Vercel chọn **Add New → Project**, import cùng repository.
2. Chọn framework **Other** nếu được hỏi. Output directory được cấu hình là `public` trong `vercel.json`.
3. Deploy và sao chép domain được cấp, ví dụ `https://banh-troi-tau.vercel.app`.
4. Quay lại Render → service → **Environment**, đặt `FRONTEND_URL` bằng domain Vercel, rồi redeploy API.

Website công khai ở domain Vercel; trang quản trị tại `/admin`. Đăng nhập bằng `ADMIN_PASSWORD` trong Render. Khi cần thêm domain riêng, thêm domain đó vào `FRONTEND_URL` (phân cách bằng dấu phẩy nếu có nhiều domain).

**Lưu ý:** Render free có thể đưa service vào trạng thái ngủ khi không có truy cập, nên lần mở đầu sau một thời gian có thể mất thêm thời gian tải. CORS chỉ cho phép domain được khai báo trong `FRONTEND_URL`.

## Đồng bộ Google Sheet

Tạo Google Sheet, mở **Extensions → Apps Script**, dán mã sau rồi triển khai dạng **Web app** với quyền truy cập `Anyone`:

```javascript
function doPost(e) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Đơn hàng')
    || SpreadsheetApp.getActiveSpreadsheet().insertSheet('Đơn hàng');
  const order = JSON.parse(e.postData.contents);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(['Mã đơn','Thời gian','Họ tên','Điện thoại','Địa chỉ','Giờ nhận','Ghi chú','Thanh toán','Sản phẩm','Tạm tính','Phí giao','Trạng thái','Chính sách giao']);
  }
  sheet.appendRow([
    order.id, order.createdAtText || order.createdAt, order.name, order.phone, order.address,
    order.time, order.note, order.payment, order.itemsText, order.subtotal,
    order.shippingFee || '', order.status, order.shippingPolicy
  ]);
  return ContentService.createTextOutput(JSON.stringify({ok:true}))
    .setMimeType(ContentService.MimeType.JSON);
}
```

Sao chép URL **/exec** sau khi triển khai và nhập tại phần **Cài đặt cửa hàng → Google Sheet Webhook**. Khi có đơn mới hoặc đổi trạng thái, dữ liệu sẽ được đẩy sang Sheet.

## Quy định ảnh và video

- **Banner:** JPG/JPEG, PNG hoặc WebP; khuyến nghị 1600×900 (16:9); tối đa 4 MB.
- **Ảnh sản phẩm:** JPG/JPEG, PNG hoặc WebP; khuyến nghị 800×800; tối đa 4 MB.
- **Ảnh câu chuyện:** JPG/JPEG, PNG hoặc WebP; khuyến nghị 1280×720 (16:9); tối đa 4 MB.
- **Mã QR:** JPG/JPEG, PNG hoặc WebP; khuyến nghị tối thiểu 600×600; tối đa 4 MB.
- **Video câu chuyện:** YouTube hoặc Vimeo là khuyến nghị. Có thể dùng link trực tiếp MP4/WebM có đuôi `.mp4` hoặc `.webm`; tỷ lệ khung hình khuyến nghị 16:9.
- Không hỗ trợ GIF làm ảnh banner/ảnh sản phẩm chính. Không tải trực tiếp file video lớn lên; dùng YouTube, Vimeo hoặc URL hosting video ổn định.
