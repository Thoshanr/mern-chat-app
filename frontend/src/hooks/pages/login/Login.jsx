import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BsEye, BsEyeSlash } from 'react-icons/bs';
import useLogin from '../../useLogin.js';
import { primeChatAudio } from '../../../utils/chatSounds.js';

const Login = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const { loading, login } = useLogin();
  useEffect(() => { document.body.dataset.theme = localStorage.getItem('chat-theme') || 'dark'; }, []);
  const handleSubmit = async (event) => { event.preventDefault(); primeChatAudio(); await login(username, password); };

  return (
    <section className="auth-screen">
      <div className="auth-card">
        <div className="brand-mark shrine-mark" style={{ margin: '0 auto 17px' }}><img src="/shrine-torii.jpg" alt="" /></div>
        <p className="auth-app-name">SHRINE <span>TECH</span></p>
        <h1 className="auth-brand">Welcome back</h1>
        <p className="auth-subtitle">Your conversations are right where you left them.</p>
        <form onSubmit={handleSubmit}>
          <label className="auth-label" htmlFor="login-username">Username</label>
          <input id="login-username" type="text" autoComplete="username" placeholder="Your username" className="auth-input" value={username} onChange={(event) => setUsername(event.target.value)} />
          <label className="auth-label" htmlFor="login-password">Password</label>
          <div className="password-control">
            <input id="login-password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder="Your password" className="auth-input" value={password} onChange={(event) => setPassword(event.target.value)} />
            <button type="button" className="password-toggle" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} onClick={() => setShowPassword((visible) => !visible)}>{showPassword ? <BsEyeSlash /> : <BsEye />}</button>
          </div>
          <button className={`auth-submit ${loading ? 'is-loading' : ''}`} disabled={loading}>{loading ? <><span className="button-spinner" aria-hidden="true" /> Signing you in…</> : 'Sign in'}</button>
        </form>
        <Link to="/signup" className="auth-link">New here? Create an account →</Link>
      </div>
    </section>
  );
};
export default Login;

