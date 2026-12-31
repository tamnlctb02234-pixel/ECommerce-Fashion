"use client";
export default function Error({ reset }: { error: Error; reset: () => void }) {
  return <div className="container-x grid min-h-[70svh] place-items-center text-center"><div><h1 className="text-4xl">Đã xảy ra lỗi</h1><p className="mt-3 text-mute">Vui lòng thử lại. Nếu lỗi tiếp diễn, kiểm tra kết nối cơ sở dữ liệu.</p><button className="btn btn-solid mt-8" onClick={reset}>Thử lại</button></div></div>;
}
