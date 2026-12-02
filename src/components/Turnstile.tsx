'use client';

import { useEffect, useRef, useState } from 'react';

type TurnstileApi = {
  render: (element: HTMLElement, options: Record<string, unknown>) => string;
  remove: (id: string) => void;
};

declare global { interface Window { turnstile?: TurnstileApi } }
let loading: Promise<TurnstileApi> | undefined;

function load() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (loading) return loading;
  loading = new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.onload = () => window.turnstile ? resolve(window.turnstile) : reject(new Error('Verificação indisponível.'));
    script.onerror = () => { script.remove(); loading = undefined; reject(new Error('Verificação indisponível.')); };
    document.head.appendChild(script);
  });
  return loading;
}

export default function Turnstile({ siteKey, onToken, resetKey }: { siteKey: string; onToken: (value: string) => void; resetKey: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let canceled = false;
    let widget: string | undefined;
    let instance: TurnstileApi | undefined;
    load().then(api => {
      if (canceled || !ref.current) return;
      instance = api;
      setFailed(false);
      widget = api.render(ref.current, {
        sitekey: siteKey, action: 'tribute', theme: 'light', size: 'flexible', language: 'pt-br',
        callback: (token: string) => onToken(token),
        'expired-callback': () => onToken(''),
        'error-callback': () => { onToken(''); setFailed(true); },
      });
    }).catch(() => { if (!canceled) setFailed(true); });
    return () => { canceled = true; if (widget && instance) instance.remove(widget); };
  }, [siteKey, onToken, resetKey, retry]);

  return <div className="security-check"><div ref={ref} />{failed && <p role="alert">A verificação não carregou. <button type="button" className="inline-link" onClick={() => setRetry(value => value + 1)}>Tentar novamente</button></p>}</div>;
}
