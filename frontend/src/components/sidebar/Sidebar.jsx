import React, { useEffect, useRef, useState } from 'react';
import { IoSettingsOutline } from 'react-icons/io5';
import SearchInput from './SearchInput.jsx';
import Conversations from './Conversations.jsx';
import LogoutButton from './LogoutButton.jsx';
import toast from 'react-hot-toast';

const sentColors = [
  { name: 'Violet', value: '#a78bfa' },
  { name: 'Pink', value: '#f472b6' },
  { name: 'Blue', value: '#60a5fa' },
  { name: 'Lime', value: '#a3e635' },
];
const receivedColors = [
  { name: 'Cyan', value: '#22d3ee' },
  { name: 'Mint', value: '#34d399' },
  { name: 'Rose', value: '#fb7185' },
  { name: 'Amber', value: '#fbbf24' },
];

const Sidebar = () => {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem('chat-theme') || 'dark');
  const [sentColor, setSentColor] = useState(() => localStorage.getItem('chat-sent-color') || sentColors[0].value);
  const [receivedColor, setReceivedColor] = useState(() => localStorage.getItem('chat-received-color') || receivedColors[0].value);
  const [adminPassword, setAdminPassword] = useState('');
  const [adminPasswordOpen, setAdminPasswordOpen] = useState(false);
  const [adminBusy, setAdminBusy] = useState(false);
  const adminTapCount = useRef(0);
  const adminTapTimer = useRef(null);
  const settingsPanelRef = useRef(null);
  const settingsTriggerRef = useRef(null);

  useEffect(() => () => window.clearTimeout(adminTapTimer.current), []);

  useEffect(() => {
    if (!settingsOpen) return undefined;
    const closeOnOutsidePointer = (event) => {
      if (settingsPanelRef.current?.contains(event.target) || settingsTriggerRef.current?.contains(event.target)) return;
      setSettingsOpen(false);
    };
    const closeOnEscape = (event) => { if (event.key === 'Escape') setSettingsOpen(false); };
    document.addEventListener('pointerdown', closeOnOutsidePointer);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePointer);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [settingsOpen]);

  useEffect(() => {
    document.body.dataset.theme = theme;
    document.body.style.setProperty('--sent-color', sentColor);
    document.body.style.setProperty('--received-color', receivedColor);
    localStorage.setItem('chat-theme', theme);
    localStorage.setItem('chat-sent-color', sentColor);
    localStorage.setItem('chat-received-color', receivedColor);
  }, [theme, sentColor, receivedColor]);

  const handleAdminTap = () => {
    adminTapCount.current += 1;
    window.clearTimeout(adminTapTimer.current);
    adminTapTimer.current = window.setTimeout(() => { adminTapCount.current = 0; }, 5000);
    if (adminTapCount.current >= 10) {
      adminTapCount.current = 0;
      window.clearTimeout(adminTapTimer.current);
      setAdminPassword('');
      setAdminPasswordOpen(true);
    }
  };

  const unlockAdmin = async (event) => {
    event.preventDefault();
    setAdminBusy(true);
    try {
      const response = await fetch('/api/admin/unlock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: adminPassword }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not verify the admin password.');
      setAdminPassword('');
      setAdminPasswordOpen(false);
      const apkResponse = await fetch('/api/admin/apk');
      if (!apkResponse.ok) {
        const apkError = await apkResponse.json();
        throw new Error(apkError.error || 'Could not download the APK.');
      }
      const apkBlob = await apkResponse.blob();
      const downloadUrl = URL.createObjectURL(apkBlob);
      const downloadLink = document.createElement('a');
      downloadLink.href = downloadUrl;
      downloadLink.download = 'Shrine-Tech.apk';
      document.body.appendChild(downloadLink);
      downloadLink.click();
      downloadLink.remove();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 60_000);
      toast.success('Shrine Tech APK download started.');
    } catch (error) {
      toast.error(error.message);
    } finally {
      setAdminBusy(false);
    }
  };

  return (
    <aside className="app-sidebar">
      <div className="brand-row">
        <div className="brand-mark shrine-mark"><img src="/shrine-torii.jpg" alt="" /></div>
        <div><p className="brand-title">SHRINE <span>TECH</span></p><p className="brand-caption">Your people, in sync</p></div>
      </div>
      <SearchInput />
      <p className="section-label">Contacts</p>
      <Conversations />
      <div className="sidebar-footer">
        <button ref={settingsTriggerRef} type="button" className="settings-trigger" aria-label="Appearance settings" aria-expanded={settingsOpen} onClick={() => setSettingsOpen((open) => !open)}>
          <IoSettingsOutline />
        </button>
        <span className="brand-caption">Appearance</span>
        <LogoutButton />
      </div>
      {settingsOpen && (
        <section ref={settingsPanelRef} className="settings-panel" aria-label="Appearance settings">
          <p className="settings-title">Make it yours</p>
          <p className="settings-caption">Display</p>
          <div className="settings-options">
            <button type="button" className="theme-choice" aria-pressed={theme === 'dark'} onClick={() => setTheme('dark')}>🌙 Dark</button>
            <button type="button" className="theme-choice" aria-pressed={theme === 'light'} onClick={() => setTheme('light')}>☀️ Bright</button>
          </div>
          <p className="settings-caption">Sent messages</p>
          <div className="settings-options">
            {sentColors.map((color) => <button key={color.name} type="button" className="swatch-button" title={color.name} aria-label={`Sent message color: ${color.name}`} aria-pressed={sentColor === color.value} style={{ background: color.value }} onClick={() => setSentColor(color.value)} />)}
          </div>
          <p className="settings-caption">Received messages</p>
          <div className="settings-options">
            {receivedColors.map((color) => <button key={color.name} type="button" className="swatch-button" title={color.name} aria-label={`Received message color: ${color.name}`} aria-pressed={receivedColor === color.value} style={{ background: color.value }} onClick={() => setReceivedColor(color.value)} />)}
          </div>
          <button type="button" className="theme-choice admin-trigger" onClick={handleAdminTap}>Admin</button>
        </section>
      )}
      {adminPasswordOpen && (
        <div className="admin-image-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setAdminPasswordOpen(false); }}>
          <section className="admin-access-dialog" role="dialog" aria-modal="true" aria-labelledby="admin-access-title">
            <button type="button" className="admin-image-close" aria-label="Close admin prompt" onClick={() => setAdminPasswordOpen(false)}>×</button>
            <div className="admin-access-symbol">⛩</div>
            <h2 id="admin-access-title">Shrine Tech Admin</h2>
            <p>Enter the private admin password to continue.</p>
            <form className="admin-access-form" onSubmit={unlockAdmin}>
              <input autoFocus className="admin-password-field" type="password" autoComplete="current-password" value={adminPassword} onChange={(event) => setAdminPassword(event.target.value)} placeholder="Admin password" aria-label="Admin password" />
              <button className={`auth-submit ${adminBusy ? 'is-loading' : ''}`} type="submit" disabled={adminBusy || !adminPassword}>{adminBusy ? <><span className="button-spinner" aria-hidden="true" /> Preparing APK…</> : 'Verify & download APK'}</button>
            </form>
          </section>
        </div>
      )}
    </aside>
  );
};

export default Sidebar;
