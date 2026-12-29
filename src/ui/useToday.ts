// 页面上的"今天"：构建时按构建日期渲染，浏览器里换成新加坡当天日期，跨过午夜、切回窗口时自动更新。
// 调试：网址加 ?today=YYYY-MM-DD；构建时设了 WORKBENCH_TODAY（<html data-day-fixed>）就固定用构建日期。
import { useEffect, useState } from 'preact/hooks';
import { todayIn, type ISODate } from '../lib/dates.ts';

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export function useToday(builtFor: ISODate): ISODate {
  const [today, setToday] = useState(builtFor);
  useEffect(() => {
    const pick = () => {
      const q = new URLSearchParams(location.search).get('today');
      if (q && ISO.test(q)) return q;
      if (document.documentElement.hasAttribute('data-day-fixed')) return builtFor;
      return todayIn();
    };
    const sync = () => setToday(pick());
    sync();
    const timer = setInterval(sync, 60_000);
    addEventListener('focus', sync);
    return () => {
      clearInterval(timer);
      removeEventListener('focus', sync);
    };
  }, [builtFor]);
  return today;
}
