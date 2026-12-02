'use client';

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Pause, Play } from 'lucide-react';
import type { FeaturedQuote } from '@/data/featured-quotes';
import Compass from './Compass';

type Props = { quotes: readonly FeaturedQuote[]; onRead: (sourceKey: string) => void };

export default function QuoteCarousel({ quotes, onRead }: Props) {
  const root = useRef<HTMLElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [visible, setVisible] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(true);
  const active = quotes.length ? index % quotes.length : 0;
  const rotating = !paused && !hovered && visible && pageVisible && !reducedMotion && quotes.length > 1;

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const motion = () => setReducedMotion(preference.matches);
    const visibility = () => setPageVisible(document.visibilityState === 'visible');
    motion(); visibility();
    preference.addEventListener('change', motion);
    document.addEventListener('visibilitychange', visibility);
    return () => { preference.removeEventListener('change', motion); document.removeEventListener('visibilitychange', visibility); };
  }, []);

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.25 });
    observer.observe(element);
    return () => observer.disconnect();
  }, [quotes.length]);

  useEffect(() => {
    if (!rotating) return;
    const timer = window.setTimeout(() => setIndex(value => (value + 1) % quotes.length), 12000);
    return () => window.clearTimeout(timer);
  }, [rotating, index, quotes.length]);

  function select(value: number) {
    setPaused(true);
    setIndex((value + quotes.length) % quotes.length);
  }

  function keyboard(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'ArrowRight') { event.preventDefault(); select(active + 1); }
    else if (event.key === 'ArrowLeft') { event.preventDefault(); select(active - 1); }
    else if (event.key === 'Home') { event.preventDefault(); select(0); }
    else if (event.key === 'End') { event.preventDefault(); select(quotes.length - 1); }
  }

  function swipe(event: PointerEvent<HTMLDivElement>) {
    const start = touch.current;
    touch.current = null;
    if (!start) return;
    const dx = event.clientX - start.x, dy = event.clientY - start.y;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) select(active + (dx < 0 ? 1 : -1));
  }

  if (!quotes.length) return null;

  return <section ref={root} className="quote-band quote-carousel" aria-roledescription="carrossel" aria-label="Trechos das memórias de quem ama o Cris"
    onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
    onFocusCapture={event => { if (!event.target.hasAttribute('data-rotation-control')) setPaused(true); }} onKeyDown={keyboard}>
    <div className="quote-orbit" aria-hidden="true" />
    <div className="container quote-carousel-inner">
      <div className="quote-emblem" aria-hidden="true"><span /><Compass size={36} /><span /></div>
      <p className="eyebrow quote-eyebrow">PALAVRAS QUE CONTINUAM</p>
      <div className="quote-slides" aria-live={rotating ? 'off' : 'polite'} aria-atomic="true"
        onPointerDown={event => { if (event.pointerType === 'touch') touch.current = { x: event.clientX, y: event.clientY }; }}
        onPointerUp={swipe} onPointerCancel={() => { touch.current = null; }}>
        {quotes.map((quote, position) => <figure key={quote.id} className={`quote-slide ${position === active ? 'is-active' : ''}`}
          role="group" aria-roledescription="frase" aria-label={`${position + 1} de ${quotes.length}`} aria-hidden={position !== active}>
          <blockquote>“{quote.text}”</blockquote>
          <figcaption><span className="quote-author">{quote.author}</span>{quote.relationship && <><span className="quote-credit-divider" aria-hidden="true">·</span><span>{quote.relationship}</span></>}</figcaption>
        </figure>)}
      </div>
      <div className="quote-controls" aria-label="Controles das frases">
        <button className="quote-step" onClick={() => select(active - 1)} aria-label="Frase anterior">Anterior</button>
        <span className="quote-position" aria-label={`Frase ${active + 1} de ${quotes.length}`}><span>{active + 1}</span><span aria-hidden="true">/</span><span>{quotes.length}</span></span>
        <button className="quote-step" onClick={() => select(active + 1)} aria-label="Próxima frase">Próxima</button>
      </div>
      <div className="quote-bottom">
        <button className="quote-read" aria-label={`Ler o relato completo de ${quotes[active].author}`} onClick={() => { setPaused(true); onRead(quotes[active].sourceKey); }}>Ler o relato completo</button>
        {!reducedMotion && <button className="quote-play" data-rotation-control="true" onClick={() => setPaused(value => !value)} aria-label={paused ? 'Retomar troca automática de frases' : 'Pausar troca automática de frases'}>
          {paused ? <Play size={13} /> : <Pause size={13} />} {paused ? 'Retomar' : 'Pausar'}</button>}
      </div>
    </div>
  </section>;
}
