'use client';
import { useF } from './lang';
export function PagerText({ next }: { next: boolean }) { const { t } = useF(); return next ? t('Trang sau', 'Next') : t('Trang trước', 'Previous'); }
