import Link from "next/link";
export default function NotFound() {
  return <div className="container-x grid min-h-[70svh] place-items-center text-center"><div><p className="eyebrow">404</p><h1 className="mt-3 text-5xl">Không tìm thấy trang</h1><Link href="/" className="btn btn-solid mt-8">Về trang chủ</Link></div></div>;
}
