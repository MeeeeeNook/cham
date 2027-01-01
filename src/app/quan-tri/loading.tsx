/** Khung chờ, để bấm là thấy chuyển trang ngay. */
export default function Loading() {
  return <div className="page wait" role="status" aria-label="Đang mở">{Array.from({ length: 7 }, (_, i) => <i key={i} />)}</div>;
}
