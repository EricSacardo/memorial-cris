'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { BookOpen, Check, Gamepad2, Heart, Languages, Maximize2, Menu, Music2, Play, Plus, Volume2, X } from 'lucide-react';
import { memorial } from '@/data/memorial';
import photosData from '@/data/photos.json';
import { featuredQuotes } from '@/data/featured-quotes';
import { api, DEFAULT_SPOTIFY_URL, messageFrom, spotifyEmbed, type SiteConfig, type Story } from '@/lib/client';
import Compass from './Compass';
import Dialog from './Dialog';
import Turnstile from './Turnstile';
import QuoteCarousel from './QuoteCarousel';

const galleryOrder = ['4', '3', '8', 'familia', '9', '11', '2', '1', '7', '10', '6', '5'];
const photos = galleryOrder.map(id => photosData.find(photo => photo.id === id)!).filter(Boolean);
const interestIcons = [Languages, Gamepad2, BookOpen];

function initials(name: string) { return name.split(' ').filter(Boolean).slice(0, 2).map(part => part[0]).join(''); }

function StoryMedia({ story }: { story: Story }) {
  return <>
    {!!story.media?.length && <div className="story-media">{story.media.map(file => file.type === 'image'
      ? <img key={file.id} src={file.url} alt={file.filename || 'Fotografia compartilhada nesta memória'} loading="lazy" />
      : <video key={file.id} src={file.url} controls preload="none" aria-label={file.filename || 'Vídeo desta memória'} />)}</div>}
    {story.video_url && <a className="inline-link" href={story.video_url} target="_blank" rel="noopener noreferrer">Ver o vídeo compartilhado</a>}
  </>;
}

function TributeForm({ config, error }: { config: SiteConfig | null; error: string }) {
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [feedback, setFeedback] = useState('');
  const [bodyLength, setBodyLength] = useState(0);
  const [token, setToken] = useState('');
  const [resetKey, setResetKey] = useState(0);
  const onToken = useCallback((value: string) => setToken(value), []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!config?.submissionsEnabled || status === 'sending') return;
    const form = event.currentTarget;
    const data = new FormData(form);
    if (config.turnstileSiteKey && !config.localMode && !token) { setFeedback('Aguarde a verificação de segurança antes de enviar.'); return; }
    data.set('cf-turnstile-response', token);
    setStatus('sending');
    setFeedback('');
    try {
      await api<{ message: string }>('/api/tributes', { method: 'POST', body: data });
      setStatus('sent'); form.reset(); setBodyLength(0); setToken(''); setResetKey(value => value + 1);
    } catch (cause) {
      setStatus('idle'); setFeedback(messageFrom(cause)); setToken(''); setResetKey(value => value + 1);
    }
  }

  if (status === 'sent') return <div className="tribute-success" role="status">
    <span className="success-symbol"><Heart size={29} strokeWidth={1.3} /></span>
    <p className="eyebrow">SUA MEMÓRIA FOI RECEBIDA</p>
    <h3>Obrigada por guardar<br />um pedacinho dele.</h3>
    <p>A família vai ler sua homenagem com carinho. Ela aparecerá no memorial depois da aprovação.</p>
    {config?.localMode && <p className="local-note">Este envio foi salvo somente nesta instalação local.</p>}
    <button className="button button-dark" onClick={() => setStatus('idle')}>Escrever outra memória</button>
  </div>;

  return <form className="tribute-form" onSubmit={submit}>
    <div className="form-heading"><p className="eyebrow">UMA HISTÓRIA SUA, UM POUCO DELE</p><Heart size={22} strokeWidth={1.2} /></div>
    <h3>Qual é a sua lembrança?</h3>
    <div className="form-row">
      <label>Seu nome <span aria-hidden="true">*</span><input name="author" autoComplete="name" required minLength={2} maxLength={120} placeholder="Como você se chama?" /></label>
      <label>Sua relação com o Cris<input name="relationship" maxLength={100} placeholder="Amigo, família, colega…" /></label>
    </div>
    <label>Um título <span className="optional">(opcional)</span><input name="title" maxLength={140} placeholder="Como você chamaria essa memória?" /></label>
    <label>Sua memória <span aria-hidden="true">*</span><textarea name="body" required minLength={15} maxLength={10000} rows={7} onChange={event => setBodyLength(event.target.value.length)} placeholder="Pode ser uma grande aventura, uma conversa qualquer ou um detalhe que só você lembra…" /></label>
    <p className="character-count">{bodyLength.toLocaleString('pt-BR')} / 10.000 caracteres</p>
    {config?.mediaEnabled && <label>Uma fotografia <span className="optional">(opcional)</span><input className="file-input" type="file" name="media" accept="image/jpeg,image/png,image/webp" /><small>JPG, PNG ou WebP.</small></label>}
    <label className="honeypot" aria-hidden="true">Deixe este campo vazio<input type="text" name="website" tabIndex={-1} autoComplete="off" /></label>
    <label className="consent"><input type="checkbox" name="consent" value="yes" required /><span>Autorizo a publicação desta lembrança, com meu nome, no memorial do Cris.</span></label>
    {config?.turnstileSiteKey && !config.localMode && <Turnstile siteKey={config.turnstileSiteKey} onToken={onToken} resetKey={resetKey} />}
    {config?.localMode && <p className="local-note">Você está na versão local. As homenagens enviadas aqui ficam neste computador.</p>}
    {!config?.submissionsEnabled && <p className="form-notice" role="status">{!config && !error ? 'Preparando o formulário…' : config ? 'O recebimento de novas memórias ainda não foi ativado pela família. Volte em breve.' : 'O recebimento está indisponível neste momento. Seu texto permanece aqui para você tentar novamente.'}</p>}
    {feedback && <p className="form-error" role="alert">{feedback}</p>}
    <div className="form-submit"><span>Publicada somente após<br />a aprovação da família.</span><button className="button button-dark" type="submit" disabled={!config?.submissionsEnabled || status === 'sending'}>{status === 'sending' ? 'Enviando sua memória…' : 'Enviar minha memória'}<Heart size={16} /></button></div>
  </form>;
}

export default function Memorial() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [config, setConfig] = useState<SiteConfig | null>(null);
  const [configError, setConfigError] = useState('');
  const [stories, setStories] = useState<Story[]>([]);
  const [storiesLoading, setStoriesLoading] = useState(true);
  const [moreLoading, setMoreLoading] = useState(false);
  const [nextStoriesOffset, setNextStoriesOffset] = useState<number | null>(null);
  const [storiesError, setStoriesError] = useState('');
  const [story, setStory] = useState<Story | null>(null);
  const [photoIndex, setPhotoIndex] = useState<number | null>(null);
  const [showAllPhotos, setShowAllPhotos] = useState(false);
  const [chart, setChart] = useState<'birth' | 'passing' | null>(null);
  const [musicLoaded, setMusicLoaded] = useState(false);
  const [musicExpanded, setMusicExpanded] = useState(false);
  const [creditsOpen, setCreditsOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);

  const loadStories = useCallback(async () => {
    setStoriesLoading(true); setStoriesError('');
    try { const data = await api<{ posts: Story[]; nextOffset: number | null }>('/api/posts'); setStories(data.posts); setNextStoriesOffset(data.nextOffset); }
    catch (cause) { setStoriesError(messageFrom(cause)); }
    finally { setStoriesLoading(false); }
  }, []);

  async function loadMoreStories() {
    if (nextStoriesOffset === null || moreLoading) return;
    setMoreLoading(true);
    try {
      const data = await api<{ posts: Story[]; nextOffset: number | null }>(`/api/posts?offset=${nextStoriesOffset}`);
      setStories(previous => [...previous, ...data.posts]); setNextStoriesOffset(data.nextOffset);
    } catch (cause) { setStoriesError(messageFrom(cause)); }
    finally { setMoreLoading(false); }
  }

  useEffect(() => {
    void loadStories();
    api<SiteConfig>('/api/config').then(setConfig).catch(cause => setConfigError(messageFrom(cause)));
  }, [loadStories]);

  useEffect(() => {
    if (photoIndex === null) return;
    const handle = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') setPhotoIndex(value => value === null ? null : (value + 1) % photos.length);
      if (event.key === 'ArrowLeft') setPhotoIndex(value => value === null ? null : (value + photos.length - 1) % photos.length);
    };
    document.addEventListener('keydown', handle);
    return () => document.removeEventListener('keydown', handle);
  }, [photoIndex]);

  const listen = () => { setMusicLoaded(true); setMusicExpanded(true); };
  const playlistUrl = config?.playlistUrl || DEFAULT_SPOTIFY_URL;
  const embed = spotifyEmbed(playlistUrl) || spotifyEmbed(DEFAULT_SPOTIFY_URL)!;
  const usingTut = embed === spotifyEmbed(DEFAULT_SPOTIFY_URL);
  const embedHeight = /\/(playlist|album)\//.test(embed) ? 352 : 152;
  const carouselQuotes = useMemo(() => featuredQuotes.flatMap(quote => {
    const source = stories.find(item => item.source_key === quote.sourceKey);
    return source?.body.includes(quote.text)
      ? [{ ...quote, author: source.author, relationship: source.relationship }]
      : [];
  }), [stories]);
  const closeMenu = () => setMenuOpen(false);

  return <>
    <a className="skip-link" href="#conteudo">Pular para o conteúdo</a>
    <header className="site-header">
      <div className="container nav-inner">
        <a href="#inicio" className="brand" aria-label="Para sempre, Cris — início"><Compass /><span>para sempre, <em>cris.</em></span></a>
        <nav className={menuOpen ? 'nav-links is-open' : 'nav-links'} aria-label="Navegação principal">
          <a href="#vida" onClick={closeMenu}>A vida dele</a><a href="#fotografias" onClick={closeMenu}>Fotografias</a><a href="#memorias" onClick={closeMenu}>Memórias</a><a href="#musica" onClick={closeMenu}>Música</a>
          <a className="nav-tribute" href="#compartilhar" onClick={closeMenu}>Deixe uma lembrança <Plus size={16} /></a>
        </nav>
        <button className="icon-button mobile-menu" onClick={() => setMenuOpen(value => !value)} aria-expanded={menuOpen} aria-label={menuOpen ? 'Fechar menu' : 'Abrir menu'}>{menuOpen ? <X /> : <Menu />}</button>
      </div>
    </header>

    <main id="conteudo">
      <section id="inicio" className="hero" aria-labelledby="hero-title">
        <div className="hero-atmosphere" aria-hidden="true" />
        <div className="container hero-grid">
          <div className="hero-copy">
            <p className="eyebrow"><span className="small-star" aria-hidden="true">✧</span> UMA VIDA. INÚMERAS HISTÓRIAS.</p>
            <h1 id="hero-title">Para sempre,<br /><em>Cris.</em></h1>
            <p className="hero-name">Cristian Douglas Piovesan</p>
            <p className="life-dates"><time dateTime="1988-12-18">18.12.1988</time><span aria-hidden="true">—</span><time dateTime="2026-01-19">19.01.2026</time></p>
            <div className="fine-rule" />
            <p className="hero-sentence">Entre tantas possibilidades de ser,<br />ele escolheu viver.</p>
            <div className="hero-actions"><a className="button button-gold" href="#vida">Conheça sua história</a><button className="listen-link" onClick={listen}><Volume2 size={18} strokeWidth={1.5} /> Ouvir com música</button></div>
          </div>
          <figure className="hero-chart">
            <button className="chart-button" onClick={() => setChart('birth')} aria-label="Ampliar mapa estelar do nascimento do Cris">
              <img src="/stars/sky-birth.svg" width={900} height={900} alt="Mapa calculado do céu de Cascavel em 18 de dezembro de 1988, às 11h00, horário de nascimento do Cris." fetchPriority="high" />
              <span className="chart-expand"><Maximize2 size={16} /> Explorar o céu</span>
            </button>
            <figcaption><span className="eyebrow">O CÉU DE QUANDO TUDO COMEÇOU</span><span>Cascavel, Paraná · 18 de dezembro de 1988 · 11h00</span><small>As estrelas daquele instante, mesmo sob a luz do dia.</small></figcaption>
          </figure>
        </div>
        <div className="container hero-foot"><span>HISTÓRIAS, FOTOGRAFIAS E SAUDADE</span><span className="hero-foot-line" /><a href="#vida">Um pouco de quem ele foi</a></div>
      </section>

      <section id="vida" className="about section-light" aria-labelledby="about-title">
        <div className="container about-grid">
          <div className="about-photo-wrap"><div className="about-frame"><img src="/images/2.jpeg" width={1080} height={1440} alt="Cris de camisa azul, ao ar livre, em uma noite iluminada." loading="lazy" /></div><div className="photo-handwriting">O jeito dele de estar no mundo.</div><span className="about-star" aria-hidden="true">✧</span></div>
          <div className="about-copy"><p className="eyebrow">MUITO PRAZER, CRIS.</p><h2 id="about-title">Ele topava<br /><em>a vida.</em></h2><p className="lead">Curioso por natureza.<br />Presente de coração inteiro.</p>{memorial.biography.map((paragraph, index) => <p key={index}>{paragraph}</p>)}<a className="underlined-link" href="#memorias">Conheça o Cris pelas histórias de quem o ama</a></div>
        </div>
        <div className="container interests"><div className="interests-heading"><span className="eyebrow">PEQUENAS PISTAS DE UM MUNDO INTEIRO</span><h3>O que fazia seus olhos brilharem.</h3></div><div className="interests-grid">{memorial.interests.map((interest, index) => { const Icon = interestIcons[index]; return <article key={interest.id}><Icon size={26} strokeWidth={1.15} /><h4>{interest.title}</h4><p>{interest.description}</p></article>; })}</div></div>
      </section>

      <QuoteCarousel quotes={carouselQuotes} onRead={key => { const source = stories.find(item => item.source_key === key); if (source) setStory(source); }} />

      <section id="fotografias" className="gallery-section section-dark" aria-labelledby="gallery-title">
        <div className="container"><div className="section-heading"><div><p className="eyebrow">INSTANTES QUE FICAM</p><h2 id="gallery-title">Fragmentos<br /><em>de uma vida.</em></h2></div><p>Um sorriso, um encontro, um dia qualquer.<br />O extraordinário também morava no simples.</p></div>
          <div className="photo-grid">{photos.slice(0, showAllPhotos ? photos.length : 5).map((photo, index) => <button key={photo.id} className={`photo-tile photo-${index}`} onClick={() => setPhotoIndex(index)} aria-label={`Ampliar fotografia: ${photo.caption}`}><img src={photo.src} alt={photo.alt} width={photo.width} height={photo.height} loading="lazy" style={{ objectPosition: photo.position }} /><span className="photo-overlay"><span>{photo.caption}</span><Maximize2 size={18} strokeWidth={1.4} /></span></button>)}</div>
          <div className="gallery-bottom"><span>{showAllPhotos ? '12 lembranças, guardadas com carinho.' : 'Cada fotografia abre uma lembrança.'}</span><button className="button button-outline" onClick={() => setShowAllPhotos(value => !value)} aria-expanded={showAllPhotos}>{showAllPhotos ? 'Ver menos fotografias' : 'Ver todas as 12 fotografias'}<Plus size={16} className={showAllPhotos ? 'rotated' : ''} /></button></div>
        </div>
      </section>

      <section id="memorias" className="memories-section section-light" aria-labelledby="memories-title">
        <div className="container"><div className="section-heading"><div><p className="eyebrow">NA VOZ DE QUEM O AMA</p><h2 id="memories-title">O Cris que<br /><em>vive em nós.</em></h2></div><div className="section-heading-aside"><p>Cada pessoa guarda uma versão dele.<br />Juntas, essas histórias o mantêm por perto.</p><a className="underlined-link" href="#compartilhar">Compartilhe a sua memória</a></div></div>
          {storiesLoading && <div className="loading-memories" role="status">Buscando as memórias…</div>}
          {!storiesLoading && storiesError && <div className="empty-state" role="status"><p>As memórias estão temporariamente indisponíveis.</p><p className="small-copy">{storiesError}</p><button className="button button-dark" onClick={() => void loadStories()}>Tentar novamente</button></div>}
          {!storiesLoading && !storiesError && stories.length === 0 && <div className="empty-state"><Heart size={26} /><p>Este espaço está pronto para receber lembranças.</p><a className="underlined-link" href="#compartilhar">Conte uma história do Cris</a></div>}
          {!storiesLoading && !storiesError && <div className="stories-grid">{stories.map(item => <article className="story-card" key={item.id}><span className="story-relationship">{item.relationship || 'Uma lembrança com carinho'}</span><h3>{item.title || `Uma memória de ${item.author}`}</h3><p className="story-excerpt">{item.body.length > 260 ? `${item.body.slice(0, 260).trimEnd()}…` : item.body}</p><div className="story-card-foot"><div className="author"><span className="author-initials" aria-hidden="true">{initials(item.author)}</span><span>{item.author}</span></div><button onClick={() => setStory(item)} aria-label={`Ler memória completa de ${item.author}`}>Ler memória <Plus size={14} /></button></div></article>)}</div>}
          {!storiesLoading && !storiesError && stories.length > 0 && <p className="memories-note">Palavras de quem viveu essas histórias. Textos preservados em sua forma original.</p>}
          {!storiesLoading && !storiesError && nextStoriesOffset !== null && <button className="button button-dark load-more" onClick={() => void loadMoreStories()} disabled={moreLoading}>{moreLoading ? 'Buscando mais memórias…' : 'Ler mais memórias'}</button>}
        </div>
      </section>

      <section id="musica" className="music-section" aria-labelledby="music-title"><div className="container music-layout"><div className="record" aria-hidden="true"><div className="record-label"><Compass size={38} /><span>PARA SEMPRE</span><em>Cris</em></div></div><div className="music-copy"><p className="eyebrow">A TRILHA SONORA DELE</p><h2 id="music-title">Algumas lembranças<br /><em>têm som.</em></h2><p>{memorial.music.description}</p><div className="featured-song"><Music2 size={23} strokeWidth={1.3} /><div><strong>{usingTut ? memorial.music.playlistName : 'As músicas do Cris'}</strong><span>{usingTut ? 'A playlist escolhida pela família' : 'A seleção de músicas do memorial'}</span></div></div><button className="button button-gold" onClick={listen}><Play size={15} fill="currentColor" />{usingTut ? 'Ouvir a playlist TUT' : 'Ouvir a seleção de músicas'}</button><p className="music-dedication">“Nothing Else Matters”, do Metallica, segue como a música que acompanhou a despedida.</p><p className="music-note">Toque no play do Spotify para ouvir. Você pode continuar explorando as memórias com o player aberto.</p></div></div></section>

      <section id="compartilhar" className="share-section section-light" aria-labelledby="share-title"><div className="container share-grid"><div className="share-copy"><p className="eyebrow">A HISTÓRIA CONTINUA COM VOCÊ</p><h2 id="share-title">Você também<br /><em>faz parte.</em></h2><p>Tem uma história com o Cris? Uma conversa que ficou, uma aventura, uma música que sempre faz você lembrar dele?</p><p>Não precisa encontrar as palavras perfeitas. Basta contar do seu jeito.</p><div className="share-note"><Heart size={27} strokeWidth={1.2} /><p>Cada lembrança é uma forma<br />de continuar perto.</p></div><p className="share-moderation">A família lê cada homenagem antes da publicação, com o cuidado que essas memórias merecem.</p></div><TributeForm config={config} error={configError} /></div></section>

      <section className="closing-section" aria-labelledby="closing-title"><div className="container closing-inner"><p className="eyebrow">19 DE JANEIRO DE 2026 · FOZ DO IGUAÇU, PR</p><h2 id="closing-title">O céu da sua <em>passagem.</em></h2><button className="closing-chart chart-button" onClick={() => setChart('passing')} aria-label="Ampliar mapa estelar da passagem do Cris"><img src="/stars/sky-farewell.svg" width={900} height={900} loading="lazy" alt="Posições calculadas das estrelas sobre Foz do Iguaçu em 19 de janeiro de 2026, às 17h45." /></button><p className="closing-chart-note">17h45 · Posições calculadas, mesmo sob a luz do dia.</p><div className="closing-rule" /><p className="closing-quote">Não existe partida para aqueles que permanecem<br />eternamente em nossos corações.</p><p className="closing-signature">Para sempre, Cris.</p><p className="closing-dates">18.12.1988 <span>✧</span> 19.01.2026</p></div></section>
    </main>

    <footer className="site-footer"><div className="container footer-inner"><a className="brand" href="#inicio"><Compass size={26} /><span>para sempre, <em>cris.</em></span></a><span>Feito de amor. Cuidado pela família.</span><div className="footer-links"><button onClick={() => setCreditsOpen(true)}>Sobre os mapas</button><button onClick={() => setPrivacyOpen(true)}>Privacidade</button><a href="/admin/">Área da família</a></div></div></footer>

    {musicLoaded && <aside className={`music-dock ${musicExpanded ? 'expanded' : ''}`} aria-label="Player de música"><div className="music-dock-header"><button onClick={() => setMusicExpanded(value => !value)} aria-expanded={musicExpanded}><Music2 size={18} /><span>{usingTut ? 'TUT · As músicas do Cris' : 'As músicas do Cris'}</span><span className="dock-action">{musicExpanded ? 'Recolher' : 'Abrir player'}</span></button><button className="icon-button" onClick={() => { setMusicLoaded(false); setMusicExpanded(false); }} aria-label="Parar a música e fechar o player"><X size={18} /></button></div><div className="music-dock-body" hidden={!musicExpanded}><p>Toque no play para ouvir.</p><iframe src={embed} title={usingTut ? 'Spotify — playlist TUT' : 'Spotify — as músicas do Cris'} width="100%" height={embedHeight} allowFullScreen loading="lazy" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" /><a href={playlistUrl} target="_blank" rel="noopener noreferrer">Abrir no Spotify</a><small>A reprodução disponível depende do Spotify e do acesso de cada visitante.</small></div></aside>}

    {story && <Dialog onClose={() => setStory(null)} label={`Memória de ${story.author}`} className="story-dialog"><p className="eyebrow">{story.relationship || 'COM CARINHO'}</p><h2>{story.title || 'Uma lembrança do Cris'}</h2><p className="dialog-byline">Por {story.author}</p><div className="story-full-text">{story.body}</div><StoryMedia story={story} /><div className="story-dialog-end"><Heart size={19} strokeWidth={1.2} /><span>Uma lembrança que permanece.</span></div></Dialog>}

    {photoIndex !== null && <Dialog onClose={() => setPhotoIndex(null)} label={photos[photoIndex].caption} className="photo-dialog"><img src={photos[photoIndex].src} alt={photos[photoIndex].alt} width={photos[photoIndex].width} height={photos[photoIndex].height} /><div className="photo-dialog-caption"><p>{photos[photoIndex].caption}</p><span>{photoIndex + 1} de {photos.length}</span></div><div className="photo-navigation"><button onClick={() => setPhotoIndex(value => value === null ? null : (value + photos.length - 1) % photos.length)}>Anterior</button><button onClick={() => setPhotoIndex(value => value === null ? null : (value + 1) % photos.length)}>Próxima</button></div></Dialog>}

    {chart && <Dialog onClose={() => setChart(null)} label={chart === 'birth' ? 'O céu do nascimento' : 'O céu da passagem'} className="chart-dialog"><p className="eyebrow">{chart === 'birth' ? 'O CÉU DE QUANDO TUDO COMEÇOU' : 'O CÉU DA SUA PASSAGEM'}</p><h2>{chart === 'birth' ? '18 de dezembro de 1988' : '19 de janeiro de 2026'}</h2><img src={chart === 'birth' ? '/stars/sky-birth.svg' : '/stars/sky-farewell.svg'} alt="Mapa estelar ampliado" width={900} height={900} /><p>{chart === 'birth' ? 'Cascavel, Paraná · 11h00 (UTC−02, horário de verão).' : 'Foz do Iguaçu, Paraná · 17h45 (UTC−03).'}</p><p className="chart-explanation">{chart === 'birth' ? 'O mapa foi calculado para as 11h00, horário de nascimento informado pela família. Era dia: as estrelas são representadas nas posições daquele instante, mesmo sem estarem visíveis à luz do Sol.' : 'O mapa representa as posições das estrelas às 17h45. A luz do dia não é simulada: as estrelas estão representadas mesmo quando não seriam visíveis a olho nu.'}</p><p className="chart-source">Catálogo HYG · Astronomy Engine · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a></p></Dialog>}

    {creditsOpen && <Dialog onClose={() => setCreditsOpen(false)} label="Sobre os mapas estelares" className="text-dialog"><p className="eyebrow">DOIS CÉUS, UMA VIDA</p><h2>Sobre os mapas.</h2><p>As estrelas destes mapas vêm do catálogo astronômico HYG. Suas posições foram calculadas para as coordenadas aproximadas de Cascavel e Foz do Iguaçu, considerando as datas, os horários e o fuso local.</p><h3>O nascimento</h3><p>18 de dezembro de 1988, às 11h00, em Cascavel, conforme o horário informado pela família. O cálculo considera o horário de verão vigente na época (UTC−02). Era dia: o mapa representa as posições das estrelas, não a visibilidade delas sob a luz do Sol.</p><h3>A passagem</h3><p>19 de janeiro de 2026, às 17h45, em Foz do Iguaçu (UTC−03). As estrelas são representadas mesmo sob a luz do dia. O mapa mostra posições astronômicas, não a visibilidade real naquele momento.</p><h3>Créditos</h3><p>Dados: <a href="https://github.com/astronexus/HYG-Database" target="_blank" rel="noopener noreferrer">HYG Database, David Nash / Astronexus</a>, sob licença <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a>. Mapas derivados sob a mesma licença. Cálculos com <a href="https://github.com/cosinekitty/astronomy" target="_blank" rel="noopener noreferrer">Astronomy Engine</a>, Don Cross, licença MIT. Traçados das constelações: <a href="https://github.com/ofrohn/d3-celestial" target="_blank" rel="noopener noreferrer">d3-celestial</a>, Olaf Frohn, licença BSD-3-Clause.</p></Dialog>}

    {privacyOpen && <Dialog onClose={() => setPrivacyOpen(false)} label="Privacidade e cuidado com as memórias" className="text-dialog"><p className="eyebrow">CUIDADO COM AS MEMÓRIAS</p><h2>Um espaço da família.</h2><p>Ao enviar uma homenagem, você autoriza a publicação do nome, da relação com o Cris e do texto que informou. A família analisa cada envio antes de publicá-lo e pode recusar, corrigir a pedido do autor ou retirar uma publicação.</p><p>Não é necessário criar uma conta nem informar e-mail. Compartilhe somente informações que você quer tornar públicas e evite dados pessoais de outras pessoas.</p><p>O memorial não usa anúncios nem ferramentas de análise de visitas. A proteção contra envios automáticos usa Cloudflare Turnstile quando o site está publicado. A área administrativa usa um cookie de sessão necessário para o acesso da família.</p><p>O player do Spotify só é carregado quando você escolhe ouvir música. A partir desse momento, o Spotify pode receber informações da conexão e aplicar suas próprias regras de privacidade e reprodução.</p><p>Se quiser corrigir ou retirar uma homenagem, fale com Eric ou com a família do Cris. Você também pode enviar esse pedido pelo formulário, mencionando o nome usado na publicação; pedidos assim são lidos pela família antes de qualquer publicação.</p></Dialog>}
  </>;
}
