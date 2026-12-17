import React, { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import io from 'socket.io-client';
import './App.css';

const apiUrl = (import.meta.env.VITE_API_URL || 'https://backsocket-2jc4.onrender.com').replace(/\/$/, '');
const socket = io(apiUrl, { autoConnect: false });
const base64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const bytes = (value) => Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
const auth = (token) => ({ headers: { Authorization: `Bearer ${token}` } });

// Link de convite completo: #/entrar/<slug>/<senha-da-sala>
// O fragmento nunca é enviado ao servidor. Ao ler um convite válido,
// limpamos o fragmento da barra de endereços na hora (replaceState),
// para a senha não ficar visível nem no histórico; slug e senha ficam
// só em memória até a pessoa autenticar e entrar na sala.
function inviteFromHash() {
  const match = window.location.hash.match(/^#\/entrar\/([^/]+)\/([^/]+)$/);
  if (!match) return null;
  try {
    const invite = { slug: decodeURIComponent(match[1]), password: decodeURIComponent(match[2]) };
    if (!invite.slug || !invite.password) return null;
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    return invite;
  } catch (_error) {
    return null;
  }
}

const initialInvite = inviteFromHash();

const translations = {
  pt: {
    title: 'Converse sem deixar a chave escapar.',
    subtitle: 'Crie uma conta para proteger sua identidade e suas salas.',
    nickname: 'Seu apelido',
    password: 'Senha',
    enter: 'Entrar',
    createAccount: 'Criar conta',
    registerPrompt: 'Ainda não tenho conta',
    loginPrompt: 'Já tenho uma conta',
    theme: 'Escolha o tema',
    language: 'Idioma',
    logout: 'Sair',
    protectedRoom: 'Sala protegida',
    roomMembers: 'Na sala',
    openRooms: 'Salas abertas',
    roomsAvailable: 'disponíveis',
    createRoom: 'Nova sala',
    roomName: 'Nome',
    roomId: 'Identificador',
    hiddenRoom: 'Sala invisível na lista',
    create: 'Criar sala',
    joinRoom: 'Entrar em',
    enterKey: 'Qual é a chave?',
    roomPassword: 'Senha da sala',
    chooseSpace: 'Escolha seu espaço.',
    blocked: 'Bloquear',
    unblocked: 'Desbloquear',
    deleteRoom: 'Apagar sala',
    deleteRoomTitle: 'Apagar esta sala?',
    deleteRoomDescription: 'Essa ação remove a sala e todas as mensagens do banco de dados.',
    confirmDelete: 'Apagar definitivamente',
    send: 'Enviar',
    encryptedMessage: 'Mensagem cifrada...',
    createdBy: 'criada por',
    ghostAlias: 'Alias fantasma',
    ghostDescription: 'Digite um nome alternativo para entrar em modo fantasma',
    roomPasswordLabel: 'Senha da sala',
    hiddenJoin: 'Entrar em sala invisível',
    hiddenJoinDescription: 'Use o identificador compartilhado pelo dono da sala.',
    hiddenRoomId: 'Identificador da sala',
    checkMembers: 'Verificar quem está na sala',
    checkingMembers: 'Verificando...',
    membersFound: 'Pessoas na sala',
    noMembers: 'Ninguém está na sala.',
    memberCheckError: 'Não foi possível verificar quem está na sala.',
    firstRoom: 'Crie a primeira sala.',
    genericError: 'Não foi possível autenticar.',
    roomListError: 'Não foi possível carregar as salas.',
    inviteTitle: 'Convite para a sala',
    inviteDescription: 'Crie sua conta ou entre para cair direto na sala.',
    copyInvite: 'Copiar link de convite',
    inviteCopied: 'Link copiado!',
  },
  en: {
    title: 'Talk without letting the key slip away.',
    subtitle: 'Create an account to protect your identity and your rooms.',
    nickname: 'Your nickname',
    password: 'Password',
    enter: 'Log in',
    createAccount: 'Create account',
    registerPrompt: 'I do not have an account yet',
    loginPrompt: 'I already have an account',
    theme: 'Choose the theme',
    language: 'Language',
    logout: 'Log out',
    protectedRoom: 'Protected room',
    roomMembers: 'In the room',
    openRooms: 'Open rooms',
    roomsAvailable: 'available',
    createRoom: 'New room',
    roomName: 'Name',
    roomId: 'Identifier',
    hiddenRoom: 'Hidden room from the list',
    create: 'Create room',
    joinRoom: 'Join',
    enterKey: 'What is the key?',
    roomPassword: 'Room password',
    chooseSpace: 'Choose your space.',
    blocked: 'Block',
    unblocked: 'Unblock',
    deleteRoom: 'Delete room',
    deleteRoomTitle: 'Delete this room?',
    deleteRoomDescription: 'This removes the room and all messages from the database.',
    confirmDelete: 'Delete permanently',
    send: 'Send',
    encryptedMessage: 'Encrypted message...',
    createdBy: 'created by',
    ghostAlias: 'Ghost alias',
    ghostDescription: 'Enter an alternate name to join in ghost mode',
    roomPasswordLabel: 'Room password',
    hiddenJoin: 'Join an invisible room',
    hiddenJoinDescription: 'Use the identifier shared by the room owner.',
    hiddenRoomId: 'Room identifier',
    checkMembers: 'Check who is in the room',
    checkingMembers: 'Checking...',
    membersFound: 'People in the room',
    noMembers: 'Nobody is in the room.',
    memberCheckError: 'Could not check who is in the room.',
    firstRoom: 'Create the first room.',
    genericError: 'Could not authenticate.',
    roomListError: 'Could not load rooms.',
    inviteTitle: 'Room invite',
    inviteDescription: 'Create your account or log in to land straight in the room.',
    copyInvite: 'Copy invite link',
    inviteCopied: 'Link copied!',
  },
};

// Design WhatsApp: o modo escuro é o padrão em todas as telas
// (entrada, salas, conversa e modais). A escolha fica salva no aparelho.
const themeOptions = {
  claro: { label: 'Claro', colorScheme: 'light', page: '#efeae2', paper: '#f0f2f5', surface: '#ffffff', header: '#f0f2f5', input: '#ffffff', message: '#ffffff', ink: '#111b21', muted: '#54656f', lime: '#d9fdd3', coral: '#008069', accentText: '#007a63', button: '#008069', buttonText: '#ffffff', error: '#b3261e', line: '#d1d7db', buttonHover: '#017c66' },
  escuro: { label: 'Escuro', colorScheme: 'dark', page: '#0b141a', paper: '#111b21', surface: '#202c33', header: '#202c33', input: '#2a3942', message: '#202c33', ink: '#e9edef', muted: '#aebac1', lime: '#005c4b', coral: '#00a884', accentText: '#25d366', button: '#00a884', buttonText: '#111b21', error: '#f2b8b5', line: '#2a3942', buttonHover: '#06cf9c' },
};

function ThemePicker({ theme, setTheme, label }) {
  return (
    <div className="theme-picker" aria-label={label}>
      {Object.entries(themeOptions).map(([id, item]) => (
        <button key={id} type="button" className={theme === id ? 'theme-button active' : 'theme-button'} aria-pressed={theme === id} onClick={() => setTheme(id)}>{item.label}</button>
      ))}
    </div>
  );
}

async function keyFor(password, room) {
  const source = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: new TextEncoder().encode(`ChatSocket:${room}`), iterations: 120000, hash: 'SHA-256' }, source, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

async function encrypt(key, text) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(text));
  return { ciphertext: base64(ciphertext), iv: base64(iv) };
}

async function decrypt(key, item) {
  try {
    return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(item.iv) }, key, bytes(item.ciphertext)));
  } catch (_error) {
    return '[mensagem protegida por outra senha]';
  }
}

export default function Chat() {
  const [token, setToken] = useState(localStorage.getItem('chat-token') || '');
  const [userId, setUserId] = useState(localStorage.getItem('chat-user-id') || '');
  const [nickName, setNickName] = useState(localStorage.getItem('chat-name') || '');
  const [accountMode, setAccountMode] = useState(initialInvite ? 'register' : 'login');
  const [accountPassword, setAccountPassword] = useState('');
  const [language, setLanguage] = useState('pt');
  const [theme, setTheme] = useState(() => (themeOptions[localStorage.getItem('chat-theme')] ? localStorage.getItem('chat-theme') : 'escuro'));
  const [room, setRoom] = useState(null);
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [hiddenRoomSlug, setHiddenRoomSlug] = useState('');
  const [rooms, setRooms] = useState([]);
  const [users, setUsers] = useState([]);
  const [messages, setMessages] = useState([]);
  const [form, setForm] = useState({ name: '', slug: '', password: '', hidden: false });
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [ghost, setGhost] = useState('');
  const [roomUsersPreview, setRoomUsersPreview] = useState(null);
  const [deleteRoomOpen, setDeleteRoomOpen] = useState(false);
  const [deletionPassword, setDeletionPassword] = useState('');
  const [deletingRoom, setDeletingRoom] = useState(false);
  const [checkingMembers, setCheckingMembers] = useState(false);
  const [invite, setInvite] = useState(initialInvite);
  const [roomSecret, setRoomSecret] = useState('');
  const [inviteCopied, setInviteCopied] = useState(false);
  const [error, setError] = useState('');
  const keyRef = useRef(null);
  const inviteAttemptRef = useRef(false);
  const currentTheme = themeOptions[theme] || themeOptions.escuro;
  const strings = translations[language] || translations.pt;
  const themeStyle = { '--page': currentTheme.page, '--paper': currentTheme.paper, '--surface': currentTheme.surface, '--header': currentTheme.header, '--input': currentTheme.input, '--message': currentTheme.message, '--ink': currentTheme.ink, '--muted': currentTheme.muted, '--lime': currentTheme.lime, '--coral': currentTheme.coral, '--accent-text': currentTheme.accentText, '--button': currentTheme.button, '--button-text': currentTheme.buttonText, '--line': currentTheme.line, '--button-hover': currentTheme.buttonHover, '--error': currentTheme.error, colorScheme: currentTheme.colorScheme };

  // Tema vale para a página inteira, não só para o <main>: fundo do body,
  // barras de rolagem e controles nativos acompanham o modo escolhido.
  useEffect(() => {
    localStorage.setItem('chat-theme', theme);
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = currentTheme.colorScheme;
    document.body.style.background = currentTheme.page;
    document.body.style.color = currentTheme.ink;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', currentTheme.paper);
  }, [theme, currentTheme]);

  const loadRooms = async (currentToken = token) => {
    try {
      setRooms((await axios.get(`${apiUrl}/rooms`, auth(currentToken))).data);
    } catch (_error) {
      setError(strings.roomListError);
    }
  };

  useEffect(() => {
    if (token) {
      axios.get(`${apiUrl}/rooms`, auth(token))
        .then((response) => setRooms(response.data))
        .catch(() => setError(strings.roomListError));
    }
  }, [token, strings.roomListError]);

  useEffect(() => {
    const receiveMessage = async (item) => {
      const text = await decrypt(keyRef.current, item);
      setMessages((current) => [...current, { ...item, text }]);
    };

    socket.on('message', receiveMessage);
    socket.on('usersOn', setUsers);

    return () => {
      socket.off('message', receiveMessage);
      socket.off('usersOn', setUsers);
    };
  }, []);

  const login = async (event) => {
    event.preventDefault();
    setError('');
    try {
      const result = (await axios.post(`${apiUrl}/auth/${accountMode}`, { nickName, password: accountPassword })).data;
      localStorage.setItem('chat-token', result.token);
      localStorage.setItem('chat-name', result.nickName);
      localStorage.setItem('chat-user-id', result.userId);
      setToken(result.token);
      setUserId(result.userId);
      setNickName(result.nickName);
      setAccountPassword('');
    } catch (caught) {
      setError(caught.response?.data?.error || strings.genericError);
    }
  };

  const createRoom = async (event) => {
    event.preventDefault();
    setError('');
    try {
      await axios.post(`${apiUrl}/rooms`, form, auth(token));
      setForm({ name: '', slug: '', password: '', hidden: false });
      loadRooms();
    } catch (caught) {
      setError(caught.response?.data?.error || 'Não foi possível criar a sala.');
    }
  };

  const join = async (selectedRoomItem, secret = password, ghostSecret = ghost, fromInvite = false) => {
    setError('');
    // Convite inválido (senha errada ou sala inexistente): cai no fluxo
    // manual, com o slug já preenchido, sem tentar de novo sozinho.
    const inviteFallback = () => {
      if (!fromInvite) return;
      setInvite(null);
      setHiddenRoomSlug(selectedRoomItem.slug);
      setSelectedRoom({ slug: selectedRoomItem.slug, name: selectedRoomItem.slug });
    };
    try {
      const verification = (await axios.post(`${apiUrl}/rooms/${selectedRoomItem.slug}/verify`, { password: secret }, auth(token))).data;
      const key = await keyFor(secret, selectedRoomItem.slug);
      const history = (await axios.get(`${apiUrl}/`, { ...auth(verification.accessToken), params: { room: selectedRoomItem.slug } })).data.reverse();

      socket.connect();
      socket.emit('joinRoom', { room: selectedRoomItem.slug, nickName, userId, token, accessToken: verification.accessToken, ghost: ghostSecret }, async (result) => {
        if (!result?.ok) {
          inviteFallback();
          return setError(result?.error || 'Entrada recusada.');
        }
        keyRef.current = key;
        setRoomSecret(secret);
        setInvite(null);
        setRoom({ ...selectedRoomItem, currentName: result.nickName });
        setSelectedRoom(null);
        setPassword('');
        setMessages(await Promise.all(history.map(async (item) => ({ ...item, text: await decrypt(key, item) }))));
      });
    } catch (caught) {
      inviteFallback();
      setError(caught.response?.data?.error || 'Senha incorreta ou sala indisponível.');
    }
  };

  // Convite completo: assim que a pessoa autentica (ou já estava logada),
  // entra direto na sala do link, uma única vez.
  useEffect(() => {
    if (!invite || !token || room || inviteAttemptRef.current) return;
    inviteAttemptRef.current = true;
    join({ slug: invite.slug, name: invite.slug }, invite.password, '', true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invite, token, room]);

  // Link de convite colado com a página já aberta também funciona.
  useEffect(() => {
    const onHashChange = () => {
      const nextInvite = inviteFromHash();
      if (!nextInvite) return;
      inviteAttemptRef.current = false;
      setInvite(nextInvite);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const copyInvite = async () => {
    const link = `${window.location.origin}${window.location.pathname}#/entrar/${encodeURIComponent(room.slug)}/${encodeURIComponent(roomSecret)}`;
    try {
      await navigator.clipboard.writeText(link);
    } catch (_error) {
      const helper = document.createElement('textarea');
      helper.value = link;
      document.body.appendChild(helper);
      helper.select();
      document.execCommand('copy');
      helper.remove();
    }
    setInviteCopied(true);
    window.setTimeout(() => setInviteCopied(false), 2500);
  };

  const checkRoomMembers = (selectedRoomItem) => {
    setCheckingMembers(true);
    setRoomUsersPreview(null);
    setError('');
    socket.connect();

    const timeout = window.setTimeout(() => {
      socket.disconnect();
      setCheckingMembers(false);
      setError(strings.memberCheckError);
    }, 5000);

    socket.emit('getRoomUsers', { room: selectedRoomItem.slug, token }, (result) => {
      window.clearTimeout(timeout);
      socket.disconnect();
      setCheckingMembers(false);
      if (!result?.ok) return setError(result?.error || strings.memberCheckError);
      setRoomUsersPreview(result.users || []);
    });
  };

  const send = async (event) => {
    event.preventDefault();
    if (!message.trim() || !keyRef.current) return;

    socket.emit('message', await encrypt(keyRef.current, message.trim()), (result) => {
      if (result?.ok) {
        setMessage('');
      } else {
        setError(result?.error || 'Mensagem não enviada.');
      }
    });
  };

  const exit = () => {
    socket.emit('userExit');
    socket.disconnect();
    keyRef.current = null;
    setRoomSecret('');
    setInviteCopied(false);
    setRoom(null);
    setMessages([]);
    setUsers([]);
  };

  const toggleBlock = async () => {
    await axios.patch(`${apiUrl}/rooms/${room.slug}`, { blocked: !room.blocked }, auth(token));
    setRoom({ ...room, blocked: !room.blocked });
    loadRooms();
  };

  const deleteRoom = async (event) => {
    event.preventDefault();
    setDeletingRoom(true);
    setError('');
    try {
      await axios.delete(`${apiUrl}/rooms/${room.slug}`, { ...auth(token), data: { password: deletionPassword } });
      exit();
      setDeleteRoomOpen(false);
      setDeletionPassword('');
      loadRooms();
    } catch (caught) {
      setError(caught.response?.data?.error || 'Não foi possível apagar a sala.');
    } finally {
      setDeletingRoom(false);
    }
  };

  if (!token) {
    return (
      <main className="entry-page" style={themeStyle}>
        <section className="entry-panel">
          <div className="toolbar-top">
            <div className="language-switch" aria-label={strings.language}>
              <button type="button" className={language === 'pt' ? 'lang-button active' : 'lang-button'} onClick={() => setLanguage('pt')}>PT</button>
              <button type="button" className={language === 'en' ? 'lang-button active' : 'lang-button'} onClick={() => setLanguage('en')}>EN</button>
            </div>
            <ThemePicker theme={theme} setTheme={setTheme} label={strings.theme} />
          </div>
          <p className="eyebrow">CHATSOCKET / PRIVATE ROOMS</p>
          <h1>{strings.title}</h1>
          <p className="intro">{strings.subtitle}</p>
          {invite && <p className="intro"><strong>{strings.inviteTitle}: #{invite.slug}</strong><br />{strings.inviteDescription}</p>}
          <form className="entry-form" onSubmit={login}>
            <label>{strings.nickname}<input value={nickName} onChange={(event) => setNickName(event.target.value)} minLength="2" maxLength="30" required /></label>
            <label>{strings.password}<input type="password" value={accountPassword} onChange={(event) => setAccountPassword(event.target.value)} minLength="8" required /></label>
            {error && <p className="error">{error}</p>}
            <button className="primary-button">{accountMode === 'login' ? strings.enter : strings.createAccount}</button>
          </form>
          <button className="quiet-button account-toggle" onClick={() => { setAccountMode(accountMode === 'login' ? 'register' : 'login'); setError(''); }}>
            {accountMode === 'login' ? strings.registerPrompt : strings.loginPrompt}
          </button>
        </section>
      </main>
    );
  }

  if (room) {
    return (
      <main className="chat-page" style={themeStyle}>
        <header className="chat-header">
          <div><p className="eyebrow">{strings.protectedRoom}</p><h1>#{room.slug}</h1></div>
          <div className="header-actions">
            <ThemePicker theme={theme} setTheme={setTheme} label={strings.theme} />
            {roomSecret && <button className="quiet-button" onClick={copyInvite}>{inviteCopied ? strings.inviteCopied : strings.copyInvite}</button>}
            {room.ownerId === userId && <><button className="quiet-button" onClick={toggleBlock}>{room.blocked ? strings.unblocked : strings.blocked}</button><button className="danger-button" onClick={() => setDeleteRoomOpen(true)}>{strings.deleteRoom}</button></>}
            <button className="quiet-button" onClick={exit}>{strings.logout}</button>
          </div>
        </header>
        <div className="chat-layout">
          <aside className="users-panel">
            <h2>{strings.roomMembers} <span>{users.length}</span></h2>
            {users.map((user) => <div className="user" key={user}><i />{user}</div>)}
          </aside>
          <section className="conversation">
            <div className="messages" aria-live="polite">
              {messages.map((item, index) => (
                <article className={item.nickName === room.currentName ? 'message own' : 'message'} key={`${item.time}-${index}`}>
                  <div><strong>{item.nickName}</strong><time>{new Date(item.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time></div>
                  <p>{item.text}</p>
                </article>
              ))}
            </div>
            <form className="message-form" onSubmit={send}>
              <input value={message} onChange={(event) => setMessage(event.target.value)} placeholder={strings.encryptedMessage} maxLength="2000" />
              <button className="primary-button">{strings.send}</button>
            </form>
            {error && <p className="error">{error}</p>}
          </section>
        </div>
        {deleteRoomOpen && (
          <div className="modal-backdrop">
            <form className="join-modal delete-modal" onSubmit={deleteRoom}>
              <button type="button" className="modal-close" onClick={() => setDeleteRoomOpen(false)}>×</button>
              <p className="eyebrow">#{room.slug}</p>
              <h2>{strings.deleteRoomTitle}</h2>
              <p>{strings.deleteRoomDescription}</p>
              <input autoFocus type="password" value={deletionPassword} onChange={(event) => setDeletionPassword(event.target.value)} minLength="8" placeholder={strings.roomPasswordLabel} required />
              <button className="danger-button" disabled={deletingRoom}>{deletingRoom ? '...' : strings.confirmDelete}</button>
              {error && <p className="error">{error}</p>}
            </form>
          </div>
        )}
      </main>
    );
  }

  return (
    <main className="rooms-page" style={themeStyle}>
      <header className="rooms-header">
        <div><p className="eyebrow">CHATSOCKET / {nickName.toUpperCase()}</p><h1>{strings.chooseSpace}</h1></div>
        <div className="header-actions">
          <ThemePicker theme={theme} setTheme={setTheme} label={strings.theme} />
          <button className="quiet-button" onClick={() => { const savedTheme = localStorage.getItem('chat-theme'); localStorage.clear(); if (savedTheme) localStorage.setItem('chat-theme', savedTheme); setToken(''); }}>{strings.logout}</button>
        </div>
      </header>
      <div className="rooms-grid">
        <section>
          <div className="section-heading">
            <h2>{strings.openRooms}</h2>
            <span>{rooms.length} {strings.roomsAvailable}</span>
          </div>
          {rooms.length ? rooms.map((item) => (
            <button className="room-card" key={item.slug} onClick={() => { setSelectedRoom(item); setPassword(''); }}>
              <strong>{item.name}</strong>
              <small>#{item.slug} · {strings.createdBy} {item.owner}</small>
            </button>
          )) : <p className="muted">{strings.firstRoom}</p>}
          <form className="hidden-join" onSubmit={(event) => {
            event.preventDefault();
            const slug = hiddenRoomSlug.trim();
            if (!slug) return;
            setSelectedRoom({ slug, name: slug });
            setPassword('');
          }}>
            <h2>{strings.hiddenJoin}</h2>
            <p>{strings.hiddenJoinDescription}</p>
            <input value={hiddenRoomSlug} onChange={(event) => setHiddenRoomSlug(event.target.value)} placeholder={strings.hiddenRoomId} required />
            <button className="quiet-button">{strings.joinRoom}</button>
          </form>
        </section>
        <section className="create-panel">
          <h2>{strings.createRoom}</h2>
          <form className="entry-form" onSubmit={createRoom}>
            <label>{strings.roomName}<input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required /></label>
            <label>{strings.roomId}<input value={form.slug} onChange={(event) => setForm({ ...form, slug: event.target.value })} placeholder={language === 'pt' ? 'minha-sala' : 'my-room'} required /></label>
            <label>{strings.password}<input type="password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} minLength="8" required /></label>
            <label className="check"><input type="checkbox" checked={form.hidden} onChange={(event) => setForm({ ...form, hidden: event.target.checked })} /> {strings.hiddenRoom}</label>
            <button className="primary-button">{strings.create}</button>
          </form>
        </section>
      </div>

      {selectedRoom && (
        <div className="modal-backdrop">
          <form className="join-modal" onSubmit={(event) => { event.preventDefault(); join(selectedRoom); }}>
            <button type="button" className="modal-close" onClick={() => setSelectedRoom(null)}>×</button>
            <p className="eyebrow">{strings.joinRoom} #{selectedRoom.slug}</p>
            <h2>{strings.enterKey}</h2>
            <input autoFocus type="password" value={password} onChange={(event) => setPassword(event.target.value)} minLength="8" placeholder={strings.roomPasswordLabel} required />
            {error && <p className="error">{error}</p>}
            <button type="button" className="quiet-button member-check-button" onClick={() => checkRoomMembers(selectedRoom)} disabled={checkingMembers}>
              {checkingMembers ? strings.checkingMembers : strings.checkMembers}
            </button>
            {roomUsersPreview && (
              <div className="members-preview">
                <strong>{strings.membersFound} ({roomUsersPreview.length})</strong>
                {roomUsersPreview.length ? roomUsersPreview.map((user) => <span key={user}>{user}</span>) : <span>{strings.noMembers}</span>}
              </div>
            )}
            <label className="ghost-field">
              <input type="text" value={ghost} onChange={(event) => setGhost(event.target.value)} maxLength="30" placeholder={strings.ghostAlias} />
              {strings.ghostDescription}
            </label>
            <button className="primary-button">{strings.enter}</button>
          </form>
        </div>
      )}
    </main>
  );
}
