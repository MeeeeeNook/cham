import type { MetadataRoute } from 'next';
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'CHẠM – Hộ chiếu số', short_name: 'CHẠM', lang: 'vi', start_url: '/kham-pha', scope: '/', display: 'standalone', background_color: '#f3f5fa', theme_color: '#1a275e',
    icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png' }, { src: '/icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
    shortcuts: [{ name: 'Quét tem', url: '/quet' }, { name: 'Tủ đồ', url: '/tu-do' }],
  };
}
