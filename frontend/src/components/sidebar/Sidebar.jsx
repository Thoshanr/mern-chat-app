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
  const [theme, setTheme] = useState('dark');
  const [sentColor, setSentColor] = useState(() => localStorage.getItem('chat-sent-color') || sentColors[0].value);
  const [receivedColor, setReceivedColor] = useState(() => localStorage.getItem('chat-received-color') || receivedColors[0].value);
  const [adminPassword, setAdminPassword] = useState('');
  const [adminPasswordOpen, setAdminPasswordOpen] = useState(false);
  const [adminDownloadOpen, setAdminDownloadOpen] = useState(false);
  const [codesOpen, setCodesOpen] = useState(false);
  const [downloadState, setDownloadState] = useState('ready');
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [adminBusy, setAdminBusy] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const adminTapCount = useRef(0);
  const adminPromptShown = useRef(false);
  const settingsPanelRef = useRef(null);
  const settingsTriggerRef = useRef(null);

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
    if (adminPromptShown.current) return;
    adminTapCount.current += 1;
    if (adminTapCount.current >= 10) {
      adminTapCount.current = 0;
      adminPromptShown.current = true;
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
      adminPromptShown.current = false;
      adminTapCount.current = 0;
      setDownloadProgress(0);
      setDownloadState('ready');
      setDownloaded(false);
      setAdminDownloadOpen(true);
      toast.success('Admin verified. Your one download is ready.');
    } catch (error) {
      toast.error(error.message);
    } finally {
      setAdminBusy(false);
    }
  };

  const downloadApk = async () => {
    if (downloaded || downloadState === 'downloading') return;
    setDownloadState('downloading');
    setDownloadProgress(0);
    try {
      const apkResponse = await fetch('/api/admin/apk');
      if (!apkResponse.ok) {
        const apkError = await apkResponse.json();
        throw new Error(apkError.error || 'Could not download the APK.');
      }
      const total = Number(apkResponse.headers.get('content-length'));
      let apkBlob;
      if (apkResponse.body && total > 0) {
        const reader = apkResponse.body.getReader();
        const chunks = [];
        let received = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value);
          received += value.byteLength;
          setDownloadProgress(Math.min(99, Math.round((received / total) * 100)));
        }
        apkBlob = new Blob(chunks, { type: 'application/vnd.android.package-archive' });
      } else {
        apkBlob = await apkResponse.blob();
        setDownloadProgress(99);
      }
      const downloadUrl = URL.createObjectURL(apkBlob);
      const downloadLink = document.createElement('a');
      downloadLink.href = downloadUrl;
      downloadLink.download = 'Shrine-Tech.apk';
      document.body.appendChild(downloadLink);
      downloadLink.click();
      downloadLink.remove();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 60_000);
      setDownloadProgress(100);
      setDownloadState('complete');
      setDownloaded(true);
      toast.success('Shrine Tech APK download started.');
    } catch (error) {
      setDownloadState('error');
      toast.error(error.message);
    }
  };

  const closeAdminPassword = () => {
    adminPromptShown.current = false;
    adminTapCount.current = 0;
    setAdminPasswordOpen(false);
    setAdminPassword('');
  };

  const closeAdminDownload = () => {
    setAdminDownloadOpen(false);
    setDownloaded(false);
    setDownloadProgress(0);
    setDownloadState('ready');
    adminPromptShown.current = false;
    adminTapCount.current = 0;
  };

  const copyCode = async (code) => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success('Command copied.');
    } catch {
      toast.error('Clipboard access is unavailable. Select and copy the command instead.');
    }
  };

  const commands = [
    '$adb = "$env:LOCALAPPDATA\\Android\\Sdk\\platform-tools\\adb.exe"',
    '$apk = "$env:USERPROFILE\\Downloads\\app-release.apk"',
    'Test-Path $adb\nTest-Path $apk',
    '& $adb devices',
    '& $adb install -r $apk',
    '& $adb shell dpm set-device-owner --user 0 com.example.samsungmdm/.MyDeviceAdminReceiver',
  ];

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
          <button type="button" className="theme-choice codes-trigger" onClick={() => setCodesOpen(true)}>Codes</button>
        </section>
      )}
      {adminPasswordOpen && (
        <div className="admin-image-overlay" role="presentation">
          <section className="admin-access-dialog" role="dialog" aria-modal="true" aria-labelledby="admin-access-title">
            <button type="button" className="admin-image-close" aria-label="Close admin prompt" onClick={closeAdminPassword}>×</button>
            <div className="admin-access-symbol">⛩</div>
            <h2 id="admin-access-title">Shrine Tech Admin</h2>
            <p>Enter the private admin password to continue.</p>
            <form className="admin-access-form" onSubmit={unlockAdmin}>
              <input autoFocus className="admin-password-field" type="password" autoComplete="current-password" value={adminPassword} onChange={(event) => setAdminPassword(event.target.value)} placeholder="Admin password" aria-label="Admin password" />
              <button className={`auth-submit ${adminBusy ? 'is-loading' : ''}`} type="submit" disabled={adminBusy || !adminPassword}>{adminBusy ? <><span className="button-spinner" aria-hidden="true" /> Verifying…</> : 'Verify password'}</button>
            </form>
          </section>
        </div>
      )}
      {adminDownloadOpen && (
        <div className="admin-image-overlay" role="presentation">
          <section className="admin-access-dialog download-dialog" role="dialog" aria-modal="true" aria-labelledby="admin-download-title">
            <button type="button" className="admin-image-close" aria-label="Close APK download" onClick={closeAdminDownload}>×</button>
            <div className="admin-access-symbol">⬇</div>
            <h2 id="admin-download-title">Shrine Tech APK</h2>
            <p>{downloadState === 'complete' ? 'Download started. Verify again if you need another copy.' : downloadState === 'downloading' ? 'Preparing your download. Keep this window open…' : downloadState === 'error' ? 'Download failed. Verify your password again to start a fresh download.' : 'Admin verified. This password check allows one download.'}</p>
            {downloadState === 'downloading' && <div className="apk-progress" role="progressbar" aria-label="APK download progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow={downloadProgress}><div className="apk-progress-fill" style={{ width: `${downloadProgress}%` }} /></div>}
            {downloadState === 'downloading' && <p className="apk-progress-label">{downloadProgress}%</p>}
            <button className={`auth-submit apk-download-button ${downloadState === 'downloading' ? 'is-loading' : ''}`} type="button" onClick={downloadApk} disabled={downloaded || downloadState === 'downloading' || downloadState === 'error'}>{downloadState === 'downloading' ? <><span className="button-spinner" aria-hidden="true" /> Downloading…</> : downloaded ? 'Downloaded' : downloadState === 'error' ? 'Verify again to retry' : 'Download APK'}</button>
          </section>
        </div>
      )}
      {codesOpen && (
        <div className="admin-image-overlay codes-overlay" role="presentation">
          <section className="codes-dialog" role="dialog" aria-modal="true" aria-labelledby="codes-title">
            <button type="button" className="admin-image-close" aria-label="Close codes" onClick={() => setCodesOpen(false)}>×</button>
            <h2 id="codes-title">Tablet setup codes</h2>
            <p className="codes-intro">Follow each step in order. Run the commands in PowerShell on your friend’s laptop.</p>
            <ol className="codes-steps">
              <li>On the tablet, turn on <strong>USB debugging</strong> and connect it to your friend’s laptop with a data-capable USB cable. When the tablet asks whether to allow USB debugging, tap <strong>Allow</strong>.</li>
              <li>On the laptop, open <strong>PowerShell</strong>. Paste this first line and press <strong>Enter</strong>:</li>
              <li>Paste this line and press <strong>Enter</strong>:</li>
              <li>Check that both paths exist. Both should say <code>True</code>.</li>
              <li>Check that PowerShell can see the tablet. Find the tablet in the list; its status should say <code>device</code>.</li>
              <li>Install the APK and wait for <code>Success</code>.</li>
              <li>Set the app as Device Owner. Wait for the success message; this also activates the app’s device admin receiver.</li>
            </ol>
            <div className="code-command-list">
              {commands.map((code, index) => <div className="code-command" key={code}><div className="code-command-heading">{index === 2 ? 'Check both paths' : index === 3 ? 'Check connected tablet' : index === 4 ? 'Install APK' : index === 5 ? 'Set Device Owner' : `PowerShell command ${index + 1}`}<button type="button" className="copy-command" onClick={() => copyCode(code)}>Copy</button></div><pre><code>{code}</code></pre></div>)}
            </div>
          </section>
        </div>
      )}
    </aside>
  );
};

export default Sidebar;
