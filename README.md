# Smart Hospital - Hệ thống Quản lý Bệnh viện Thông minh

Dự án này bao gồm hệ thống ứng dụng web giúp quản lý hàng đợi, đặt lịch khám và hồ sơ bệnh nhân, chia làm 2 phân hệ chính.

| Ứng dụng           | Mô tả                                          | Live Demo (Vercel)                                            |
| :----------------- | :--------------------------------------------- | :------------------------------------------------------------ |
| **👨‍⚕️ Staff Web**   | Bảng điều khiển dành cho nhân viên y tế        | [Truy cập Staff Web](https://staff-web-tauorcin.vercel.app/)  |
| **📱 Patient App** | Ứng dụng lấy số và theo dõi dành cho bệnh nhân | [Truy cập Patient App](https://patient-app-orcin.vercel.app/) |

## 📂 Cấu trúc dự án

Dự án được tổ chức với thư mục `apps` chứa các ứng dụng độc lập:

```text
├── apps
│   ├── api          # Express API + Prisma kết nối PostgreSQL/Supabase
│   ├── patient-app  # Ứng dụng dành cho bệnh nhân
│   └── staff-web    # Ứng dụng dành cho nhân viên y tế
├── .gitignore
└── README.md
```

- **Patient App**: Đăng nhập, tra cứu bác sĩ, đặt/hủy lịch và theo dõi phiếu chờ.
- **Staff Web**: Nhân viên y tế xem hàng đợi, cập nhật trạng thái lượt khám và bác sĩ lưu ghi chú lâm sàng.

## 💻 Yêu cầu hệ thống

- **Node.js**: Phiên bản 18.x hoặc 20.x trở lên.
- **Trình quản lý gói**: Dự án hỗ trợ `npm` hoặc `pnpm`.

## 🚀 Hướng dẫn cài đặt và khởi chạy

Sau khi clone repository này về máy:

```bash
> git clone https://github.com/uyentrn/smart-hospital-queue.git

> cd ten-repo
```

Cài đặt và khởi chạy độc lập từng ứng dụng như sau:

### 1. Chạy Ứng dụng Bệnh nhân (Patient App)

Mở một terminal mới và di chuyển vào thư mục của app bệnh nhân:

```bash
cd apps/patient-app
```

Cài đặt các gói phụ thuộc (dependencies):

```bash
npm install
```

hoặc nếu bạn dùng pnpm:
`pnpm install`

Khởi chạy môi trường phát triển (Development Server):

```bash
npm run dev
```

hoặc:
`pnpm dev`

> Mặc định ứng dụng sẽ chạy trên `http://localhost:5173`. Mở trình duyệt với kích thước màn hình điện thoại (DevTools) để có trải nghiệm tốt nhất.

### 2. Chạy Ứng dụng Nhân viên (Staff Web)

Mở thêm một tab terminal mới và di chuyển vào thư mục của app nhân viên:

```bash
cd apps/staff-web
```

Cài đặt các gói phụ thuộc:

```bash
npm install
```

hoặc: `pnpm install`

Khởi chạy môi trường phát triển:

```bash
npm run dev
```

hoặc: `pnpm dev`

> Mặc định ứng dụng sẽ chạy trên `http://localhost:5174`.

## 🛠 Công nghệ sử dụng

- **Framework**: React 19 + TypeScript
- **Build Tool**: Vite 8
- **Styling**: Tailwind CSS v4
- **Icons**: Lucide React

## Phạm vi dữ liệu

Patient App và Staff Web dùng API để đăng nhập, đặt/hủy lịch, lấy số theo phòng khám/dịch vụ, theo dõi hàng đợi, lưu bệnh án, chỉ định và ghi nhận kết quả cận lâm sàng, quản lý tài khoản/vai trò, cấu hình phòng khám, báo cáo, audit, lịch ca nhân viên và liên kết người thân. Các luồng này cần schema Supabase đúng phiên bản và migration bên dưới.

Một số phần vẫn cần hệ thống nghiệp vụ riêng trước khi có thể vận hành thật: viện phí/thanh toán, chấm công và công suất phòng. Tùy chọn thông báo hiện được lưu nhưng chưa tự tạo push notification/đọc gọi số; OTP, kích hoạt và khôi phục mật khẩu cần cấu hình notification provider. Vị trí thực hiện dịch vụ cũng hiển thị chưa cấu hình nếu cơ sở dữ liệu chưa có trường tương ứng.

```
smart-hospital-queue
├─ apps
│  ├─ api
│  │  ├─ .dockerignore
│  │  ├─ Dockerfile
│  │  ├─ migrations
│  │  ├─ package-lock.json
│  │  ├─ package.json
│  │  ├─ prisma
│  │  │  └─ schema.prisma
│  │  └─ src
│  │     ├─ controllers
│  │     ├─ index.js
│  │     ├─ middlewares
│  │     │  └─ errorHandler.js
│  │     ├─ prisma.js
│  │     └─ routes
│  │        ├─ lookup.js
│  │        ├─ patients.js
│  │        ├─ queueEntries.js
│  │        ├─ queues.js
│  │        └─ registrations.js
│  ├─ patient-app
│  │  ├─ .figma
│  │  │  └─ make
│  │  │     ├─ analyze-routes
│  │  │     ├─ deploy
│  │  │     ├─ deploy-preview
│  │  │     ├─ dev
│  │  │     ├─ dev.json
│  │  │     ├─ format
│  │  │     ├─ install
│  │  │     ├─ langserver
│  │  │     └─ site.json
│  │  ├─ .mise.toml
│  │  ├─ AGENTS.md
│  │  ├─ index.html
│  │  ├─ package-lock.json
│  │  ├─ package.json
│  │  ├─ pnpm-lock.yaml
│  │  ├─ public
│  │  │  └─ favicon.svg
│  │  ├─ services
│  │  │  └─ api.js
│  │  ├─ src
│  │  │  ├─ App.tsx
│  │  │  ├─ data.ts
│  │  │  ├─ index.css
│  │  │  ├─ main.tsx
│  │  │  ├─ screens
│  │  │  │  ├─ AddRelativeSheet.tsx
│  │  │  │  ├─ Booking.tsx
│  │  │  │  ├─ History.tsx
│  │  │  │  ├─ HistoryDetail.tsx
│  │  │  │  ├─ Home.tsx
│  │  │  │  ├─ Login.tsx
│  │  │  │  └─ Profile.tsx
│  │  │  ├─ ui.tsx
│  │  │  └─ vite-env.d.ts
│  │  ├─ tsconfig.json
│  │  └─ vite.config.ts
│  └─ staff-web
│     ├─ .figma
│     │  └─ make
│     │     ├─ analyze-routes
│     │     ├─ deploy
│     │     ├─ deploy-preview
│     │     ├─ dev
│     │     ├─ dev.json
│     │     ├─ format
│     │     ├─ install
│     │     ├─ langserver
│     │     └─ site.json
│     ├─ .mise.toml
│     ├─ AGENTS.md
│     ├─ CLAUDE.md
│     ├─ index.html
│     ├─ package-lock.json
│     ├─ package.json
│     ├─ pnpm-lock.yaml
│     ├─ services
│     │  └─ api.js
│     ├─ src
│     │  ├─ admin
│     │  │  ├─ access.ts
│     │  │  ├─ ClinicDrawer.tsx
│     │  │  ├─ demo.ts
│     │  │  ├─ filters.tsx
│     │  │  ├─ store.ts
│     │  │  └─ ui.tsx
│     │  ├─ App.tsx
│     │  ├─ components
│     │  │  ├─ ActiveStage.tsx
│     │  │  ├─ BulkTransferModal.tsx
│     │  │  ├─ ClinicDirectory.tsx
│     │  │  ├─ ClinicInspector.tsx
│     │  │  ├─ doctor
│     │  │  │  ├─ PatientChart.tsx
│     │  │  │  └─ QueueSidebar.tsx
│     │  │  ├─ InspectorQueue.tsx
│     │  │  ├─ MovePatientsModal.tsx
│     │  │  ├─ QueueGrid.tsx
│     │  │  ├─ Sidebar.tsx
│     │  │  ├─ TransferModal.tsx
│     │  │  ├─ ui.tsx
│     │  │  ├─ UndoToast.tsx
│     │  │  └─ WaitingTable.tsx
│     │  ├─ data.ts
│     │  ├─ index.css
│     │  ├─ main.tsx
│     │  ├─ pages
│     │  │  ├─ Accounts.tsx
│     │  │  ├─ admin
│     │  │  │  ├─ Analytics.tsx
│     │  │  │  ├─ AuditLog.tsx
│     │  │  │  ├─ Config.tsx
│     │  │  │  ├─ Overview.tsx
│     │  │  │  ├─ Resources.tsx
│     │  │  │  └─ Roles.tsx
│     │  │  ├─ DoctorWorkspace.tsx
│     │  │  ├─ Login.tsx
│     │  │  ├─ NurseDashboard.tsx
│     │  │  └─ OpsDashboard.tsx
│     │  └─ vite-env.d.ts
│     ├─ tsconfig.json
│     └─ vite.config.ts
├─ docker-compose.yml
└─ README.md

```

## Chạy toàn bộ bằng Docker với Supabase

Supabase cung cấp PostgreSQL từ xa; Docker chạy API và hai frontend, không khởi động một database local.

1. Tạo `apps/api/.env` từ `apps/api/.env.example`, rồi điền `DATABASE_URL`, `DIRECT_URL` và một `JWT_SECRET` riêng. Dùng connection string pooler của Supabase cho `DATABASE_URL` và database connection string cho `DIRECT_URL`.
2. Đảm bảo database Supabase đã có schema tương ứng với `apps/api/prisma/schema.prisma` và các hàm SQL được API sử dụng, đặc biệt `fn_check_in`. Áp dụng migration `apps/api/migrations/202611030001_operational_admin/migration.sql` trước khi sử dụng cấu hình vận hành, lịch ca, khôi phục tài khoản hoặc trạng thái chờ CLS.
3. Để gửi OTP/kích hoạt/khôi phục mật khẩu, cấu hình `NOTIFICATION_PROVIDER_URL` và `NOTIFICATION_PROVIDER_TOKEN`. Provider nhận POST JSON `{ recipient, template, data }` với Bearer token và phải trả mã HTTP 2xx. Các template cần hỗ trợ: `account_activation`, `password_reset`, `patient_guardian_verification`. Link kích hoạt/khôi phục cần mở frontend tương ứng với query `?mode=activate&token=...` hoặc `?mode=reset&token=...`; không ghi token vào log.
4. Từ thư mục gốc chạy:

   ```sh
   docker compose up --build
   ```

   Trang chọn ứng dụng: `http://localhost:8080` · Patient App: `http://localhost:5173` · Staff Web: `http://localhost:5174` · API health: `http://localhost:3000/health`.

   Từ trang chọn ứng dụng, bệnh nhân vào Patient App; nhân viên và bác sĩ vào Staff Web. Sau khi đăng nhập, giao diện tương ứng được chọn theo role tài khoản.

Dừng các container bằng `Ctrl+C`, hoặc chạy `docker compose down`. Thay đổi schema không tự động áp dụng lên Supabase; hãy tạo và rà soát migration riêng trước khi triển khai. Không đưa file `.env` thật lên Git.

Build và kiểm tra kiểu của hai frontend, cú pháp API và Prisma schema không thay thế kiểm thử tích hợp. Chưa xác nhận kết nối Supabase hoặc notification provider; cần kiểm thử các luồng và quyền trên môi trường đã áp dụng migration trước khi đưa vào vận hành.
