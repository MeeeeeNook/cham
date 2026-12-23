// Chạy ngoài Next.js: bỏ qua gói server-only để dùng lại mã của ứng dụng.
const M = require('node:module'), load = M._load;
M._load = function (id, ...a) { return id === 'server-only' ? {} : load.call(this, id, ...a); };
