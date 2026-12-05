'use client';

import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { matchesSaleFilter } from './lib/sale-filter';
import type { SaleFilter } from './lib/sale-filter';
import './starlit.css';

type Product = {
  name: string;
  retailer: string;
  imageUrl: string | null;
  productUrl: string | null;
  originalPrice: number | null;
  salePrice: number;
  onSale: boolean | null;
  material: string | null;
  inStock: boolean | null;
  similarity: number | null;
  verifiedAt?: string;
  promotion?: string
};
type RetailerStatus = {
  retailer: string;
  status: 'queued' | 'searching' | 'completed' | 'failed';
  message?: string
};
const retailers = ['Mango', 'Zara', 'H&M'];
const demoProducts: Product[] = [
  {
    name: 'Gold-button knit cardigan',
    retailer: 'Mango',
    imageUrl: null,
    productUrl: null,
    originalPrice: 89.99,
    salePrice: 49.99,
    onSale: true,
    material: 'Wool blend',
    inStock: true,
    similarity: 96
  },
  {
    name: 'Textured round-neck cardigan',
    retailer: 'Zara',
    imageUrl: null,
    productUrl: null,
    originalPrice: 69.99,
    salePrice: 39.99,
    onSale: true,
    material: 'Cotton blend',
    inStock: true,
    similarity: 91
  },
  {
    name: 'Classic cream cardigan',
    retailer: 'H&M',
    imageUrl: null,
    productUrl: null,
    originalPrice: null,
    salePrice: 29.99,
    onSale: false,
    material: 'Cotton blend',
    inStock: null,
    similarity: 85
  },
];
const money = (n: number) => new Intl.NumberFormat('en-GB', {
  style: 'currency',
  currency: 'GBP'
}).format(n);
const discount = (p: Product) => p.originalPrice && p.originalPrice > p.salePrice ? Math.round(100 * (1 - p.salePrice / p.originalPrice)) : null;
const keyOf = (p: Product) => `${p.retailer}:${p.productUrl || p.name}`;
const safeUrl = (s: string | null) => {
  try {
    const u = new URL(s || '');
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null;
  } catch {
    return null;
  }
};
function Garment({ index = 0 }: {
  index?: number
}) {
  return <svg
    viewBox="0 0 240 280"
    role="img"
    aria-label="Illustrative cardigan silhouette"
    className="garment"
  >
    <defs>
      <pattern
        id={`knit${index}`}
        width="5"
        height="5"
        patternUnits="userSpaceOnUse"
      >
        <path
          d="M1 0v5M3 0v5"
          stroke="#a9957a"
          opacity=".17"
          strokeWidth=".6"
        />
      </pattern>
    </defs>
    <path
      d="M89 47 Q120 67 151 47 L176 60 214 159 180 173 163 125 169 237 71 237 77 125 60 173 26 159 64 60Z"
      fill={['#e0d0b4', '#d8c5a9', '#eee2ca'][index % 3]}
      stroke="#b3a18a"
      strokeWidth="1.5"
    />
    <path
      d="M89 47 Q120 67 151 47 L176 60 214 159 180 173 163 125 169 237 71 237 77 125 60 173 26 159 64 60Z"
      fill={`url(#knit${index})`}
    />
    <path
      d="M113 60v177h13V60M71 224h98M30 151l33 14M177 165l34-14"
      stroke="#b6a58a"
      fill="none"
      strokeWidth="2"
    />
    {[78, 105, 132, 159, 186, 213].map(y => <circle
      key={y}
      cx="120"
      cy={y}
      r="4.4"
      fill="#aa8750"
      stroke="#e8d5a1"
    />)}
  </svg>;
}

export default function Home() {
  const [query, setQuery] = useState('');
  const [image, setImage] = useState<string | null>(null);
  const [budget, setBudget] = useState('150');
  const [size, setSize] = useState('S');
  const [saleFilter, setSaleFilter] = useState<SaleFilter>('sale');
  const [selectedRetailers, setSelectedRetailers] = useState(retailers);
  const [products, setProducts] = useState<Product[]>([]);
  const [statuses, setStatuses] = useState<RetailerStatus[]>([]);
  const [busy, setBusy] = useState(false);
  const [analysingImage, setAnalysingImage] = useState(false);
  const [demo, setDemo] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState('');
  const [sort, setSort] = useState('match');
  const [saved, setSaved] = useState<string[]>([]);
  const [compare, setCompare] = useState<string[]>([]);
  const [showCompare, setShowCompare] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const abort = useRef<AbortController | null>(null);
  const readingImage = useRef(false);
  const resultRef = useRef<HTMLElement>(null);
  useEffect(() => () => {
    abort.current?.abort();
    stream.current?.getTracks().forEach(t => t.stop());
  }, []);

  async function upload(file?: File) {
    if (!file || busy || recording || transcribing || readingImage.current) return;

    if (
      !["image/jpeg", "image/png", "image/webp"]
        .includes(file.type)
    ) {
      setError("Please choose a JPG, PNG or WEBP image.");
      return;
    }

    if (file.size > 3 * 1024 * 1024) {
      setError("Please choose an image smaller than 3 MB.");
      return;
    }

    readingImage.current = true;
    const reader = new FileReader();

    reader.onload = () => {
      readingImage.current = false;
      const imageData = String(reader.result);

      setImage(imageData);
      void searchProducts(query, imageData);
    };

    reader.onerror = () => {
      readingImage.current = false;
      setError("Unable to read image.");
    };

    reader.readAsDataURL(file);
  }

  async function voice() {
    if (recording) {
      rec.current?.stop();
      setRecording(false);
      return;
    }
    setError('');
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw new Error('Microphone recording is unavailable in this browser.');
      const s = await navigator.mediaDevices.getUserMedia({
        audio: true
      });
      stream.current = s;
      const r = new MediaRecorder(s);
      rec.current = r;
      const chunks: Blob[] = [];
      r.ondataavailable = e => {
        if (e.data.size) chunks.push(e.data);
      };
      r.onstop = async () => {
        s.getTracks().forEach(t => t.stop());
        setRecording(false);
        setTranscribing(true);
        try {
          const blob = new Blob(chunks, {
            type: r.mimeType || 'audio/webm'
          });
          const ext = blob.type.includes('mp4') ? 'm4a' : blob.type.includes('ogg') ? 'ogg' : 'webm';
          const data = new FormData();
          data.append('audio', blob, `request.${ext}`);
          const res = await fetch('/api/voice', {
            method: 'POST',
            body: data
          });
          const out = await res.json().catch(() => null);
          if (!res.ok) throw new Error(typeof out?.error === 'string' ? out.error : 'Voice transcription is unavailable. Please try again.');
          if (typeof out?.transcript !== 'string') throw new Error('No transcript returned.');
          setQuery(q => [q, out.transcript].filter(Boolean).join(' '));
        } catch (e) {
          setError(e instanceof Error ? e.message : 'Voice search failed.');
        } finally {
          setTranscribing(false);
        }
      };
      r.start();
      setRecording(true);
    } catch (e) {
      stream.current?.getTracks().forEach(t => t.stop());
      setError(e instanceof Error ? e.message : 'Could not access microphone.');
    }
  }
  async function search(e: FormEvent) {
    e.preventDefault();
    await searchProducts(query, image);
  }

  async function searchProducts(searchQuery: string, searchImage: string | null) {
    if (abort.current) return;
    if (!searchQuery.trim() && !searchImage) {
      setError('Add a description or a photo first.');
      return;
    }
    if (!selectedRetailers.length) {
      setError('Select at least one retailer.');
      return;
    }
    if (!Number.isFinite(Number(budget)) || Number(budget) <= 0) {
      setError('Enter a valid budget.');
      return;
    }
    setError('');
    setBusy(true);
    setSearched(true);
    setDemo(false);
    setProducts([]);
    setCompare([]);
    setShowCompare(false);
    setSavedOnly(false);
    setStatuses(selectedRetailers.map(retailer => ({
      retailer,
      status: searchImage ? 'queued' : 'searching',
      message: searchImage ? 'Waiting for image analysis' : undefined
    })));
    const controller = new AbortController();
    abort.current = controller;
    try {
      let agentQuery = searchQuery.trim();
      if (searchImage) {
        setAnalysingImage(true);
        const response = await fetch('/api/vision', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ image: searchImage, query: searchQuery }),
          signal: controller.signal
        });
        const data = await response.json().catch(() => null);
        if (!response.ok) throw new Error(typeof data?.error === 'string' ? data.error : 'Image recognition failed.');
        if (typeof data?.description !== 'string' || !data.description.trim()) throw new Error('No image description returned.');
        agentQuery = [agentQuery, data.description.trim()].filter(Boolean).join('\n');
        setAnalysingImage(false);
        setStatuses(selectedRetailers.map(retailer => ({ retailer, status: 'searching' })));
      }
      await Promise.allSettled(selectedRetailers.map(async retailer => {
        try {
          const res = await fetch('/api/search', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              query: agentQuery,
              budget: Number(budget),
              size,
              saleFilter,
              retailers: [retailer]
            }),
            signal: controller.signal
          });
          if (!res.ok) throw new Error(`Search unavailable (${res.status})`);
          const data = await res.json();
          if (!Array.isArray(data.products)) throw new Error('Invalid product response');
          const valid: Product[] = data.products.filter((p: Product) => p && typeof p.name === 'string' && typeof p.retailer === 'string' && Number.isFinite(p.salePrice) && p.salePrice >= 0 && safeUrl(p.productUrl));
          setProducts(old => [...old, ...valid.filter(p => !old.some(o => keyOf(o) === keyOf(p)))]);
          setStatuses(old => old.map(s => s.retailer === retailer ? {
            ...s,
            status: 'completed',
            message: `${valid.length} matches returned`
          } : s));
        } catch (e) {
          setStatuses(old => old.map(s => s.retailer === retailer ? {
            ...s,
            status: 'failed',
            message: controller.signal.aborted ? 'Cancelled' : e instanceof Error ? e.message : 'Search failed'
          } : s));
        }
      }));
    } catch (e) {
      const message = controller.signal.aborted ? 'Search cancelled.' : e instanceof Error ? e.message : 'Image analysis failed.';
      setError(message);
      setStatuses(old => old.map(s => ({ ...s, status: 'failed', message })));
    } finally {
      setAnalysingImage(false);
      setBusy(false);
      abort.current = null;
    }
  }
  function preview() {
    setError('');
    setDemo(true);
    setSearched(true);
    setProducts(demoProducts);
    setStatuses(retailers.map(retailer => ({
      retailer,
      status: 'completed',
      message: 'Simulated example'
    })));
    setCompare([]);
    setShowCompare(false);
    setSavedOnly(false);
    setQuery('Cream cardigan with gold buttons');
    setBudget('150');
    setSaleFilter('all');
    setSize('S');
    setTimeout(() => resultRef.current?.scrollIntoView({
      behavior: 'smooth'
    }), 50);
  }
  const shown = products.filter(p => (!savedOnly || saved.includes(keyOf(p))) && p.salePrice <= Number(budget) && matchesSaleFilter(p, saleFilter)).sort((a, b) => sort === 'price' ? a.salePrice - b.salePrice : sort === 'discount' ? (discount(b) || 0) - (discount(a) || 0) : (b.similarity ?? -1) - (a.similarity ?? -1));
  const compared = products.filter(p => compare.includes(keyOf(p)));
  return <main className="starlit">
    <header className="sl-header">
      <a
        href="#home"
        className="wordmark"
      >starlit<span>✦</span></a>
      <nav>
        <a href="#home">Discover</a>
        <a href="#results">Your matches</a>
        <button
          className="nav-btn"
          onClick={() => {
            setSavedOnly(v => !v);
            resultRef.current?.scrollIntoView({
              behavior: 'smooth'
            });
          }}
        >♡ Saved ({saved.length})</button>
      </nav>
    </header>
    <div className="sale-banner">THE SALE EDIT <span>✦</span> THE STYLES YOU LOVE, FOR LESS</div>
    <section
      className="hero"
      id="home"
    >
      <div className="hero-copy">
        <p className="eyebrow">YOUR PERSONAL AI SHOPPER</p>
        <h1>Style Elevator.<br /><em>Better deals.</em></h1>
        <p className="intro">One search, across your favourite brands. Find the fashion you love, compare live discounts and shop smarter.</p>
        <div className="hero-note"><span className="tiny-star">✦</span> Powered by H Company &amp; ElevenLabs</div>
      </div>
      <div className="hero-art">
        <div className="art-caption">THE KNITWEAR EDIT <span>01 / 03</span></div>
        <Garment index={8} />
        <div className="art-footer">
          <span>FIND YOUR FOREVER PIECE.</span>
          <span>✧</span>
        </div>
      </div>
    </section>
    <section
      className="search-panel"
      aria-label="Shopping search"
    >
      <form onSubmit={search}>
        <div className="search-heading">
          <div>
            <p className="eyebrow">THE SEARCH</p>
            <h2>What are you looking for?</h2>
          </div>
          <span className="subtle">Image · Text · Voice</span>
        </div>
        <div
          className="composer"
          onDragOver={e => e.preventDefault()}
          onDrop={e => {
            e.preventDefault();
            void upload(e.dataTransfer.files[0]);
          }}
        >
          {image && <div className="image-preview">
            <img
              src={image}
              alt="Your uploaded fashion inspiration"
            />
            <button
              type="button"
              aria-label="Remove image"
              disabled={busy}
              onClick={() => setImage(null)}
            >×</button>
          </div>}
          <textarea
            aria-label="Describe your clothing"
            placeholder="A cream cardigan with gold buttons, preferably wool, on sale…"
            value={query}
            onChange={e => setQuery(e.target.value)}
            rows={3}
          />
          <div className="composer-actions">
            <input
              ref={input}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              onChange={e => {
                void upload(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              className="outline"
              disabled={busy || recording || transcribing}
              onClick={() => input.current?.click()}
            >＋ Photo</button>
            <button
              type="button"
              className={`outline ${recording ? 'recording' : ''}`}
              disabled={transcribing || busy}
              onClick={voice}
            >
              {recording ? '■ Stop recording' : transcribing ? 'Transcribing…' : '◉ Voice'}
            </button>
            <span className="voice-label">ElevenLabs</span>
            <button
              className="primary search-button"
              disabled={busy || recording || transcribing}
              type="submit"
            >
              {analysingImage ? 'Analysing image…' : busy ? 'Searching…' : 'Find my deals'}
              <span>↗</span>
            </button>
          </div>
        </div>
        <div className="filters">
          <label>Max budget (£)<input
            type="number"
            min="1"
            max="100000"
            value={budget}
            onChange={e => setBudget(e.target.value)}
          /></label>
          <label>Size<select
            value={size}
            onChange={e => setSize(e.target.value)}
          >
            {['Any', 'XS', 'S', 'M', 'L', 'XL', 'UK 6', 'UK 8', 'UK 10', 'UK 12', 'UK 14', 'UK 16'].map(x => <option key={x}>
              {x}
            </option>)}
          </select></label>
          <label>Price type<select
            value={saleFilter}
            onChange={e => setSaleFilter(e.target.value as SaleFilter)}
          >
            <option value="sale">On sale</option>
            <option value="full-price">Full price</option>
            <option value="all">All prices</option>
          </select></label>
          <div className="retailer-filter">
            <span className="field-label">Retailers</span>
            <div className="chips">
              {retailers.map(r => <button
                type="button"
                key={r}
                aria-pressed={selectedRetailers.includes(r)}
                className={selectedRetailers.includes(r) ? 'chip active' : 'chip'}
                onClick={() => setSelectedRetailers(old => old.includes(r) ? old.filter(x => x !== r) : [...old, r])}
              >
                {r}
              </button>)}
            </div>
          </div>
        </div>
      </form>
      <div className="suggestions">
        <span>Try a search:</span>
        {['Cashmere under £100', 'Wool coats on sale', 'Black evening dress'].map(s => <button
          key={s}
          onClick={() => setQuery(s)}
        >
          {s}
        </button>)}
        <button
          disabled={busy || recording || transcribing}
          className="demo-link"
          onClick={preview}
        >Preview demo ↗</button>
      </div>
      {error && <p
        role="alert"
        className="error"
      >
        {error}
      </p>}
    </section>
    <section
      id="results"
      ref={resultRef}
      className="results"
    >
      <div className="results-heading">
        <div>
          <p className="eyebrow">YOUR PERSONALISED EDIT</p>
          <h2>
            {searched ? 'Your matches' : 'Discover more for less.'}
          </h2>
        </div>
        {searched && <label className="sort">Sort by <select
          value={sort}
          onChange={e => setSort(e.target.value)}
        >
          <option value="match">Closest match</option>
          <option value="price">Lowest price</option>
          <option value="discount">Biggest discount</option>
        </select></label>}
      </div>
      {searched && <>
        <div className="activity">
          <div className="activity-title">
            <strong>
              {demo ? 'Demo retailer activity' : 'Retailer search activity'}
            </strong>
            <span>{statuses.filter(s => s.status === 'completed' || s.status === 'failed').length}/{statuses.length} finished</span>
            {busy && <button
              className="outline"
              onClick={() => abort.current?.abort()}
            >Cancel</button>}
          </div>
          <div className="status-grid">
            {statuses.map(s => <div
              key={s.retailer}
              className="status"
            >
              <span className={`dot ${s.status}`} />
              <div>
                <strong>
                  {s.retailer}
                </strong>
                <small>
                  {s.message || 'Search requested…'}
                </small>
              </div>
            </div>)}
          </div>
        </div>
        {demo && <p className="demo-notice">DEMO MODE · Illustrative products, prices and stock. No real retailer searches were performed.</p>}
        <div className="results-meta">
          <span>{shown.length} matches{savedOnly ? ' · Saved only' : ''}</span>
          <button
            className="text-btn"
            onClick={() => setSavedOnly(v => !v)}
          >
            {savedOnly ? 'Show all' : 'Show saved'}
          </button>
        </div>
      </>}
      <div className="product-grid">
        {shown.map((p, i) => {
          const k = keyOf(p);
          const off = discount(p);
          return <article
            className="product"
            key={k}
          >
            <div className="product-image">
              {safeUrl(p.imageUrl) ? <img
                src={safeUrl(p.imageUrl)!}
                alt={p.name}
                onError={e => {
                  e.currentTarget.style.display = 'none';
                }}
              /> : demo ? <Garment index={i} /> : <span className="subtle">Product image unavailable</span>}
              {off !== null && <span className="discount">−{off}%</span>}
              <button
                aria-label={saved.includes(k) ? 'Remove from saved' : 'Save product'}
                aria-pressed={saved.includes(k)}
                className="heart"
                onClick={() => setSaved(old => old.includes(k) ? old.filter(x => x !== k) : [...old, k])}
              >
                {saved.includes(k) ? '♥' : '♡'}
              </button>
            </div>
            <div className="product-info">
              <p className="brand">
                {p.retailer}
              </p>
              <h3>
                {p.name}
              </h3>
              <div className="prices">
                <strong>
                  {money(p.salePrice)}
                </strong>
                {off !== null && <del>
                  {money(p.originalPrice!)}
                </del>}
              </div>
              {off !== null && <p className="saving">Save {money(p.originalPrice! - p.salePrice)}</p>}
              <p className="details">{p.material || 'Material unverified'} · {p.inStock === true ? `Requested size: in stock` : p.inStock === false ? 'Requested size unavailable' : 'Stock unverified'}</p>
              {Number.isFinite(p.similarity) && <p className="match">{p.similarity}% estimated style match</p>}
              {p.promotion && <p className="details">
                {p.promotion}
              </p>}
              {p.verifiedAt && !demo && <small className="details">Checked {p.verifiedAt}</small>}
              <div className="product-actions">
                <label className="check"><input
                  type="checkbox"
                  checked={compare.includes(k)}
                  disabled={!compare.includes(k) && compare.length >= 3}
                  onChange={e => {
                    setCompare(old => e.target.checked ? [...old, k] : old.filter(x => x !== k));
                    setShowCompare(false);
                  }}
                /> Compare</label>
                {!demo && safeUrl(p.productUrl) ? <a
                  className="shop"
                  href={safeUrl(p.productUrl)!}
                  target="_blank"
                  rel="noopener noreferrer"
                >Shop ↗</a> : <span className="subtle">Example only</span>}
              </div>
            </div>
          </article>;
        })}
      </div>
      {shown.length === 0 && <div className="empty">
        <span>✧</span>
        <h3>
          {busy ? 'Finding your matches…' : searched ? 'No matching products yet' : 'Your next favourite piece is waiting.'}
        </h3>
        <p>
          {busy ? 'Results will appear as each retailer finishes.' : searched ? 'Try adjusting your budget, sale preference or retailer selection. Failed searches are shown above.' : 'Describe a piece, upload a photo or try the demo to see how Starlit works.'}
        </p>
      </div>}
      {compared.length > 0 && <div className="compare-bar">
        <strong>{compared.length} selected</strong>
        <button
          className="outline"
          onClick={() => {
            setCompare([]);
            setShowCompare(false);
          }}
        >Clear</button>
        <button
          className="primary"
          disabled={compared.length < 2}
          onClick={() => setShowCompare(v => !v)}
        >
          {showCompare ? 'Close comparison' : 'Compare products'}
        </button>
      </div>}
      {showCompare && <div className="compare-table">
        <table>
          <thead>
            <tr>
              <th>Compare</th>
              {compared.map(p => <th key={keyOf(p)}>
                {p.retailer}
                <br />
                {p.name}
              </th>)}
            </tr>
          </thead>
          <tbody>
            {[['Current price', (p: Product) => money(p.salePrice)], ['Advertised saving', (p: Product) => discount(p) === null ? 'Unverified' : `${discount(p)}%`], ['Material', (p: Product) => p.material || 'Unverified'], ['Stock', (p: Product) => p.inStock === true ? 'In stock' : p.inStock === false ? 'Unavailable' : 'Unverified'], ['Estimated similarity', (p: Product) => p.similarity == null ? 'Not scored' : `${p.similarity}%`]].map(([label, fn]) => <tr key={String(label)}>
              <th>
                {String(label)}
              </th>
              {compared.map(p => <td key={keyOf(p)}>
                {(fn as (p: Product) => string)(p)}
              </td>)}
            </tr>)}
          </tbody>
        </table>
      </div>}
    </section>
    <footer className="sl-footer">
      <a
        className="wordmark"
        href="#home"
      >starlit<span>✦</span></a>
      <p>Independent shopping discovery. Prices and availability may change.</p>
      <span>H Company × ElevenLabs</span>
    </footer>
  </main>;
}

