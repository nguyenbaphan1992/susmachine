# HSE RGM - Quản lý Thiết bị Nghiêm ngặt (RG1)

Dự án ứng dụng web quản lý thiết bị sử dụng React, Vite, Tailwind CSS v4, và Supabase (Auth & Database). TOÀN BỘ GIAO DIỆN HIỂN THỊ 100% TIẾNG VIỆT.

## Tính năng
- Đăng nhập bảo mật qua Supabase Auth (Email/Password)
- Phân quyền Protected Route: Bắt buộc đăng nhập để xem thông tin (ngoại trừ trang /dang-nhap)
- Giao diện Admin chuyên nghiệp (Sidebar, Topbar, đáp ứng Responsive cho Mobile/Desktop)
- Các trang chính:
  - `/tong-quan`: Trang bảng điều khiển
  - `/thiet-bi`: Quản lý danh sách thiết bị
  - `/qua-han`: Theo dõi thiết bị đến/quá hạn kiểm định
  - `/nhap-du-lieu`: Nhập file Excel/CSV thiết bị hàng loạt

## Cấu trúc thư mục

```
src/
├── components/      # Các component dùng chung (Layout, ProtectedRoute...)
├── contexts/        # React Contexts (AuthProvider...)
├── lib/             # Cấu hình thư viện (supabase.ts...)
├── pages/           # Các trang giao diện (Login, Dashboard...)
├── App.tsx          # Cấu hình Router và Providers chính
└── index.css        # File CSS entry point của Tailwind v4
```

## Hướng dẫn cài đặt và chạy nội bộ (Local Environment)

### Yêu cầu
- Node.js bản mới nhất (khuyến nghị >= 18)

### Các bước cài đặt
1. **Cài đặt thư viện:**
   Mở terminal tại thư mục gốc và chạy:
   ```bash
   npm install
   ```

2. **Cấu hình môi trường (.env):**
   Trong thư mục gốc, sao chép file `.env` hoặc tạo mới file `.env` và điền cấu hình Supabase đã tạo của bạn:
   ```bash
   VITE_SUPABASE_URL=https://[PROJECT-ID].supabase.co
   VITE_SUPABASE_ANON_KEY=[YOUR-ANON-KEY]
   ```
   > Lưu ý: URL và Key sẽ được cấp sau khi bạn tạo project trên Supabase.

3. **Chạy server phát triển (Development mode):**
   ```bash
   npm run dev
   ```
   Mở trình duyệt truy cập vào đường dẫn: `http://localhost:5173`

4. **Biên dịch để triển khai (Production Build):**
   ```bash
   npm run build
   ```

---
*Môi trường phát triển đã được tối ưu để mang lại trải nghiệm clean code và thiết kế hiện đại với Tailwind UI.*
