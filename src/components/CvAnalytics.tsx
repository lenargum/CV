import { useEffect, useRef, useState, type FormEvent } from 'react';

const api = 'https://scadi-capital.com/cv-stats/report';
const tokenKey = 'cv-report-session';
const utmLabels = { utmSource: 'Источник', utmMedium: 'Канал', utmCampaign: 'Кампания', utmContent: 'Вариант ссылки', utmTerm: 'Ключевое слово' };
type Metric = { x: string; y: number };
type Size = { viewportW: number; viewportH: number; pageW: number; pageH: number };
type Point = Size & { pageX: number; pageY: number; count: number };
type Bucket = Size & { depth: number; sessions: number };
type Heatmap = { pages: { urlPath: string }[]; points: Point[]; scroll: { buckets: Bucket[] } };
type Summary = { visitors: number; visits: number; pageviews: number; bounces: number; totaltime: number };
type Report = { stats: Summary; paths: Metric[]; tags: Metric[]; map: Heatmap; page: string };

function MapPreview({ map, page, mode }: { map: Heatmap; page: string; mode: string }) {
  const events = mode === 'click' ? map.points : map.scroll.buckets;
  const widths = [...new Set(events.map(e => e.viewportW))].sort((a,b) => a-b);
  const [preferred, setPreferred] = useState(0);
  const width = widths.includes(preferred) ? preferred : widths[0];
  const viewport = events.find(e => e.viewportW === width);
  const holder = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [space, setSpace] = useState(320);
  useEffect(() => {
    if (!holder.current) return;
    const observer = new ResizeObserver(([entry]) => setSpace(entry.contentRect.width));
    observer.observe(holder.current);
    return () => observer.disconnect();
  }, [width, page, mode]);
  if (!viewport) return <p>За этот период данных для карты пока нет.</p>;
  const scale = Math.min(1, space / width);
  const points = map.points.filter(e => e.viewportW === width);
  const depths = map.scroll.buckets.filter(e => e.viewportW === width);
  const total = depths.reduce((sum,e) => sum + e.sessions, 0);
  const maxCount = Math.max(1, ...points.map(e => e.count));
  const safePage = /^\/(?:ru\/|en\/)?(?:(?:vue|react|fullstack|all)\/)?$/.test(page);
  const syncScroll = () => {
    const box = holder.current, doc = frame.current?.contentDocument?.scrollingElement;
    if (box && doc) doc.scrollTop = box.scrollTop / Math.max(1,box.scrollHeight-box.clientHeight) * (doc.scrollHeight-doc.clientHeight);
  };
  return <>
    <label>Ширина экрана<select value={width} onChange={e => setPreferred(Number(e.target.value))}>
      {widths.map(w => <option key={w} value={w}>{w} px</option>)}
    </select></label>
    <div key={page + width + mode} ref={holder} className="map-scroll" style={{ height: viewport.viewportH * scale, marginTop: 12 }} onScroll={syncScroll}>
      <div style={{ position:'relative', width: width * scale, height: viewport.pageH * scale }}>
        {safePage && <div style={{ position:'sticky',top:0,height:viewport.viewportH * scale,overflow:'hidden' }}>
          <iframe title="Предпросмотр CV" tabIndex={-1} ref={frame} src={page} onLoad={syncScroll}
            style={{ width, height: viewport.viewportH, transform:'scale('+scale+')' }} />
        </div>}
        {mode === 'click' ? points.map((e,i) => {
          const diameter = 12 + 25 * Math.sqrt(e.count / maxCount);
          return <i className="point" key={i} style={{width:diameter,height:diameter,left:(100*e.pageX/e.pageW)+'%',top:(100*e.pageY/e.pageH)+'%'}} />;
        }) : Array.from({length:10},(_,i) => {
          const share = total ? depths.filter(e => e.depth >= i*10).reduce((sum,e)=>sum+e.sessions,0)/total : 0;
          return <i className="band" key={i} title={Math.round(share*100)+'%'} style={{top:(i*10)+'%',opacity:share*0.65}} />;
        })}
      </div>
    </div>
  </>;
}

function SummaryReport() {
  const [token,setToken] = useState('');
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  const [days,setDays] = useState(7);
  const [kind,setKind] = useState<keyof typeof utmLabels>('utmSource');
  const [utm,setUtm] = useState('');
  const [path,setPath] = useState('');
  const [mode,setMode] = useState('click');
  const [report,setReport] = useState<Report | null>(null);
  useEffect(() => setToken(sessionStorage.getItem(tokenKey) || ''), []);
  const logout = () => { sessionStorage.removeItem(tokenKey); setToken(''); setReport(null); };
  async function login(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const password = String(new FormData(form).get('password'));
    setBusy(true); setError('');
    try {
      const result = await fetch(api+'/login', {method:'POST',headers:{Authorization:'Basic '+btoa('cv-owner:'+password)}});
      if (!result.ok) throw Error(result.status === 401 ? 'Проверь пароль cv-owner.' : 'Вход временно недоступен.');
      const { token } = await result.json();
      if (!token) throw Error('Umami не вернул сессию.');
      sessionStorage.setItem(tokenKey,token); setToken(token); form.reset();
    } catch (e) { setError(e instanceof Error ? e.message : 'Ошибка входа.'); }
    finally { setBusy(false); }
  }
  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    const end = Date.now();
    async function read<T>(route: string, extra: Record<string,string> = {}, filtered = true): Promise<T> {
      const query = new URLSearchParams({startAt:String(end-days*86400000),endAt:String(end),...extra});
      if (utm && filtered) query.set(kind,utm);
      const r = await fetch(api+'/'+route+'?'+query,{headers:{Authorization:'Bearer '+token},signal:controller.signal});
      if (r.status === 401) { logout(); throw Error('Сессия истекла. Войди снова.'); }
      if (!r.ok) throw Error('Не удалось загрузить отчёт ('+r.status+').');
      return r.json();
    }
    async function load() {
      setBusy(true); setError('');
      try {
        const [stats,paths,tags,list] = await Promise.all([read<Summary>('stats'),read<Metric[]>('metrics',{type:'path',limit:'10'}),read<Metric[]>('metrics',{type:kind,limit:'500'},false),read<Heatmap>('heatmaps',{mode})]);
        const page = list.pages.find(p=>p.urlPath===path)?.urlPath ?? list.pages[0]?.urlPath ?? '';
        const map = page ? await read<Heatmap>('heatmaps',{mode,urlPath:page}) : list;
        if (!controller.signal.aborted) setReport({stats,paths,tags,map,page});
      } catch (e) { if (!controller.signal.aborted) {setReport(null);setError(e instanceof Error ? e.message : 'Ошибка загрузки.');} }
      finally { if (!controller.signal.aborted) setBusy(false); }
    }
    load();
    return () => controller.abort();
  }, [token,days,kind,utm,path,mode]);
  return <main><header><h1>Аналитика CV</h1>{token && <button onClick={logout}>Выйти</button>}</header>
    {!token ? <form onSubmit={login}><label>Пароль cv-owner<input name="password" type="password" autoComplete="current-password" required /></label><button disabled={busy}>Войти</button></form> :
    <>
      <div className="controls">
        <label>Период<select value={days} onChange={e=>setDays(Number(e.target.value))}>{[1,7,30,90].map(d=><option key={d} value={d}>{d} дн.</option>)}</select></label>
        <label>UTM<select value={kind} onChange={e=>{setKind(e.target.value as keyof typeof utmLabels);setUtm('');}}>{Object.entries(utmLabels).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label>
        <label>{utmLabels[kind]}<select value={utm} onChange={e=>setUtm(e.target.value)}><option value="">Все</option>{report?.tags.map(t=><option key={t.x} value={t.x}>{t.x} · {t.y}</option>)}</select></label>
      </div>
      {busy && <p role="status">Загрузка…</p>}
      {report && <>
        <section className="numbers"><span>Посетители<strong>{report.stats.visitors}</strong></span><span>Визиты<strong>{report.stats.visits}</strong></span><span>Просмотры<strong>{report.stats.pageviews}</strong></span></section>
        <section><h2>Тепловая карта</h2><div className="controls">
          <label>Карта<select value={mode} onChange={e=>setMode(e.target.value)}><option value="click">Клики</option><option value="scroll">Глубина скролла</option></select></label>
          {report.page && <label>Страница<select value={report.page} onChange={e=>setPath(e.target.value)}>{report.map.pages.map(p=><option key={p.urlPath}>{p.urlPath}</option>)}</select></label>}
        </div><MapPreview map={report.map} page={report.page} mode={mode}/></section>
        <section><h2>Просмотры по страницам</h2>{report.paths.length ? report.paths.map(p=><div key={p.x}>{p.x} · {p.y}</div>) : <p>Просмотров за этот период пока нет.</p>}</section>
      </>}
    </>}
    {error && <p role="alert" className="error">{error}</p>}
  </main>;
}

export default function CvAnalytics() {
  const [view, setView] = useState<'loading' | 'umami' | 'summary'>('loading');
  const origin = 'https://anal.lenargum.me';
  const website = '05cf87a7-1cf6-44fc-8d53-5cedcff4a286';

  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 2500);
    let mounted = true;
    async function checkReport() {
      try {
        const response = await fetch(origin + '/.well-known/cv-umami', {
          credentials: 'omit', signal: controller.signal,
        });
        const ready = response.ok && (await response.json()).website === website;
        if (mounted) setView(ready ? 'umami' : 'summary');
      } catch {
        if (mounted) setView('summary');
      } finally {
        clearTimeout(timeout);
      }
    }
    checkReport();
    return () => { mounted = false; clearTimeout(timeout); controller.abort(); };
  }, []);

  if (view === 'loading') return <main><p role="status">Загрузка аналитики…</p></main>;
  if (view === 'summary') return <SummaryReport />;
  return <iframe className="umami-dashboard" title="Umami — статистика CV"
    src={origin + '/websites/' + website} referrerPolicy="no-referrer" />;
}
