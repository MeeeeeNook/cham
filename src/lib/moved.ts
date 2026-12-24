/** Đường dẫn cũ sang đường dẫn mới, để liên kết đã chia sẻ vẫn mở được. */
export const MOVED: Record<'san-pham' | 'nha-ban' | 'bai', [string, string][]> = {
  'san-pham': [
    ['khan-lanh-theu-la-tre-thu', 'vong-theu-canh-la'], ['khan-lanh-theu-sen-thu', 'hoa-sen-theu-dinh-ao'],
    ['dot-demo-dat-ben-cau-1', 'cap-hu-men-lam-ve-rong'], ['dot-demo-dat-ben-cau-2', 'chen-men-nau-in-la'], ['dot-demo-dat-ben-cau-3', 'binh-nho-men-lam-ve-hoa'],
    ['dot-demo-soi-may-cao-1', 'vai-lanh-ve-sap-hinh-thoi'], ['dot-demo-soi-may-cao-2', 'tui-that-lung-theu-kin'], ['dot-demo-soi-may-cao-3', 'khan-dai-soc-cham'],
    ['dot-demo-moc-vang-nang-1', 'khay-go-uon-vanh'], ['dot-demo-moc-vang-nang-2', 'o-go-cham-thung-hoa-la'], ['dot-demo-moc-vang-nang-3', 'tuong-goc-tre'],
    ['dot-demo-non-hien-pho-1', 'non-la-dang-co-dien'], ['dot-demo-non-hien-pho-2', 'non-la-di-cho'], ['dot-demo-non-hien-pho-3', 'non-la-thu-nho'],
    ['dot-demo-net-chi-mua-1', 'khung-theu-chum-hoa-tim'], ['dot-demo-net-chi-mua-2', 'vo-goi-theu-chim-va-hoa'], ['dot-demo-net-chi-mua-3', 'vong-theu-nhanh-co'],
  ],
  'nha-ban': [['theu-quat-dong-thu', 'theu-quat-dong'], ['dot-demo-dat-ben-cau', 'dat-ben-cau'], ['dot-demo-soi-may-cao', 'soi-may-cao'], ['dot-demo-moc-vang-nang', 'moc-vang-nang'], ['dot-demo-non-hien-pho', 'non-hien-pho'], ['dot-demo-net-chi-mua', 'net-chi-mua']],
  bai: [['cham-demo-doc-ho-chieu-can-than', 'doc-ho-chieu-can-than'], ['cham-demo-tham-lang-nghe', 'tham-lang-nghe'], ['cham-demo-mon-qua-giay-noi', 'mon-qua-giay-noi'], ['cham-demo-chon-luc-bao-quan', 'chon-luc-bao-quan'], ['cham-demo-nguoi-lam-ghi-gi', 'nguoi-lam-ghi-gi'], ['cham-demo-bang-chung-nhan-dien', 'bang-chung-nhan-dien']],
};
