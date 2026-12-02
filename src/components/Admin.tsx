'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Check, Download, Heart, LogOut, Pencil, RefreshCw, ShieldCheck, X } from 'lucide-react';
import { api, DEFAULT_SPOTIFY_URL, jsonRequest, messageFrom, spotifyEmbed, type SiteConfig, type Story } from '@/lib/client';
import Compass from './Compass';
import Dialog from './Dialog';

type Status = 'pending' | 'approved' | 'rejected';
type PageResult = { posts: Story[]; hasMore: boolean; nextOffset: number | null };
const statusLabels: Record<Status, string> = { pending: 'Para ler', approved: 'Publicadas', rejected: 'Não publicadas' };

export default function Admin() {
  const [ready, setReady] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [config, setConfig] = useState<SiteConfig | null>(null);
  const [activeTab, setActiveTab] = useState<Status>('pending');
  const [posts, setPosts] = useState<Story[]>([]);
  const [nextOffset, setNextOffset] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<string | number | null>(null);
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);
  const [loginError, setLoginError] = useState('');
  const [editing, setEditing] = useState<Story | null>(null);
  const [deleting, setDeleting] = useState<Story | null>(null);
  const [playlist, setPlaylist] = useState('');
  const [newBodyLength, setNewBodyLength] = useState(0);

  const fetchPosts = useCallback(async (status: Status, offset = 0) => {
    setLoading(true);
    if (offset === 0) setPosts([]);
    try {
      const result = await api<PageResult>(`/api/admin/posts?status=${status}&offset=${offset}`);
      setPosts(previous => offset ? [...previous, ...result.posts] : result.posts);
      setNextOffset(result.nextOffset);
    } catch (cause) { setNotice({ text: messageFrom(cause), error: true }); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    let live = true;
    Promise.allSettled([api<SiteConfig>('/api/config'), api<{ authenticated: boolean }>('/api/auth/me')]).then(results => {
      if (!live) return;
      if (results[0].status === 'fulfilled') { setConfig(results[0].value); setPlaylist(results[0].value.playlistUrl || ''); }
      if (results[1].status === 'fulfilled') setAuthenticated(results[1].value.authenticated);
      else setLoginError(messageFrom(results[1].reason));
      setReady(true);
    });
    return () => { live = false; };
  }, []);

  useEffect(() => { if (authenticated) void fetchPosts(activeTab); }, [authenticated, activeTab, fetchPosts]);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setLoginError(''); setBusy('login');
    const form = event.currentTarget;
    try {
      const password = new FormData(form).get('password');
      await api('/api/auth/login', jsonRequest({ password }));
      form.reset(); setAuthenticated(true);
      const settings = await api<SiteConfig>('/api/config'); setConfig(settings); setPlaylist(settings.playlistUrl || '');
    } catch (cause) { setLoginError(messageFrom(cause)); }
    finally { setBusy(null); }
  }

  async function logout() {
    setBusy('logout');
    try { await api('/api/auth/logout', jsonRequest({})); setAuthenticated(false); setPosts([]); setNotice(null); }
    catch (cause) { setNotice({ text: messageFrom(cause), error: true }); }
    finally { setBusy(null); }
  }

  async function action(post: Story, change: 'approve' | 'reject' | 'delete') {
    if (busy !== null) return;
    setBusy(post.id); setNotice(null);
    try {
      await api(`/api/admin/posts/${post.id}/${change}`, jsonRequest({}));
      setDeleting(null);
      setNotice({ text: change === 'approve' ? `A memória de ${post.author} foi publicada.` : change === 'reject' ? `A memória de ${post.author} está guardada somente na área da família.` : 'A memória foi excluída.' });
      await fetchPosts(activeTab);
    } catch (cause) { setNotice({ text: messageFrom(cause), error: true }); }
    finally { setBusy(null); }
  }

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy !== null) return;
    const form = event.currentTarget; setBusy('create'); setNotice(null);
    try {
      await api('/api/admin/tributes', { method: 'POST', body: new FormData(form) });
      form.reset(); setNewBodyLength(0); setNotice({ text: 'Sua memória foi publicada no memorial.' });
      if (activeTab === 'approved') await fetchPosts('approved'); else setActiveTab('approved');
    } catch (cause) { setNotice({ text: messageFrom(cause), error: true }); }
    finally { setBusy(null); }
  }

  async function update(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!editing || busy !== null) return;
    const data = new FormData(event.currentTarget); setBusy(editing.id); setNotice(null);
    try {
      await api(`/api/admin/posts/${editing.id}`, jsonRequest({ author: data.get('author'), relationship: data.get('relationship'), title: data.get('title'), body: data.get('body'), display_order: Number(data.get('display_order')) }, 'PATCH'));
      setEditing(null); setNotice({ text: 'As alterações foram salvas.' }); await fetchPosts(activeTab);
    } catch (cause) { setNotice({ text: messageFrom(cause), error: true }); }
    finally { setBusy(null); }
  }

  async function savePlaylist(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy !== null) return;
    setBusy('spotify'); setNotice(null);
    try {
      await api('/api/admin/spotify', jsonRequest({ playlist }));
      const settings = await api<SiteConfig>('/api/config'); setConfig(settings); setPlaylist(settings.playlistUrl);
      setNotice({ text: playlist.trim() ? 'A seleção de músicas foi atualizada.' : 'O memorial voltou a usar a playlist TUT.' });
    } catch (cause) { setNotice({ text: messageFrom(cause), error: true }); }
    finally { setBusy(null); }
  }

  async function backup() {
    if (busy !== null) return; setBusy('backup'); setNotice(null);
    try {
      const data = await api('/api/admin/export');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob); const link = document.createElement('a');
      link.href = url; link.download = `memorias-do-cris-${new Date().toISOString().slice(0, 10)}.json`; document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
      setNotice({ text: 'O arquivo de backup foi preparado para download. Guarde-o em um lugar seguro.' });
    } catch (cause) { setNotice({ text: messageFrom(cause), error: true }); }
    finally { setBusy(null); }
  }

  return <div className="admin-page">
    <header className="admin-header"><div className="container"><a href="/" className="brand"><Compass size={30} /><span>para sempre, <em>cris.</em></span></a><a href="/">Ver o memorial</a></div></header>
    <main className="container admin-main"><p className="eyebrow">ÁREA DA FAMÍLIA</p><h1>Cuidar das memórias.</h1><p className="admin-intro">Um espaço para ler cada homenagem com calma, escolher o que vai para o memorial e acrescentar as suas próprias histórias.</p>
      {!ready && <p className="admin-spinner" role="status">Preparando seu acesso…</p>}
      {ready && !authenticated && <form className="admin-login" onSubmit={login}>
        <ShieldCheck size={28} color="#9b8562" strokeWidth={1.4} />
        <label htmlFor="admin-password" style={{ marginTop: 20 }}>Chave de acesso<input id="admin-password" name="password" type="password" required maxLength={256} autoComplete="current-password" placeholder="Cole sua chave de acesso" /></label>
        {loginError && <p className="form-error" role="alert">{loginError}</p>}
        {config && !config.adminConfigured && <p className="admin-warning">Seu acesso ainda precisa ser configurado. Na pasta do projeto, abra <strong>INICIAR.bat</strong> ou execute <code>npm run setup</code>. A chave é criada no seu computador.</p>}
        <button className="button button-dark" disabled={busy === 'login' || (!!config && !config.adminConfigured)}>{busy === 'login' ? 'Entrando…' : 'Entrar para cuidar das memórias'}</button>
        <p className="admin-login-note">Este acesso é exclusivo da família. Quem visita o memorial pode enviar lembranças sem criar uma conta.</p>
      </form>}

      {ready && authenticated && <>
        {config?.localMode && <p className="local-note admin-local">Versão local: estas alterações ficam salvas neste computador. O memorial publicado tem seu próprio banco de dados.</p>}
        {notice && <div className={`admin-message ${notice.error ? 'error' : ''}`} role={notice.error ? 'alert' : 'status'}>{notice.text}</div>}
        <div className="admin-toolbar"><div className="admin-tabs" role="tablist" aria-label="Situação das homenagens">{(['pending', 'approved', 'rejected'] as Status[]).map(status => <button id={`tab-${status}`} key={status} role="tab" aria-selected={activeTab === status} aria-controls="admin-stories" onClick={() => { setActiveTab(status); setNotice(null); }}>{statusLabels[status]}</button>)}</div><div className="admin-toolbar-actions"><button className="button button-light" onClick={() => void fetchPosts(activeTab)} disabled={loading}><RefreshCw size={15} /> Atualizar</button><button className="button button-light" onClick={() => void logout()} disabled={busy !== null}><LogOut size={15} /> Sair</button></div></div>
        <section id="admin-stories" role="tabpanel" aria-labelledby={`tab-${activeTab}`}>
          {loading && <p className="admin-spinner" role="status">Carregando as memórias…</p>}
          {!loading && posts.length === 0 && <div className="empty-state"><Heart size={25} strokeWidth={1.3} /><p>{activeTab === 'pending' ? 'Nenhuma memória aguardando sua leitura.' : activeTab === 'approved' ? 'Ainda não há memórias publicadas.' : 'Nenhuma memória guardada nesta seção.'}</p></div>}
          <div className="admin-grid">{posts.map(post => <article className="admin-story" key={post.id}>
            <div className="admin-story-top"><div><p className="admin-story-author">{post.author}</p><p className="admin-story-meta">{post.relationship || 'Relação não informada'}{post.is_original ? ' · Relato original' : ''}</p></div><span className={`status-pill status-${post.status}`}>{post.status === 'pending' ? 'Aguardando leitura' : post.status === 'approved' ? 'No memorial' : 'Só para a família'}</span></div>
            <h3>{post.title || 'Uma lembrança do Cris'}</h3><div className="admin-story-body">{post.body}</div>
            {!!post.media?.length && <div className="story-media">{post.media.map(item => item.type === 'image' ? <a href={item.url} key={item.id} target="_blank" rel="noopener noreferrer"><img src={item.url} alt={item.filename} loading="lazy" /></a> : <video key={item.id} src={item.url} controls preload="none" />)}</div>}
            <div className="admin-story-actions">
              {post.status !== 'approved' && <button className="button button-dark" onClick={() => void action(post, 'approve')} disabled={busy !== null}><Check size={14} /> Publicar</button>}
              {post.status !== 'rejected' && <button className="button button-light" onClick={() => void action(post, 'reject')} disabled={busy !== null}><X size={14} />{post.status === 'approved' ? 'Retirar do memorial' : 'Não publicar'}</button>}
              <button className="button button-light" onClick={() => setEditing(post)} disabled={busy !== null}><Pencil size={14} /> Editar</button>
              {!post.is_original && <button className="button button-danger" onClick={() => setDeleting(post)} disabled={busy !== null}>Excluir</button>}
            </div>
          </article>)}</div>
          {nextOffset !== null && <button className="button button-dark load-more" onClick={() => void fetchPosts(activeTab, nextOffset)} disabled={loading}>Carregar mais memórias</button>}
        </section>

        <div className="admin-panels"><section className="admin-panel"><h2>Escrever uma memória.</h2><p>Uma publicação sua aparece diretamente no memorial. Escreva no seu tempo.</p>
          <form onSubmit={create}><div className="form-row"><label>Nome de quem assina<input name="author" defaultValue="Eric" autoComplete="name" required minLength={2} maxLength={120} /></label><label>Relação com o Cris<input name="relationship" defaultValue="Irmão" maxLength={100} /></label></div><label>Título <span className="optional">(opcional)</span><input name="title" maxLength={140} /></label><label>Memória<textarea name="body" required minLength={15} maxLength={10000} rows={8} onChange={event => setNewBodyLength(event.target.value.length)} /></label><p className="character-count">{newBodyLength.toLocaleString('pt-BR')} / 10.000 caracteres</p><label className="consent"><input type="checkbox" name="pin_as_third" value="yes" /><span>Colocar esta memória em terceiro lugar, depois de Cleudes e Anna.</span></label>{config?.mediaEnabled && <label>Fotografia <span className="optional">(opcional)</span><input type="file" name="media" accept="image/jpeg,image/png,image/webp" className="file-input" /></label>}<button className="button button-dark" disabled={busy !== null}>{busy === 'create' ? 'Publicando…' : 'Publicar no memorial'}<Heart size={16} /></button></form>
        </section><section className="admin-panel"><h2>As músicas do Cris.</h2><p>Cole o link público de uma playlist da sua conta do Spotify. Você também pode escolher uma música, um álbum ou um artista.</p><form onSubmit={savePlaylist}><label>Link do Spotify<input type="url" value={playlist} onChange={event => setPlaylist(event.target.value)} maxLength={400} placeholder="https://open.spotify.com/playlist/…" /></label><p className="admin-login-note">Deixe vazio para usar a playlist TUT, escolhida pela família.</p><button className="button button-dark" disabled={busy !== null}>{busy === 'spotify' ? 'Salvando…' : 'Salvar seleção de músicas'}</button></form>
          <div className="admin-setting-status">{spotifyEmbed(playlist || DEFAULT_SPOTIFY_URL) ? <a className="inline-link" href={playlist || DEFAULT_SPOTIFY_URL} target="_blank" rel="noopener noreferrer">Conferir a seleção no Spotify</a> : 'Confira se o endereço foi copiado do Spotify.'}</div>
          <div className="admin-backup"><h3>Guardar uma cópia.</h3><p>Exporte todos os relatos e as configurações para um arquivo. As fotografias originais também estão guardadas na pasta do projeto.</p><button className="button button-light" onClick={() => void backup()} disabled={busy !== null}><Download size={16} />{busy === 'backup' ? 'Preparando…' : 'Baixar backup dos relatos'}</button>{config?.mediaEnabled && <p className="admin-login-note">Fotos enviadas por visitantes precisam de uma cópia separada do armazenamento.</p>}</div>
          {config && !config.submissionsEnabled && <p className="admin-warning">O formulário público está desativado até concluir a proteção de envios. Consulte o guia de publicação que acompanha o projeto.</p>}
        </section></div>
      </>}
    </main>

    {editing && <Dialog onClose={() => { if (busy === null) setEditing(null); }} label={`Editar memória de ${editing.author}`} className="edit-dialog"><p className="eyebrow">CUIDADO COM AS PALAVRAS</p><h2>Editar memória.</h2><form className="edit-form" onSubmit={update}><div className="form-row"><label>Autor<input name="author" defaultValue={editing.author} required minLength={2} maxLength={120} /></label><label>Relação com o Cris<input name="relationship" defaultValue={editing.relationship} maxLength={100} /></label></div><label>Título<input name="title" defaultValue={editing.title} maxLength={140} /></label><label>Memória<textarea name="body" defaultValue={editing.body} required minLength={15} maxLength={10000} /></label><label>Posição no memorial<input name="display_order" type="number" min={0} max={100000} step={1} defaultValue={editing.display_order ?? 1000} required /></label><p className="admin-login-note">Números menores aparecem primeiro. Cleudes: 10. Anna: 20. Seu relato: 30. Novas contribuições: 1000.</p>{notice?.error && <p className="form-error" role="alert">{notice.text}</p>}<div className="button-group"><button type="button" className="button button-light" onClick={() => setEditing(null)} disabled={busy !== null}>Cancelar</button><button className="button button-dark" disabled={busy !== null}>{busy === editing.id ? 'Salvando…' : 'Salvar alterações'}</button></div></form></Dialog>}
    {deleting && <Dialog onClose={() => { if (busy === null) setDeleting(null); }} label="Confirmar exclusão da memória" className="confirm-dialog"><h2>Excluir esta memória?</h2><p>A memória de <strong>{deleting.author}</strong> será apagada. Para apenas tirá-la do site e preservá-la no painel, escolha “Não publicar” ou “Retirar do memorial”.</p>{notice?.error && <p className="form-error" role="alert">{notice.text}</p>}<div className="button-group"><button className="button button-light" onClick={() => setDeleting(null)} disabled={busy !== null}>Manter memória</button><button className="button button-danger" onClick={() => void action(deleting, 'delete')} disabled={busy !== null}>{busy === deleting.id ? 'Excluindo…' : 'Excluir definitivamente'}</button></div></Dialog>}
  </div>;
}
